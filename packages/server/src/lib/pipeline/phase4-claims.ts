// ═══════════════════════════════════════════════════════════════
//  PHASE 4 — CLAIM EXTRACTION
//  Converts raw article text into structured evidence claims
// ═══════════════════════════════════════════════════════════════

import { callTypedLLM, parseJSON } from "./llm.js";
import type { ExtractedArticle, ExtractedClaim } from "./types.js";

const SYSTEM = `You are a research data extractor. Your job is to extract SPECIFIC, VERIFIABLE claims from article text.

Extract ONLY:
- Statistics with numbers (e.g. "45% of junior dev tasks automated")
- Named expert opinions (e.g. "Gartner predicts...")
- Hiring/market data (e.g. "frontend job postings dropped 30%")
- AI capability milestones (e.g. "GPT-5 can now generate full React apps")
- Industry forecasts with timeframes (e.g. "by 2027, 60% of...")

DO NOT extract:
- Vague opinions without evidence
- Marketing language
- Author's personal blog musings without data
- Speculative scenarios without expert backing

For each claim, provide:
- "claim": the specific factual claim (1-2 sentences max)
- "confidence": 0.0–1.0 (how reliable this claim appears — data-backed=high, opinion=medium, speculation=low)
- "category": one of "automation" | "market_demand" | "hiring" | "ai_capability" | "expert_opinion" | "industry_trend" | "statistic"
- "relevantSkills": array of skill names this claim relates to (use broad categories like "frontend", "backend", "devops", not "React Hooks")

Return a JSON array of claim objects. If the article has no extractable claims, return an empty array [].
Return ONLY the JSON array.`;

/**
 * Extract structured claims from a batch of articles.
 * Processes articles in parallel for speed.
 */
export async function extractClaims(
  articles: ExtractedArticle[],
  userSkills: string[]
): Promise<ExtractedClaim[]> {
  console.log(`[Phase 4] Extracting claims from ${articles.length} articles...`);
  const allClaims: ExtractedClaim[] = [];

  // Process in parallel batches of 10 for speed
  for (let i = 0; i < articles.length; i += 10) {
    const batch = articles.slice(i, i + 10);
    const batchResults = await Promise.all(
      batch.map(async (article) => {
        const prompt = `ARTICLE SOURCE: ${article.source} (${article.url})
PUBLISHED: ${article.date || "unknown"}
TITLE: ${article.title}
USER'S SKILLS: ${userSkills.join(", ")}

ARTICLE TEXT:
${article.text.substring(0, 6000)}

Extract all specific, evidence-based claims relevant to the user's skills:`;

        const text = await callTypedLLM("extraction", SYSTEM, prompt, { maxTokens: 2000, temperature: 0.1 });
        if (!text) return [];

        const parsed = parseJSON<any[]>(text);
        if (!parsed || !Array.isArray(parsed)) return [];

        return parsed
          .filter(c => c.claim && typeof c.claim === "string" && c.claim.length > 15)
          .map(c => ({
            claim: c.claim.substring(0, 300),
            source: article.source,
            sourceUrl: article.url,
            date: article.date,
            confidence: Math.max(0, Math.min(1, c.confidence ?? 0.5)),
            category: (["automation", "market_demand", "hiring", "ai_capability", "expert_opinion", "industry_trend", "statistic"].includes(c.category) ? c.category : "industry_trend") as ExtractedClaim["category"],
            relevantSkills: Array.isArray(c.relevantSkills) ? c.relevantSkills : [],
          }));
      })
    );

    for (const claims of batchResults) {
      allClaims.push(...claims);
    }
  }

  // Deduplicate similar claims
  const unique = deduplicateClaims(allClaims);
  console.log(`[Phase 4] ✓ Extracted ${unique.length} unique claims (from ${allClaims.length} raw)`);
  return unique;
}

function deduplicateClaims(claims: ExtractedClaim[]): ExtractedClaim[] {
  const seen = new Set<string>();
  return claims.filter(c => {
    const key = c.claim.toLowerCase().substring(0, 60);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
