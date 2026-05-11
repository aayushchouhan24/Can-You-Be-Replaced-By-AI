// ═══════════════════════════════════════════════════════════════
//  PHASE 5 — SOURCE TRUST SCORING
//  Assigns reliability scores to each source domain
// ═══════════════════════════════════════════════════════════════

import type { ExtractedClaim, SourceTrust } from "./types.js";

// ── Known domain trust scores ──
const DOMAIN_TRUST: Record<string, { score: number; category: SourceTrust["category"] }> = {
  // Research & Academic
  "arxiv.org":           { score: 0.95, category: "research" },
  "nature.com":          { score: 0.95, category: "research" },
  "science.org":         { score: 0.95, category: "research" },
  "ieee.org":            { score: 0.90, category: "research" },
  "acm.org":             { score: 0.90, category: "research" },
  "nber.org":             { score: 0.90, category: "research" },

  // AI Companies (high signal but biased)
  "anthropic.com":       { score: 0.85, category: "tech" },
  "openai.com":          { score: 0.85, category: "tech" },
  "deepmind.google":     { score: 0.85, category: "tech" },
  "ai.meta.com":         { score: 0.80, category: "tech" },

  // Enterprise research
  "mckinsey.com":        { score: 0.85, category: "enterprise" },
  "gartner.com":         { score: 0.85, category: "enterprise" },
  "forrester.com":       { score: 0.85, category: "enterprise" },
  "deloitte.com":        { score: 0.80, category: "enterprise" },
  "bcg.com":             { score: 0.80, category: "enterprise" },
  "pwc.com":             { score: 0.80, category: "enterprise" },
  "weforum.org":         { score: 0.80, category: "enterprise" },
  "bls.gov":             { score: 0.90, category: "enterprise" },
  "indeed.com":          { score: 0.80, category: "enterprise" },
  "linkedin.com":        { score: 0.75, category: "enterprise" },

  // Tech news (generally reliable)
  "techcrunch.com":      { score: 0.75, category: "news" },
  "theverge.com":        { score: 0.70, category: "news" },
  "arstechnica.com":     { score: 0.80, category: "news" },
  "wired.com":           { score: 0.75, category: "news" },
  "bbc.com":             { score: 0.80, category: "news" },
  "reuters.com":         { score: 0.85, category: "news" },
  "nytimes.com":         { score: 0.80, category: "news" },
  "bloomberg.com":       { score: 0.80, category: "news" },
  "ft.com":              { score: 0.80, category: "news" },
  "thenewstack.io":      { score: 0.70, category: "news" },
  "zdnet.com":           { score: 0.65, category: "news" },
  "infoworld.com":       { score: 0.65, category: "news" },
  "venturebeat.com":     { score: 0.65, category: "news" },

  // Developer community (signal but noisy)
  "stackoverflow.com":   { score: 0.65, category: "community" },
  "github.com":          { score: 0.60, category: "community" },
  "dev.to":              { score: 0.45, category: "community" },
  "hackernews.com":      { score: 0.55, category: "community" },
  "news.ycombinator.com":{ score: 0.55, category: "community" },
  "reddit.com":          { score: 0.40, category: "community" },

  // Blogs (lowest trust)
  "medium.com":          { score: 0.30, category: "blog" },
  "substack.com":        { score: 0.35, category: "blog" },
  "wordpress.com":       { score: 0.25, category: "blog" },
  "blogger.com":         { score: 0.20, category: "blog" },
  "hashnode.dev":        { score: 0.30, category: "blog" },
  "freecodecamp.org":    { score: 0.45, category: "blog" },
};

/**
 * Get trust score for a domain. Unknown domains get a default score.
 */
export function getSourceTrust(domain: string): SourceTrust {
  const clean = domain.replace("www.", "").toLowerCase();

  // Check exact match
  if (DOMAIN_TRUST[clean]) {
    const d = DOMAIN_TRUST[clean];
    return { domain: clean, trustScore: d.score, category: d.category };
  }

  // Check partial match (e.g. "blog.google" matches "google")
  for (const [known, data] of Object.entries(DOMAIN_TRUST)) {
    if (clean.endsWith(known) || known.endsWith(clean)) {
      return { domain: clean, trustScore: data.score, category: data.category };
    }
  }

  // Default based on TLD heuristics
  if (clean.endsWith(".gov") || clean.endsWith(".edu")) {
    return { domain: clean, trustScore: 0.85, category: "research" };
  }
  if (clean.endsWith(".org")) {
    return { domain: clean, trustScore: 0.60, category: "community" };
  }

  return { domain: clean, trustScore: 0.45, category: "unknown" };
}

/**
 * Apply trust weighting to claims.
 * Low-trust source claims get their confidence reduced.
 */
export function applyTrustWeighting(claims: ExtractedClaim[]): ExtractedClaim[] {
  return claims.map(claim => {
    const trust = getSourceTrust(claim.source);
    // Blend claim confidence with source trust
    const adjustedConfidence = claim.confidence * 0.6 + trust.trustScore * 0.4;
    return {
      ...claim,
      confidence: Math.round(adjustedConfidence * 100) / 100,
    };
  });
}

/**
 * Get trust breakdown for all unique sources in the claims.
 */
export function getSourceBreakdown(claims: ExtractedClaim[]): SourceTrust[] {
  const domains = [...new Set(claims.map(c => c.source))];
  return domains.map(d => getSourceTrust(d));
}
