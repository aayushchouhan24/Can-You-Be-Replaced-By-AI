// ═══════════════════════════════════════════════════════════════
//  USER LLM — "bring your own key" for deployments without Bedrock
//  The key a user enters in Settings is kept in this process's memory
//  for the length of one job only: never in MongoDB, Redis or logs.
//  Any OpenAI-compatible API works (OpenAI, Groq, Gemini, OpenRouter...).
// ═══════════════════════════════════════════════════════════════

import { AsyncLocalStorage } from "node:async_hooks";
import { z } from "zod";

export const UserLLMSchema = z.object({
  baseUrl: z.string().url().refine(u => u.startsWith("https://"), "baseUrl must be https"),
  apiKey: z.string().min(8).max(400),
  model: z.string().min(1).max(120),
});
export type UserLLM = z.infer<typeof UserLLMSchema>;

const als = new AsyncLocalStorage<UserLLM>();
const byJob = new Map<string, UserLLM>();

export const rememberKey = (jobId: string, llm: UserLLM) => byJob.set(jobId, llm);
export const forgetKey = (jobId: string) => byJob.delete(jobId);
export const keyFor = (jobId: string) => byJob.get(jobId);
export const withUserLLM = <T>(llm: UserLLM | undefined, fn: () => Promise<T>) => (llm ? als.run(llm, fn) : fn());
export const currentUserLLM = () => als.getStore();

const endpoint = (llm: UserLLM, path: string) => llm.baseUrl.replace(/\/+$/, "") + path;

export async function callUserLLM(
  llm: UserLLM,
  system: string,
  prompt: string,
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string | null> {
  const res = await fetch(endpoint(llm, "/chat/completions"), {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${llm.apiKey}` },
    body: JSON.stringify({
      model: llm.model,
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      max_tokens: opts.maxTokens ?? 4096,
      temperature: Math.min(opts.temperature ?? 0.1, 1),
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 200);
    throw new Error(`AI provider error ${res.status}: ${detail}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? null;
}

// Embeddings are optional: providers without /embeddings make the pipeline skip semantic dedup.
export async function embedWithUserLLM(llm: UserLLM, text: string): Promise<number[] | null> {
  const model = process.env.USER_EMBEDDING_MODEL || "text-embedding-3-small";
  try {
    const res = await fetch(endpoint(llm, "/embeddings"), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${llm.apiKey}` },
      body: JSON.stringify({ model, input: text.slice(0, 8000) }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: { embedding?: number[] }[] };
    return data.data?.[0]?.embedding ?? null;
  } catch {
    return null;
  }
}
