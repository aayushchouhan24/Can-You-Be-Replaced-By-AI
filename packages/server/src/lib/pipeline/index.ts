// ═══════════════════════════════════════════════════════════════
//  PIPELINE ORCHESTRATOR
//  Runs all phases in strict sequence.
//
//  Phase 0  (Realism)          → deterministic
//  Phase 1  (Plan)             → UTILITY models
//  Phase 2  (Search)           → Playwright browser
//  Phase 3  (Extract)          → deterministic
//  Phase 4  (Claims)           → EXTRACTION models
//  Phase 5  (Trust)            → deterministic
//  Phase 5b (Embeddings)       → EMBEDDING models  [NEW]
//  Phase 6  (Contradictions)   → REASONING models
//  Phase 6b (Reranking)        → RERANKING models  [NEW]
//  Phase 7a (Classification)   → CLASSIFICATION models [NEW]
//  Phase 7  (Scoring)          → DEEP_REASONING models
//  Phase 8  (Reasoning)        → DEEP_REASONING models
//  Phase 9  (Report)           → DEEP_REASONING models
// ═══════════════════════════════════════════════════════════════

import type {
  UserProfile, PipelineResult, ProgressCallback,
  ExtractedArticle, ExtractedClaim, SearchIntent,
} from "./types.js";
import { assessProfileRealism } from "./phase0-realism.js";
import { planSearches } from "./phase1-planner.js";
import { executeSearches } from "../browser-search.js";
import { extractArticles } from "./phase3-extract.js";
import { extractClaims } from "./phase4-claims.js";
import { applyTrustWeighting, getSourceBreakdown } from "./phase5-trust.js";
import { runSemanticDedup } from "./phase5b-embeddings.js";
import { detectContradictions } from "./phase6-contradictions.js";
import { rerankClaims } from "./phase6b-reranking.js";
import { classifyAndFilterClaims } from "./phase7a-classification.js";
import { computeScores } from "./phase7-scoring.js";
import { performReasoning } from "./phase8-reasoning.js";
import { generateReport } from "./phase9-report.js";
import { callTypedLLM, parseJSON } from "./llm.js";

// Re-export for worker.ts
export type { ProgressCallback, UserProfile, PipelineResult };
export type { ProgressEvent } from "./types.js";

/**
 * The complete analysis pipeline.
 * Each phase has strict input/output contracts.
 * Models are NEVER hardcoded — routing is always by type.
 */
