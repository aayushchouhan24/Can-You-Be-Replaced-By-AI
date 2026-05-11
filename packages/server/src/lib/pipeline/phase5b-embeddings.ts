// ═══════════════════════════════════════════════════════════════
//  PHASE 5B — SEMANTIC EMBEDDINGS
//  Uses EMBEDDING models to semantically deduplicate and group
//  claims. Falls back gracefully if no embedding models exist.
// ═══════════════════════════════════════════════════════════════

import { embedText } from "./llm.js";
import type { ExtractedClaim } from "./types.js";

export interface SemanticGroup {
  topic: string;
  claims: ExtractedClaim[];
  centroid?: number[];
}

export interface EmbeddingResult {
  deduplicatedClaims: ExtractedClaim[];
  semanticGroups: SemanticGroup[];
  embeddingUsed: boolean;
}

// ── Cosine similarity between two vectors ────────────────────────
function cosineSim(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return normA === 0 || normB === 0 ? 0 : dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// ── Compute centroid of a list of vectors ────────────────────────
function centroid(vectors: number[][]): number[] {
  if (vectors.length === 0) return [];
  const dim = vectors[0].length;
  const c = new Array(dim).fill(0);
  for (const v of vectors) {
    for (let i = 0; i < dim; i++) c[i] += v[i] / vectors.length;
  }
  return c;
}

/**
 * Phase 5b: Semantic deduplication and grouping via embeddings.
 *
 * - Embeds each claim
 * - Groups claims with similarity > DEDUP_THRESHOLD as near-duplicates
 * - Removes duplicates, keeping the highest-confidence claim per group
 * - Returns semantic groups for use in contradiction detection
 *
 * Graceful fallback: if no EMBEDDING models available, returns
 * the original claims unchanged with embeddingUsed=false.
 */
export async function runSemanticDedup(
  claims: ExtractedClaim[]
): Promise<EmbeddingResult> {
  const DEDUP_THRESHOLD = 0.92;  // Very high similarity = near-duplicate
  const GROUP_THRESHOLD = 0.78;  // Moderate similarity = same topic

  if (claims.length === 0) {
    return { deduplicatedClaims: [], semanticGroups: [], embeddingUsed: false };
  }

  console.log(`[Phase 5b] Embedding ${claims.length} claims for semantic dedup...`);

  // Embed all claims
  const embeddings: (number[] | null)[] = [];
  let embeddingSuccessCount = 0;

  // Process in small batches to avoid rate limits
  for (let i = 0; i < claims.length; i++) {
    const vec = await embedText(claims[i].claim);
    embeddings.push(vec);
    if (vec) embeddingSuccessCount++;
    // Small delay between calls
    if (i > 0 && i % 5 === 0) await new Promise(r => setTimeout(r, 200));
  }

  // If embeddings mostly failed, gracefully skip
  if (embeddingSuccessCount < Math.min(3, claims.length)) {
    console.warn(`[Phase 5b] Embedding largely failed (${embeddingSuccessCount}/${claims.length}). Skipping semantic dedup.`);
    return { deduplicatedClaims: claims, semanticGroups: [], embeddingUsed: false };
  }

  console.log(`[Phase 5b] ✓ Embedded ${embeddingSuccessCount}/${claims.length} claims`);

  // ── Semantic deduplication ────────────────────────────────────
  const kept: boolean[] = new Array(claims.length).fill(true);

  for (let i = 0; i < claims.length; i++) {
    if (!kept[i] || !embeddings[i]) continue;
    for (let j = i + 1; j < claims.length; j++) {
      if (!kept[j] || !embeddings[j]) continue;
      const sim = cosineSim(embeddings[i]!, embeddings[j]!);
      if (sim >= DEDUP_THRESHOLD) {
        // Keep the higher-confidence claim
        if (claims[i].confidence >= claims[j].confidence) {
          kept[j] = false;
        } else {
          kept[i] = false;
          break;
        }
      }
    }
  }

  const deduplicatedClaims = claims.filter((_, i) => kept[i]);
  const dedupEmbeddings = embeddings.filter((_, i) => kept[i]);
  console.log(`[Phase 5b] ✓ Deduplicated: ${claims.length} → ${deduplicatedClaims.length} claims`);

  // ── Semantic grouping (topic clustering) ─────────────────────
  const groups: SemanticGroup[] = [];
  const assigned: boolean[] = new Array(deduplicatedClaims.length).fill(false);

  for (let i = 0; i < deduplicatedClaims.length; i++) {
    if (assigned[i] || !dedupEmbeddings[i]) continue;

    const groupMembers: number[] = [i];
    assigned[i] = true;

    for (let j = i + 1; j < deduplicatedClaims.length; j++) {
      if (assigned[j] || !dedupEmbeddings[j]) continue;
      const sim = cosineSim(dedupEmbeddings[i]!, dedupEmbeddings[j]!);
      if (sim >= GROUP_THRESHOLD) {
        groupMembers.push(j);
        assigned[j] = true;
      }
    }

    if (groupMembers.length >= 2) {
      const groupClaims = groupMembers.map(idx => deduplicatedClaims[idx]);
      const groupVectors = groupMembers
        .map(idx => dedupEmbeddings[idx])
        .filter(Boolean) as number[][];

      // Derive topic from shared skill categories
      const categories = groupClaims.map(c => c.category);
      const topCategory = categories.sort((a, b) =>
        categories.filter(v => v === a).length - categories.filter(v => v === b).length
      ).pop() || "general";

      groups.push({
        topic: topCategory,
        claims: groupClaims,
        centroid: centroid(groupVectors),
      });
    }
  }

  console.log(`[Phase 5b] ✓ Found ${groups.length} semantic topic groups`);

  return {
    deduplicatedClaims,
    semanticGroups: groups,
    embeddingUsed: true,
  };
}
