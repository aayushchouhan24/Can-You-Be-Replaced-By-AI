// ═══════════════════════════════════════════════════════════════
//  PHASE 6 — CONTRADICTION DETECTION
//  Identifies conflicting evidence across claims
// ═══════════════════════════════════════════════════════════════

import { callTypedLLM, parseJSON } from "./llm.js";
import type { ExtractedClaim, Contradiction } from "./types.js";

const SYSTEM = `You are a research analyst specializing in detecting conflicting evidence.

Given a set of evidence claims from multiple sources, identify DIRECT CONTRADICTIONS.

A contradiction is when:
- Source A says demand for X is growing, Source B says it's declining
- Source A says AI can do X, Source B says AI still can't do X
- Source A gives a statistic that conflicts with Source B's statistic
- Expert opinions directly disagree about the same topic

A contradiction is NOT:
- Two claims about different topics
- Claims that are simply unrelated
- Claims from the same source about different aspects
- Nuanced differences that aren't actual conflicts

For each contradiction, provide:
- "claimA": the first claim text
- "sourceA": the source domain
- "claimB": the conflicting claim text
- "sourceB": the source domain
- "topic": what topic they conflict on (1-5 words)
- "confidenceImpact": 0.0–1.0 (how much this contradiction should reduce overall confidence — major conflicts = 0.3+, minor = 0.1)

Return a JSON array. If there are no contradictions, return [].
Return ONLY the JSON array.`;

export async function detectContradictions(claims: ExtractedClaim[]): Promise<Contradiction[]> {
  if (claims.length < 2) return [];

  console.log(`[Phase 6] Checking ${claims.length} claims for contradictions...`);

  // Format claims concisely for the LLM
  const claimList = claims.map((c, i) =>
    `[${i}] "${c.claim}" — source: ${c.source}, category: ${c.category}, confidence: ${c.confidence}`
  ).join("\n");

  const prompt = `Analyze these ${claims.length} evidence claims for DIRECT contradictions:

${claimList}

Identify any pairs of claims that directly contradict each other:`;

  const text = await callTypedLLM("reasoning", SYSTEM, prompt, { maxTokens: 1500, temperature: 0.1 });
  if (!text) return [];

  const parsed = parseJSON<Contradiction[]>(text);
  if (!parsed || !Array.isArray(parsed)) return [];

  const valid = parsed.filter(c =>
    c.claimA && c.claimB && c.sourceA && c.sourceB && c.topic
  ).map(c => ({
    claimA: String(c.claimA),
    sourceA: String(c.sourceA),
    claimB: String(c.claimB),
    sourceB: String(c.sourceB),
    topic: String(c.topic),
    confidenceImpact: Math.max(0, Math.min(0.5, c.confidenceImpact ?? 0.15)),
  }));

  console.log(`[Phase 6] ✓ Found ${valid.length} contradictions`);
  return valid;
}
