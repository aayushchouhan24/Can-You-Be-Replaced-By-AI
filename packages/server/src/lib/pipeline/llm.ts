// ═══════════════════════════════════════════════════════════════
//  LLM ROUTER — Per-type model selection with automatic failover
//  NEVER hardcodes model IDs. Always routes by MODEL TYPE.
//  Priority order comes from the model registry (admin-managed).
// ═══════════════════════════════════════════════════════════════

import {
  BedrockRuntimeClient,
  ConverseCommand,
  InvokeModelCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { config } from "../config.js";
import { getEnabledModels } from "../model-registry.js";
import type { ModelType } from "../model-registry.js";
import { currentUserLLM, callUserLLM, embedWithUserLLM } from "../user-llm.js";

const bedrock = new BedrockRuntimeClient({
  region: config.aws.region,
  credentials: {
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey,
  },
});

// ── Error types that trigger failover to the next model ──────────
const FALLBACK_TRIGGERS = [
  "model identifier is invalid",
  "model not found",
  "access denied",
  "is not authorized",
  "ValidationException",
  "ResourceNotFoundException",
  "ModelNotReadyException",
  "ThrottlingException",
  "ServiceUnavailableException",
  "TooManyRequestsException",
  "ModelErrorException",
];

function shouldFallback(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return FALLBACK_TRIGGERS.some(t => msg.includes(t.toLowerCase()));
}

// Detect whether a model uses the Anthropic-style separate system field
// Llama / Nova / Titan / Cohere Chat → no top-level system field via Converse API
function isClaudeModel(modelId: string): boolean {
  return modelId.toLowerCase().includes("anthropic") || modelId.toLowerCase().includes("claude");
}

// ── Session-level blacklist for models that consistently fail ────
// Models get blacklisted when they return empty or error.
// This persists for the worker process lifetime — no need to keep
// wasting 5s per call on a model that returns 0 chars every time.
const _blacklistedModels = new Set<string>();

// ── CORE TYPED LLM CALLER ────────────────────────────────────────
/**
 * Route a text generation request by MODEL TYPE.
 * The registry determines which model to use — never the caller.
 *
 * @param type   - Model type: "reasoning" | "deep reasoning" | "extraction" | "utility" | etc.
 * @param system - System prompt
 * @param prompt - User prompt
 * @param opts   - maxTokens, temperature
 */
export async function callTypedLLM(
  type: ModelType,
  system: string,
  prompt: string,
  opts: { maxTokens?: number; temperature?: number } = {}
): Promise<string | null> {
  const { maxTokens = 4096, temperature = 0.1 } = opts;

  // A user's own key (Settings) replaces Bedrock for this job; there is no failover between providers.
  const userLLM = currentUserLLM();
  if (userLLM) return callUserLLM(userLLM, system, prompt, { maxTokens, temperature });

  // Fetch the priority-ordered model list for this type from registry
  const allModelIds = await getEnabledModels(type);

  // Filter out blacklisted models
  const MODEL_IDS = allModelIds.filter(id => !_blacklistedModels.has(id));
  if (MODEL_IDS.length < allModelIds.length) {
    console.log(`[LLM:${type}] Skipping ${allModelIds.length - MODEL_IDS.length} blacklisted model(s)`);
  }

  if (MODEL_IDS.length === 0) {
    // Graceful degradation: fall back to the default reasoning pool
    if (type !== "reasoning") {
      console.warn(`[LLM] No ${type} models available (${allModelIds.length} blacklisted) — falling back to reasoning`);
      return callTypedLLM("reasoning", system, prompt, opts);
    }
    console.error("[LLM] No models available — check DB/env");
    return null;
  }

  for (let i = 0; i < MODEL_IDS.length; i++) {
    const modelId = MODEL_IDS[i];
    const isLast = i === MODEL_IDS.length - 1;

    try {
      const useSystemField = isClaudeModel(modelId);
      const userText = useSystemField ? prompt : `${system}\n\n---\n\n${prompt}`;

      const command = new ConverseCommand({
        modelId,
        ...(useSystemField ? { system: [{ text: system }] } : {}),
        messages: [{ role: "user", content: [{ text: userText }] }],
        inferenceConfig: {
          maxTokens,
          temperature: Math.min(temperature, 1.0),
        },
      });

      console.log(`[LLM:${type}] → Trying model ${i + 1}/${MODEL_IDS.length}: ${modelId} (maxTokens: ${maxTokens})`);
      const response = await bedrock.send(command);
      const text = (response.output?.message?.content?.[0] as { text?: string })?.text ?? null;
      const textLen = text?.length ?? 0;

      // Treat empty or near-empty responses as failures — blacklist and fall back
      if (!text || textLen < 5) {
        _blacklistedModels.add(modelId);
        console.warn(`[LLM:${type}] ⚠ Model ${modelId} returned empty (${textLen} chars) — BLACKLISTED for session`);
        if (!isLast) continue;
        console.error(`[LLM:${type}] ✗ All models returned empty.`);
        return null;
      }

      if (i > 0) {
        console.log(`[LLM:${type}] ✓ Succeeded on model ${i + 1}/${MODEL_IDS.length}: ${modelId} (${textLen} chars)`);
      } else {
        console.log(`[LLM:${type}] ✓ Response from ${modelId}: ${textLen} chars`);
      }

      return text;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);

      if (!isLast && shouldFallback(error)) {
        // Blacklist models with access/permission errors permanently
        if (msg.toLowerCase().includes("access denied") || msg.toLowerCase().includes("not authorized") || msg.toLowerCase().includes("payment")) {
          _blacklistedModels.add(modelId);
          console.warn(`[LLM:${type}] ⚠ Model ${modelId} BLACKLISTED: ${msg.substring(0, 80)}`);
        } else {
          console.warn(`[LLM:${type}] ⚠ Model ${i + 1}/${MODEL_IDS.length} failed (${modelId}): ${msg.substring(0, 80)}`);
        }
        continue;
      }

      console.error(`[LLM:${type}] ✗ All models exhausted. Last error (${modelId}): ${msg.substring(0, 120)}`);
      // All models of this type failed during execution — fall back to reasoning
      if (type !== "reasoning" && type !== "deep reasoning") {
        console.warn(`[LLM] ⚡ Falling back from exhausted "${type}" → reasoning models`);
        return callTypedLLM("reasoning", system, prompt, opts);
      }
      return null;
    }
  }

  // Should not reach here, but safety fallback
  if (type !== "reasoning" && type !== "deep reasoning") {
    console.warn(`[LLM] ⚡ No result from "${type}" loop — falling back to reasoning`);
    return callTypedLLM("reasoning", system, prompt, opts);
  }
  return null;
}

