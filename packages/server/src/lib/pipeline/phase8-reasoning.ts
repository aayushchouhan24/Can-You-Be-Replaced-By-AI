// ═══════════════════════════════════════════════════════════════
//  PHASE 8 — STRUCTURED REASONING (v2 — Balanced)
//  AI reasons ONLY on structured evidence, not raw text
// ═══════════════════════════════════════════════════════════════

import { callTypedLLM, parseJSON } from "./llm.js";
import type {
  ExtractedClaim, Contradiction, DeterministicScore,
  UserProfile, StructuredReasoning,
} from "./types.js";
import type { ProfileRealism } from "./phase0-realism.js";

const SYSTEM = `You are an evidence-driven labor market and capability analysis engine.

You will receive a computed risk score with factor breakdown, evidence claims, contradictions, and a user skill profile.

YOUR JOB:
- Identify the user's STRONGEST protection factors (backed by evidence)
- Identify their HIGHEST risk factors (backed by evidence)
- Provide balanced, analytical reasoning
- Acknowledge uncertainties where evidence is weak

CORE PRINCIPLES:

1. BREADTH ≠ FAKE: A multidisciplinary profile is NOT automatically suspicious. Distinguish between:
   - Disconnected random skills (suspicious)
   - Coherent engineering ecosystems (valid). Example: React + Three.js + WebGL + Node.js + Embedded + IoT + CAD + Electronics = a real builder/system-engineer profile.

2. SKILL ADJACENCY: Connected skills reinforce each other. React + Next.js + TypeScript = one ecosystem. Embedded + Electronics + IoT = one ecosystem. DO NOT count adjacent skills as separate domains.

3. TOOL COMMODITIZATION ≠ REPLACEMENT: AI can generate code in a stack does NOT mean high replacement risk.
   Separate: AI-assisted implementation FROM system ownership, architecture, debugging, deployment, hardware/software coordination, production accountability.
   AI replacing boilerplate ≠ AI replacing the engineer.

4. PRESERVE HIGH-SIGNAL SKILLS: Rare or defensible skills (WebGL, graphics pipelines, embedded systems, robotics, CAD, hardware/software integration, systems architecture) must NOT be drowned out by common skills like React/TypeScript/Python.

5. DO NOT PUNISH HIGH ACHIEVERS: A person having many connected skills is NOT evidence of lying. Some people learn obsessively, build across disciplines, or started very young. Only flag inflation when claims genuinely contradict each other or proficiency shows no variation.

6. SCORE THE PERSON'S ACTUAL WORK: A React developer building graphics systems, real-time visualization, IoT dashboards, and production architecture is NOT equivalent to basic CRUD work. Context matters more than tool names.

7. USE THE USER'S SELF-RATED PROFICIENCY AS-IS: Do NOT claim a skill is "rated lower" when it is rated 100%. Do NOT hallucinate profile details. Only use actual profile data.

8. Be specific: name skills, name sources, reference statistics from the evidence.

Return JSON:
{
  "strongestProtectionFactors": ["3-4 specific factors that protect this person, each referencing evidence"],
  "highestRiskFactors": ["3-4 specific factors that put this person at risk, each referencing evidence"],
  "reasoning": "2-3 paragraphs of analytical reasoning. Balance protection and risk. Reference specific claims and sources.",
  "uncertainties": ["2-3 areas where evidence is weak, contradictory, or missing"]
}

JSON only.`;

export async function performReasoning(
  profile: UserProfile,
  scores: DeterministicScore,
  claims: ExtractedClaim[],
  contradictions: Contradiction[],
  realism?: ProfileRealism
): Promise<StructuredReasoning> {
  console.log("[Phase 8] Performing structured reasoning...");

  const skillProfile = profile.skills
    .map(s => `${s}: ${profile.proficiency[s] ?? 25}%`)
    .join(", ");

  const claimData = claims.slice(0, 25).map(c =>
    `- [${c.category}] "${c.claim}" (${c.source}, conf: ${c.confidence})`
  ).join("\n");

  const contradictionData = contradictions.length > 0
    ? contradictions.map(c => `- "${c.topic}": "${c.claimA}" vs "${c.claimB}"`).join("\n")
    : "None.";

  const factorBreakdown = Object.entries(scores.factors)
    .map(([k, v]) => `  ${k}: ${v}`)
    .join("\n");

  const realismSection = realism ? `
PROFILE CREDIBILITY:
- Credibility Score: ${Math.round(realism.credibilityScore * 100)}%
- Effective domain clusters: ${realism.effectiveDomainCount ?? realism.domainCount} (from ${realism.domainCount} raw domains)
- Specialization Depth: ${Math.round(realism.specializationDepth * 100)}%
- Notes: ${realism.notes.join("; ")}` : '';

  const prompt = `COMPUTED SCORES:
Risk: ${scores.risk}% (${scores.riskLevel})
Time to disruption: ${scores.timeToDisruption} years
Trend: ${scores.trend}
Confidence: ${scores.confidence}%

FACTOR BREAKDOWN:
${factorBreakdown}

EVIDENCE (${claims.length} claims):
${claimData || "No evidence available."}

CONTRADICTIONS:
${contradictionData}

USER PROFILE:
Skills (${profile.skills.length} total): ${skillProfile}
Experience: ${profile.context.skillYears} years
Work type: ${profile.context.workType}
Description: "${profile.context.about || "none"}"
${realismSection}

Analyze this person's position. Be balanced, analytical, and evidence-grounded:`;

  const text = await callTypedLLM("deep reasoning", SYSTEM, prompt, { maxTokens: 2000, temperature: 0.1 });
  if (!text) {
    return {
      strongestProtectionFactors: ["Insufficient evidence to determine protection factors."],
      highestRiskFactors: ["Insufficient evidence to determine risk factors."],
      reasoning: "Research pipeline did not yield enough evidence for detailed reasoning.",
      uncertainties: ["Research data was insufficient for this analysis."],
    };
  }

  const parsed = parseJSON<StructuredReasoning>(text);
  if (!parsed) {
    return {
      strongestProtectionFactors: ["Analysis produced unstructured results."],
      highestRiskFactors: ["Analysis produced unstructured results."],
      reasoning: text.substring(0, 1000),
      uncertainties: ["Structured parsing failed."],
    };
  }

  console.log("[Phase 8] ✓ Reasoning complete");
  return {
    strongestProtectionFactors: Array.isArray(parsed.strongestProtectionFactors) ? parsed.strongestProtectionFactors : [],
    highestRiskFactors: Array.isArray(parsed.highestRiskFactors) ? parsed.highestRiskFactors : [],
    reasoning: typeof parsed.reasoning === "string" ? parsed.reasoning : "Reasoning unavailable.",
    uncertainties: Array.isArray(parsed.uncertainties) ? parsed.uncertainties : [],
  };
}
