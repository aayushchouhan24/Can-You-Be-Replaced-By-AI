// ═══════════════════════════════════════════════════════════════
//  PHASE 9 — HUMAN REPORT GENERATION (v2 — Accurate Reality)
//  Generates the user-facing report from structured reasoning.
//  Goal: ACCURATE REALITY MODELING, not forced negativity or positivity.
// ═══════════════════════════════════════════════════════════════

import { callTypedLLM, parseJSON } from "./llm.js";
import type {
  DeterministicScore, StructuredReasoning, ExtractedClaim,
  Contradiction, UserProfile, FinalReport,
} from "./types.js";
import type { ProfileRealism } from "./phase0-realism.js";

const SYSTEM = `You are an evidence-driven labor-market risk analyst.
You are given a COMPUTED RISK SCORE (the math is done, you cannot change it) and structured evidence.
Your job is to explain WHY the risk is what it is, referencing specific evidence.

CORE RULES:
1. The summary MUST accurately reflect the computed risk number. Do NOT add spin in either direction.
2. Use neutral analytical reasoning — NOT forced optimism, NOT forced negativity.
3. NEVER hallucinate profile details. If a skill is rated 100%, do NOT claim it is "rated lower" or "a smaller portion."
4. Distinguish tool commoditization from actual replacement. AI writing React code ≠ AI replacing the architect, debugger, deployer, system owner.
5. Rare/defensible skills (WebGL, embedded systems, IoT, hardware/software integration, CAD, graphics pipelines) must be prominently featured in protection analysis.
6. Common skills (React, TypeScript, Python) should be analyzed IN CONTEXT — a React developer building real-time 3D graphics systems is NOT equivalent to one building landing pages.
7. Multi-disciplinary coherence is a STRENGTH when domains are connected. Do NOT characterize it as a weakness.
8. Reference real claims from the evidence. Do NOT invent statistics.
9. If contradictions exist in evidence, mention them.
10. Be specific: name skills, name sources, name tools.

TONE: Professional analyst. Not motivational, not hostile. Like a senior strategist writing a market brief.

GENERATE:
1. "summary": 4-5 sentences. Lead with the risk context. Name what's exposed AND what's protected. Be balanced.
2. "reasons": 6 evidence-grounded observations. Mix of risk factors AND protective factors.
   - At least one must address automation tools currently impacting skills in this profile.
   - At least one must address defensibility from rare/complex skills.
   - At least one must address market demand from evidence.
3. "actions": 6 concrete, specific recommendations.
   - Name specific domains, tools, certifications, or roles.
   - If the person has rare skills, recommend DEEPENING those, not abandoning them.
   - Actions should be actionable, not generic ("upskill continuously" is BANNED).
4. "news": 4 real findings from the evidence. Format as: "[Source]: [claim]". Never fabricate.

Return JSON:
{
  "summary": "...",
  "reasons": ["...", "...", ...],
  "actions": ["...", "...", ...],
  "news": ["...", "...", ...]
}

JSON only.`;

export async function generateReport(
  profile: UserProfile,
  scores: DeterministicScore,
  reasoning: StructuredReasoning,
  claims: ExtractedClaim[],
  contradictions: Contradiction[],
  realism?: ProfileRealism
): Promise<FinalReport> {
  console.log("[Phase 9] Generating human report...");

  const skillProfile = profile.skills
    .map(s => `${s}: ${profile.proficiency[s] ?? 25}%`)
    .join(", ");

  const topClaims = claims.slice(0, 20).map(c =>
    `- "${c.claim}" (${c.source}, ${c.category})`
  ).join("\n");

  const realismBlock = realism ? `
PROFILE CREDIBILITY:
- Credibility: ${Math.round(realism.credibilityScore * 100)}% | Inflation Risk: ${Math.round(realism.inflationRisk * 100)}%
- Effective domain clusters: ${realism.effectiveDomainCount ?? realism.domainCount} (from ${realism.domainCount} raw domains)
- ${realism.notes.join("\n- ")}` : '';

  const prompt = `COMPUTED RISK: ${scores.risk}% (${scores.riskLevel})
TIME TO DISRUPTION: ${scores.timeToDisruption} years
TREND: ${scores.trend}
CONFIDENCE: ${scores.confidence}%

STRONGEST PROTECTION FACTORS:
${reasoning.strongestProtectionFactors.map(f => `- ${f}`).join("\n")}

HIGHEST RISK FACTORS:
${reasoning.highestRiskFactors.map(f => `- ${f}`).join("\n")}

ANALYTICAL REASONING:
${reasoning.reasoning}

UNCERTAINTIES:
${reasoning.uncertainties.map(u => `- ${u}`).join("\n")}

CONTRADICTIONS (${contradictions.length}):
${contradictions.length > 0 ? contradictions.map(c => `- "${c.topic}": ${c.claimA} vs ${c.claimB}`).join("\n") : "None detected."}

KEY EVIDENCE CLAIMS:
${topClaims || "No evidence available."}

USER PROFILE:
Skills (${profile.skills.length} total): ${skillProfile}
Experience: ${profile.context.skillYears} years
Work type: ${profile.context.workType}
Description: "${profile.context.about || "none"}"
${realismBlock}

Write the user-facing report. Be accurate and balanced:`;

  const text = await callTypedLLM("deep reasoning", SYSTEM, prompt, {
    maxTokens: 2500,
    temperature: 0.5,
  });

  if (!text) {
    return buildFallbackReport(scores, reasoning, claims);
  }

  const parsed = parseJSON<FinalReport>(text);
  if (!parsed) {
    return buildFallbackReport(scores, reasoning, claims);
  }

  console.log("[Phase 9] ✓ Report generated");
  return {
    summary: typeof parsed.summary === "string" ? parsed.summary : buildFallbackSummary(scores),
    reasons: Array.isArray(parsed.reasons) ? parsed.reasons.slice(0, 6) : [],
    actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 7) : [],
    news: Array.isArray(parsed.news) ? parsed.news.slice(0, 5) : [],
  };
}

function buildFallbackReport(
  scores: DeterministicScore,
  reasoning: StructuredReasoning,
  claims: ExtractedClaim[]
): FinalReport {
  return {
    summary: buildFallbackSummary(scores),
    reasons: [
      ...reasoning.highestRiskFactors.slice(0, 3),
      ...reasoning.strongestProtectionFactors.slice(0, 3),
    ],
    actions: [
      "Diversify your skill set into areas where AI has demonstrated limitations.",
      "Focus on skills requiring physical presence, human judgment, or creative direction.",
      "Build expertise in AI tools themselves to become an AI-augmented professional.",
    ],
    news: claims.slice(0, 4).map(c => `${c.claim} (Source: ${c.source})`),
  };
}

function buildFallbackSummary(scores: DeterministicScore): string {
  return `Your overall AI replacement risk is ${scores.risk}% (${scores.riskLevel}). Based on the evidence gathered, AI is expected to significantly impact your core work within approximately ${scores.timeToDisruption} years. The trend in your domain is ${scores.trend}. Our confidence in this assessment is ${scores.confidence}%, based on the volume and quality of evidence available.`;
}