// ── BACKWARD-COMPATIBLE ALIAS ────────────────────────────────────
/**
 * @deprecated Use callTypedLLM("reasoning", ...) explicitly.
 * Kept for backward compat until all phases are migrated.
 */
export async function callLLM(
  system: string,
  prompt: string,
  opts: { maxTokens?: number; temperature?: number } = {}
): Promise<string | null> {
  return callTypedLLM("reasoning", system, prompt, opts);
}

// ── EMBEDDING CALLER ─────────────────────────────────────────────
/**
 * Embed a single text string using the highest-priority EMBEDDING model.
 * Returns a float array (the embedding vector) or null on failure.
 */
export async function embedText(text: string): Promise<number[] | null> {
  const userLLM = currentUserLLM();
  if (userLLM) return embedWithUserLLM(userLLM, text);
  const allIds = await getEnabledModels("embedding");
  const MODEL_IDS = allIds.filter(id => !_blacklistedModels.has(id));
  if (MODEL_IDS.length === 0) {
    if (allIds.length > 0) console.warn(`[Embed] All ${allIds.length} embedding models blacklisted — skipping`);
    else console.warn("[Embed] No embedding models registered — skipping");
    return null;
  }

  for (let i = 0; i < MODEL_IDS.length; i++) {
    const modelId = MODEL_IDS[i];
    const isLast = i === MODEL_IDS.length - 1;
    const lower = modelId.toLowerCase();

    try {
      // Build the correct request body per embedding provider
      let body: Record<string, unknown>;

      if (lower.includes("cohere")) {
        body = { texts: [text.substring(0, 2048)], input_type: "search_document" };
      } else if (lower.includes("titan")) {
        body = { inputText: text.substring(0, 8000) };
      } else if (lower.includes("nova")) {
        body = { inputText: text.substring(0, 8000) };
      } else {
        // Generic fallback — try Titan format
        body = { inputText: text.substring(0, 8000) };
      }

      const command = new InvokeModelCommand({
        modelId,
        contentType: "application/json",
        accept: "application/json",
        body: JSON.stringify(body),
      });

      const response = await bedrock.send(command);
      const raw = JSON.parse(new TextDecoder().decode(response.body));

      // Parse embedding vector from different provider response shapes
      let vector: number[] | null = null;
      if (Array.isArray(raw.embedding)) {
        vector = raw.embedding;
      } else if (Array.isArray(raw.embeddings?.[0])) {
        vector = raw.embeddings[0];
      } else if (Array.isArray(raw.embeddingsByType?.float)) {
        vector = raw.embeddingsByType.float;
      }

      if (vector && vector.length > 0) {
        if (i > 0) console.log(`[Embed] ✓ Succeeded on model ${i + 1}/${MODEL_IDS.length}: ${modelId}`);
        return vector;
      }

      throw new Error("Unrecognized embedding response shape");
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      // Blacklist models with payment/access errors permanently
      if (msg.toLowerCase().includes("payment") || msg.toLowerCase().includes("access denied") || msg.toLowerCase().includes("not authorized")) {
        _blacklistedModels.add(modelId);
        console.warn(`[Embed] ⚠ Model ${modelId} BLACKLISTED: ${msg.substring(0, 80)}`);
        if (!isLast) continue;
      }
      if (!isLast && shouldFallback(error)) {
        console.warn(`[Embed] ⚠ Model ${i + 1} failed (${modelId}): ${msg.substring(0, 80)}`);
        continue;
      }
      console.error(`[Embed] ✗ All embedding models exhausted. Last: ${msg.substring(0, 120)}`);
      return null;
    }
  }
  return null;
}

