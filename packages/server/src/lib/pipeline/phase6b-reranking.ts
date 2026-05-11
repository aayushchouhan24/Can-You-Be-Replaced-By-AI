// ═══════════════════════════════════════════════════════════════
//  PHASE 6B — RERANKING
//  Uses RERANKING models to sort evidence claims by relevance
//  to the user profile. Keeps top-K highest-quality claims.
//  Falls back to confidence-based ranking if no reranker exists.
// ═══════════════════════════════════════════════════════════════

import { rerankDocuments } from "./llm.js";
import type { ExtractedClaim } from "./types.js";
import type { UserProfile } from "./types.js";

export interface RerankingResult {
  rankedClaims: ExtractedClaim[];
  rerankingUsed: boolean;
  topKSelected: number;
}

const TOP_K = 35; // Max claims passed to reasoning phases

/**
 * Phase 6b: Rerank evidence claims by relevance to the user profile.
 *
 * - Constructs a relevance query from the user's skills and context
 * - Uses RERANKING models (Cohere rerank) or LLM-based scoring
 * - Returns the top-K most relevant claims, sorted by relevance
 *
 * Graceful fallback: sort by claim confidence if reranking fails.
 */
export async function rerankClaims(
  claims: ExtractedClaim[],
  profile: UserProfile
): Promise<RerankingResult> {
  if (claims.length === 0) {
    return { rankedClaims: [], rerankingUsed: false, topKSelected: 0 };
  }

  // Short-circuit if already within top-K
  if (claims.length <= TOP_K) {
    const sorted = [...claims].sort((a, b) => b.confidence - a.confidence);
    return { rankedClaims: sorted, rerankingUsed: false, topKSelected: sorted.length };
  }

  console.log(`[Phase 6b] Reranking ${claims.length} claims → top ${TOP_K}...`);

  // Build a profile-centric relevance query
  const topSkills = profile.skills.slice(0, 8).join(", ");
  const query = `AI automation risk and labor market impact on ${topSkills} roles — ${profile.context.workType} context, ${profile.context.skillYears} years experience`;

  const documents = claims.map(c => `[${c.category}] ${c.claim}`);

  const rankedIndices = await rerankDocuments(query, documents, TOP_K);

  if (rankedIndices.length === 0) {
    // Fallback: sort by confidence descending
    const fallback = [...claims].sort((a, b) => b.confidence - a.confidence).slice(0, TOP_K);
    console.warn("[Phase 6b] Reranking returned no results — falling back to confidence sort");
    return { rankedClaims: fallback, rerankingUsed: false, topKSelected: fallback.length };
  }

  const rankedClaims = rankedIndices.map(i => claims[i]).filter(Boolean);

  console.log(`[Phase 6b] ✓ Reranked: selected top ${rankedClaims.length} from ${claims.length} claims`);

  return {
    rankedClaims,
    rerankingUsed: true,
    topKSelected: rankedClaims.length,
  };
}
