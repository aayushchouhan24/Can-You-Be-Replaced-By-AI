// ═══════════════════════════════════════════════════════════════
//  PHASE 7A — CLASSIFICATION & QUALITY FILTERING
//  Uses CLASSIFICATION models to remove spam, hype, SEO junk,
//  and AI-generated fluff from the evidence pool.
//  Falls back to keyword heuristics if no classifier exists.
// ═══════════════════════════════════════════════════════════════

import { callTypedLLM, parseJSON } from "./llm.js";
import type { ExtractedClaim } from "./types.js";

export interface ClassificationResult {
  kept: ExtractedClaim[];
  filtered: ExtractedClaim[];
  classifierUsed: "llm" | "heuristic";
  stats: {
    total: number;
    kept: number;
    filteredSpam: number;
    filteredHype: number;
    filteredLowQuality: number;
  };
}

// ── Heuristic spam/hype keyword detector ─────────────────────────
const SPAM_PATTERNS = [
  /buy now|sign up|subscribe|limited time|discount|offer expires/i,
  /click here|learn more|download free|get started today/i,
  /\$\d+.*(?:course|training|bootcamp|certification)/i,
];

const HYPE_PATTERNS = [
  /will completely replace all|AI will destroy|100% automated|no humans needed/i,
  /AI is taking over everything|robots replacing everyone/i,
  /definitely will|certainly going to|guaranteed to/i,
];

const LOW_QUALITY_PATTERNS = [
  /it depends|could be|might be|some say|various factors/i,
  /^\s*(?:yes|no|maybe|perhaps|possibly)\s*\.?\s*$/i,
];

function heuristicFilter(claims: ExtractedClaim[]): ClassificationResult {
  const kept: ExtractedClaim[] = [];
  const filtered: ExtractedClaim[] = [];
  let spam = 0, hype = 0, lowQ = 0;

  for (const claim of claims) {
    const text = claim.claim;
    const isSpam = SPAM_PATTERNS.some(p => p.test(text));
    const isHype = HYPE_PATTERNS.some(p => p.test(text));
    const isLowQ = claim.confidence < 0.25 || (LOW_QUALITY_PATTERNS.some(p => p.test(text)) && text.length < 80);

    if (isSpam) { spam++; filtered.push(claim); }
    else if (isHype) { hype++; filtered.push(claim); }
    else if (isLowQ) { lowQ++; filtered.push(claim); }
    else { kept.push(claim); }
  }

  return {
    kept,
    filtered,
    classifierUsed: "heuristic",
    stats: { total: claims.length, kept: kept.length, filteredSpam: spam, filteredHype: hype, filteredLowQuality: lowQ },
  };
}

/**
 * Phase 7a: Classify and filter evidence claims.
 *
 * Uses CLASSIFICATION models to detect junk, hype, and low-quality claims.
 * Falls back to keyword heuristics if no classification models are available.
 *
 * Keeps claims that are: specific, evidence-backed, data-grounded.
 * Removes: SEO fluff, marketing hype, vague opinions, AI-generated noise.
 */
export async function classifyAndFilterClaims(
  claims: ExtractedClaim[]
): Promise<ClassificationResult> {
  if (claims.length === 0) {
    return {
      kept: [], filtered: [],
      classifierUsed: "heuristic",
      stats: { total: 0, kept: 0, filteredSpam: 0, filteredHype: 0, filteredLowQuality: 0 },
    };
  }

  console.log(`[Phase 7a] Classifying ${claims.length} claims for quality...`);

  // Only use LLM classifier for batches where it's cost-effective (>10 claims)
  if (claims.length >= 10) {
    try {
      const result = await llmClassify(claims);
      if (result) {
        console.log(`[Phase 7a] ✓ LLM classifier: kept ${result.kept.length}/${claims.length}, filtered ${result.filtered.length}`);
        return result;
      }
    } catch (err) {
      console.warn("[Phase 7a] LLM classifier failed, using heuristics:", (err as Error).message);
    }
  }

  // Fallback to fast heuristic filter
  const result = heuristicFilter(claims);
  console.log(`[Phase 7a] ✓ Heuristic filter: kept ${result.kept.length}/${claims.length}`);
  return result;
}

async function llmClassify(claims: ExtractedClaim[]): Promise<ClassificationResult | null> {
  // Process in batches of 20 to keep prompts manageable
  const BATCH_SIZE = 20;
  const allKept: ExtractedClaim[] = [];
  const allFiltered: ExtractedClaim[] = [];

  for (let i = 0; i < claims.length; i += BATCH_SIZE) {
    const batch = claims.slice(i, i + BATCH_SIZE);

    const system = `You are a research quality classifier. Classify each claim as KEEP or FILTER.

KEEP if: contains specific statistics, named research, verified data, expert citations, hiring numbers, AI capability evidence, market data.
FILTER if: vague opinion, marketing language, spam, SEO junk, hype ("AI will replace everything"), speculation without evidence, duplicate sentiment.

Return a JSON array of objects: [{"index": 0, "verdict": "KEEP", "reason": "..."}, ...]
Return ONLY the JSON array.`;

    const prompt = `Classify these ${batch.length} research claims:\n\n${batch.map((c, i) => `${i}. [${c.category}, conf:${c.confidence.toFixed(2)}] "${c.claim.substring(0, 200)}"`).join("\n")}`;

    const text = await callTypedLLM("classification", system, prompt, { maxTokens: 2000, temperature: 0.1 });
    if (!text) continue;

    const verdicts = parseJSON<{ index: number; verdict: string }[]>(text);
    if (!verdicts || !Array.isArray(verdicts)) continue;

    for (const v of verdicts) {
      const claim = batch[v.index];
      if (!claim) continue;
      if (v.verdict === "KEEP") allKept.push(claim);
      else allFiltered.push(claim);
    }

    // Any unprocessed claims default to KEEP (safe fallback)
    const processedIndices = new Set(verdicts.map(v => v.index));
    for (let j = 0; j < batch.length; j++) {
      if (!processedIndices.has(j)) allKept.push(batch[j]);
    }
  }

  // If too many got filtered (>80%), classifier may be too aggressive — revert
  if (allKept.length < claims.length * 0.2) {
    console.warn("[Phase 7a] Classifier filtered >80% of claims — reverting to heuristic");
    return null;
  }

  const stats = {
    total: claims.length,
    kept: allKept.length,
    filteredSpam: 0,
    filteredHype: 0,
    filteredLowQuality: allFiltered.length,
  };

  return { kept: allKept, filtered: allFiltered, classifierUsed: "llm", stats };
}