// ── RERANKING CALLER ─────────────────────────────────────────────
/**
 * Rerank a list of documents against a query.
 * Returns indices sorted by relevance (most relevant first).
 * Falls back to UTILITY LLM scoring if no dedicated reranker is available.
 */
export async function rerankDocuments(
  query: string,
  documents: string[],
  topN: number = 30
): Promise<number[]> {
  if (documents.length === 0) return [];
  if (documents.length <= topN) return documents.map((_, i) => i);

  const MODEL_IDS = await getEnabledModels("reranking");
  const hasDedicatedReranker = MODEL_IDS.some(id =>
    id.toLowerCase().includes("cohere") || id.toLowerCase().includes("rerank")
  );

  // ── Try dedicated reranker (Cohere rerank-v3-5) ──
  if (hasDedicatedReranker) {
    for (const modelId of MODEL_IDS) {
      const lower = modelId.toLowerCase();
      if (!lower.includes("cohere") && !lower.includes("rerank")) continue;

      try {
        const body = {
          query,
          documents: documents.map((d, i) => ({ id: String(i), text: d.substring(0, 1000) })),
          top_n: Math.min(topN, documents.length),
          return_documents: false,
        };

        const command = new InvokeModelCommand({
          modelId,
          contentType: "application/json",
          accept: "application/json",
          body: JSON.stringify(body),
        });

        const response = await bedrock.send(command);
        const raw = JSON.parse(new TextDecoder().decode(response.body));

        if (Array.isArray(raw.results)) {
          // Cohere returns [{ index, relevance_score }]
          return raw.results
            .sort((a: any, b: any) => b.relevance_score - a.relevance_score)
            .map((r: any) => Number(r.index));
        }
      } catch (err) {
        console.warn(`[Rerank] Dedicated reranker failed (${modelId}): ${(err as Error).message?.substring(0, 80)}`);
      }
    }
  }

  // ── Fallback: Use UTILITY LLM to score relevance ──
  console.log("[Rerank] Using UTILITY LLM as fallback reranker");
  const sample = documents.slice(0, Math.min(40, documents.length));
  const system = `You are a relevance scoring system. Given a query and a list of statements, return a JSON array of relevance scores (0.0-1.0) for each statement in order. Return ONLY a JSON array of numbers.`;
  const prompt = `Query: "${query}"\n\nStatements:\n${sample.map((d, i) => `${i}. ${d.substring(0, 200)}`).join("\n")}\n\nReturn relevance scores as a JSON array:`;

  const text = await callTypedLLM("utility", system, prompt, { maxTokens: 1000, temperature: 0.1 });
  if (text) {
    const scores = parseJSON<number[]>(text);
    if (scores && Array.isArray(scores) && scores.length === sample.length) {
      return scores
        .map((score, idx) => ({ score, idx }))
        .sort((a, b) => b.score - a.score)
        .slice(0, topN)
        .map(x => x.idx);
    }
  }

  // Last resort: return by confidence (original order)
  return documents.map((_, i) => i).slice(0, topN);
}

// ── JSON PARSER ──────────────────────────────────────────────────
/**
 * Parse JSON from LLM response, handling markdown fences and loose JSON.
 */
export function parseJSON<T>(text: string): T | null {
  try {
    let jsonStr = text.trim();
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) {
      jsonStr = fenceMatch[1].trim();
    } else {
      const firstBrace = text.indexOf("{");
      const firstBracket = text.indexOf("[");
      const start = firstBrace === -1 ? firstBracket :
                    firstBracket === -1 ? firstBrace :
                    Math.min(firstBrace, firstBracket);
      if (start !== -1) {
        const isArray = text[start] === "[";
        const end = isArray ? text.lastIndexOf("]") : text.lastIndexOf("}");
        if (end !== -1) jsonStr = text.substring(start, end + 1);
      }
    }
    return JSON.parse(jsonStr) as T;
  } catch {
    console.error("[LLM] JSON parse failed. Raw:", text.substring(0, 300));
    return null;
  }
}