export async function runPipeline(
  profile: UserProfile,
  onProgress?: ProgressCallback
): Promise<PipelineResult | null> {
  const pipelineStart = Date.now();

  try {
    console.log(`[Pipeline] 🚀 Starting for ${profile.skills.length} skills`);

    // ══════════════════════════════════════════
    //  PHASE 0: Profile Realism Assessment (deterministic)
    // ══════════════════════════════════════════
    onProgress?.({ type: "phase", phase: "realism", status: "started", detail: "Evaluating profile credibility" });
    const realism = assessProfileRealism(profile);

    const adjustedProfile: UserProfile = {
      ...profile,
      proficiency: realism.effectiveProficiency,
    };
    onProgress?.({ type: "phase", phase: "realism", status: "done", detail: `Credibility: ${Math.round(realism.credibilityScore * 100)}%` });

    // ══════════════════════════════════════════
    //  PHASE 1: Search Planning  →  UTILITY
    // ══════════════════════════════════════════
    onProgress?.({ type: "phase", phase: "planning", status: "started", detail: "AI planning search strategy" });
    const intents = await planSearches(adjustedProfile);
    const queries = intents.map(i => i.query);
    onProgress?.({ type: "phase", phase: "planning", status: "done", detail: `${intents.length} searches planned` });

    // ══════════════════════════════════════════
    //  PHASE 2: Real Browser Search
    // ══════════════════════════════════════════
    onProgress?.({ type: "phase", phase: "searching", status: "started", detail: "Executing searches" });
    const { searchResults, allLinks } = await executeSearches(queries, onProgress);
    onProgress?.({ type: "phase", phase: "searching", status: "done", detail: `${searchResults.length} searches done, ${allLinks.length} links found` });

    // AI (UTILITY) selects best URLs for deep reading
    const bestUrls = await selectBestLinks(searchResults, allLinks);
    console.log(`[Pipeline] ✓ AI selected ${bestUrls.length} URLs for reading`);

    // ══════════════════════════════════════════
    //  PHASE 3: Clean Content Extraction (deterministic)
    // ══════════════════════════════════════════
    onProgress?.({ type: "phase", phase: "extracting", status: "started", detail: "Reading articles" });
    const articles = await extractArticles(bestUrls, onProgress);
    onProgress?.({ type: "phase", phase: "extracting", status: "done", detail: `${articles.length} articles extracted` });

    if (articles.length === 0 && searchResults.length === 0) {
      console.error("[Pipeline] Research failed — no articles and no search results");
      onProgress?.({ type: "error", message: "Research pipeline failed to gather evidence." });
      return null;
    }

    // ══════════════════════════════════════════
    //  PHASE 4: Claim Extraction  →  EXTRACTION
    // ══════════════════════════════════════════
    onProgress?.({ type: "claims", count: 0, status: "extracting" });
    onProgress?.({ type: "phase", phase: "claims", status: "started", detail: "Extracting evidence claims" });

    const snippetArticles: ExtractedArticle[] = searchResults
      .filter(r => r.snippet && r.snippet.length > 100)
      .slice(0, 10)
      .map(r => ({
        url: "",
        title: r.query,
        source: "search-snippet",
        date: null,
        author: null,
        text: r.snippet,
        wordCount: r.snippet.split(/\s+/).length,
      }));

    const allArticles = [...articles, ...snippetArticles];
    let claims = await extractClaims(allArticles, profile.skills);
    onProgress?.({ type: "claims", count: claims.length, status: "done" });
    onProgress?.({ type: "phase", phase: "claims", status: "done", detail: `${claims.length} claims extracted` });

    // ══════════════════════════════════════════
    //  PHASE 5: Source Trust Scoring (deterministic)
    // ══════════════════════════════════════════
    claims = applyTrustWeighting(claims);
    const sourceTrust = getSourceBreakdown(claims);
    console.log(`[Phase 5] ✓ Trust scored ${sourceTrust.length} sources`);

    // ══════════════════════════════════════════
    //  PHASES 5b + 6 + 6b: RUN IN PARALLEL for speed
    //  Embedding, Contradiction Detection, and Reranking are
    //  all independent — they all read claims, none modifies them.
    // ══════════════════════════════════════════
    onProgress?.({ type: "phase", phase: "embedding", status: "started", detail: "Semantic deduplication" });
    onProgress?.({ type: "phase", phase: "contradictions", status: "started" });
    onProgress?.({ type: "phase", phase: "reranking", status: "started", detail: "Ranking evidence by relevance" });

    const [embeddingResult, contradictions, rerankingResult] = await Promise.all([
      runSemanticDedup(claims),
      detectContradictions(claims),
      rerankClaims(claims, adjustedProfile),
    ]);

    // Apply embedding dedup results
    claims = embeddingResult.deduplicatedClaims;
    onProgress?.({ type: "phase", phase: "embedding", status: "done", detail: embeddingResult.embeddingUsed ? `Deduplicated to ${claims.length} unique claims` : "Skipped (no embedding models)" });
    onProgress?.({ type: "phase", phase: "contradictions", status: "done", detail: `${contradictions.length} contradictions found` });

    // Apply reranking results (use the reranked subset)
    claims = rerankingResult.rankedClaims;
    onProgress?.({ type: "phase", phase: "reranking", status: "done", detail: rerankingResult.rerankingUsed ? `Selected top ${claims.length} by relevance` : `Sorted ${claims.length} by confidence` });

    // ══════════════════════════════════════════
    //  PHASE 7a: Classification & Filtering  →  CLASSIFICATION
    //  [Graceful: falls back to keyword heuristics]
    // ══════════════════════════════════════════
    onProgress?.({ type: "phase", phase: "classification", status: "started", detail: "Filtering junk and hype" });
    const classificationResult = await classifyAndFilterClaims(claims);
    claims = classificationResult.kept;
    onProgress?.({ type: "phase", phase: "classification", status: "done", detail: `${claims.length} quality claims retained (filtered ${classificationResult.filtered.length})` });

    // ══════════════════════════════════════════
    //  PHASE 7: Deterministic Scoring  →  DEEP_REASONING
    // ══════════════════════════════════════════
    onProgress?.({ type: "scoring", status: "computing" });
    onProgress?.({ type: "phase", phase: "scoring", status: "started", detail: "Computing risk score" });
    const scores = await computeScores(adjustedProfile, claims, contradictions, realism);
    if (!scores) {
      onProgress?.({ type: "error", message: "Scoring engine failed" });
      return null;
    }
    onProgress?.({ type: "scoring", status: "done", risk: scores.risk });
    onProgress?.({ type: "phase", phase: "scoring", status: "done", detail: `Risk: ${scores.risk}%` });

    // ══════════════════════════════════════════
    //  PHASE 8: Structured Reasoning  →  DEEP_REASONING
    // ══════════════════════════════════════════
    onProgress?.({ type: "phase", phase: "reasoning", status: "started", detail: "AI analyzing evidence" });
    const reasoning = await performReasoning(adjustedProfile, scores, claims, contradictions, realism);
    onProgress?.({ type: "phase", phase: "reasoning", status: "done" });

    // ══════════════════════════════════════════
    //  PHASE 9: Report Generation  →  DEEP_REASONING
    // ══════════════════════════════════════════
    onProgress?.({ type: "phase", phase: "report", status: "started", detail: "Generating report" });
    const report = await generateReport(adjustedProfile, scores, reasoning, claims, contradictions, realism);
    onProgress?.({ type: "phase", phase: "report", status: "done" });

    // ══════════════════════════════════════════
    //  Evidence Quality Assessment (deterministic)
    // ══════════════════════════════════════════
    const evidenceQuality = assessEvidenceQuality(claims, articles, contradictions);

    // ══════════════════════════════════════════
    //  Assemble Final Result
    // ══════════════════════════════════════════
    const citations = articles.map(a => ({
      url: a.url,
      title: a.title,
      source: a.source,
    }));

    const pipelineDuration = Date.now() - pipelineStart;
    console.log(`[Pipeline] ✓ Complete in ${Math.round(pipelineDuration / 1000)}s — Risk: ${scores.risk}% (${scores.riskLevel}), Credibility: ${Math.round(realism.credibilityScore * 100)}%`);
    console.log(`[Pipeline] Evidence: ${claims.length} claims | Embedding: ${embeddingResult.embeddingUsed} | Reranking: ${rerankingResult.rerankingUsed} | Classifier: ${classificationResult.classifierUsed}`);

    return {
      profileRealism: {
        credibilityScore: realism.credibilityScore,
        breadthPenalty: realism.breadthPenalty,
        specializationDepth: realism.specializationDepth,
        domainConsistency: realism.domainConsistency,
        inflationRisk: realism.inflationRisk,
        domainCount: realism.domainCount,
        effectiveDomainCount: realism.effectiveDomainCount ?? realism.domainCount,
        primaryDomains: realism.primaryDomains,
        notes: realism.notes,
      },
      scores,
      evidence: claims,
      contradictions,
      reasoning,
      report,
      citations,
      evidenceQuality,
      meta: {
        searchesExecuted: searchResults.length,
        articlesRead: articles.length,
        claimsExtracted: claims.length,
        contradictionsFound: contradictions.length,
        pipelineDurationMs: pipelineDuration,
      },
    };
  } catch (error) {
    console.error("[Pipeline] Fatal error:", error);
    onProgress?.({ type: "error", message: error instanceof Error ? error.message : "Pipeline failed" });
    return null;
  }
}

// ── Evidence Quality Assessment (deterministic) ──────────────────
function assessEvidenceQuality(
  claims: ExtractedClaim[],
  articles: { url: string; title: string; source: string }[],
  contradictions: { confidenceImpact: number }[]
): { strength: number; weaknesses: string[] } {
  const weaknesses: string[] = [];
  let strength = 0.5;

  if (claims.length >= 15) strength += 0.2;
  else if (claims.length >= 8) strength += 0.1;
  else if (claims.length < 4) {
    strength -= 0.15;
    weaknesses.push("Very few evidence claims were extracted from research.");
  }

  if (articles.length >= 4) strength += 0.1;
  else if (articles.length < 2) {
    strength -= 0.1;
    weaknesses.push("Few articles were successfully read — evidence may be incomplete.");
  }

  const avgConf = claims.length > 0
    ? claims.reduce((s, c) => s + c.confidence, 0) / claims.length
    : 0;
  if (avgConf < 0.4) {
    strength -= 0.1;
    weaknesses.push("Average claim confidence is low — sources may be unreliable.");
  }

  if (contradictions.length > 2) {
    strength -= 0.1;
    weaknesses.push(`${contradictions.length} contradictions detected — evidence is conflicting.`);
  }

  const snippetOnly = claims.filter(c => c.source === "search-snippet").length;
  if (snippetOnly > claims.length * 0.7) {
    strength -= 0.1;
    weaknesses.push("Most evidence comes from search snippets, not full articles.");
  }

  if (weaknesses.length === 0) {
    weaknesses.push("Evidence quality is adequate for this analysis.");
  }

  return {
    strength: Math.max(0.1, Math.min(1, Math.round(strength * 100) / 100)),
    weaknesses,
  };
}

// ── Helper: AI (UTILITY) selects best links from search results ──
async function selectBestLinks(
  searchResults: { query: string; snippet: string }[],
  allLinks: string[]
): Promise<string[]> {
  if (allLinks.length <= 8) return allLinks;

  const system = `You are a research assistant. Given search result snippets and URLs, select the most promising URLs for deep reading.
Prioritize: research reports, hiring data, AI capability analyses, industry forecasts.
Avoid: tutorials, landing pages, marketing pages, job boards.
Return a JSON array of URL strings. Only output the JSON array.`;

  const prompt = `Snippets:\n${searchResults.slice(0, 15).map(r => `"${r.query}": ${r.snippet.substring(0, 200)}`).join("\n")}\n\nURLs:\n${allLinks.slice(0, 30).join("\n")}\n\nSelect the best 10-12 URLs:`;

  const text = await callTypedLLM("utility", system, prompt, { maxTokens: 800, temperature: 0.1 });
  if (text) {
    const urls = parseJSON<string[]>(text);
    if (urls && Array.isArray(urls)) return urls.slice(0, 15);
  }

  return allLinks.slice(0, 12);
}
