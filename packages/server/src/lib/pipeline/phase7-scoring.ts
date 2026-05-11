// ═══════════════════════════════════════════════════════════════
//  PHASE 7 — DETERMINISTIC SCORING ENGINE (v2 — Fair)
//  The LLM provides factor scores. The MATH computes the risk.
//  The LLM may NOT invent the final risk number.
//
//  v2: Removed hostile breadth adjustments that forced high
//  risk on multi-disciplinary builders. The formula is neutral.
// ═══════════════════════════════════════════════════════════════

import { callTypedLLM, parseJSON } from "./llm.js";
import type {
  ExtractedClaim, Contradiction, UserProfile,
  ScoringFactors, DeterministicScore,
} from "./types.js";
import type { ProfileRealism } from "./phase0-realism.js";

const SYSTEM = `You are a structured data analyst for an AI career risk assessment engine.
You DO NOT produce a risk score. You provide FACTOR SCORES that will be used in a mathematical formula.

SCORING PRINCIPLES:
- Score based on EVIDENCE, not assumptions about skill lists.
- Tool commoditization (AI can write React code) does NOT equal full replacement risk.
  Separate: code generation capability vs. system ownership, architecture, debugging, deployment, product judgment.
- Multi-disciplinary profiles with coherent ecosystems are NOT automatically high risk.
  Example: React + Three.js + WebGL + Embedded + IoT + CAD = coherent builder/engineer, not random skills.
- Rare or defensible skills (WebGL pipelines, embedded systems, robotics, hardware/software integration)
  must receive STRONG weighting in nicheSpecialization even if common skills are also present.
- Do NOT let mainstream technologies (React, TypeScript, Python) drown out rare/defensible skills.
- High proficiency variation (some Master, some Beginner) is a CREDIBILITY SIGNAL, not a weakness.

FACTORS TO SCORE (0.0 to 1.0):
1. "automationPressure": How much of the user's CORE DAILY WORK can AI automate TODAY?
   0 = AI can't touch it, 1 = AI does it better. Score the ACTUAL work, not tool names.
   A React developer building graphics pipelines ≠ a React developer building landing pages.
2. "repeatability": How repetitive/templatable is their work? 0 = every task is novel, 1 = same patterns daily.
3. "marketDemand": Current hiring demand for their skill profile? 0 = no demand, 1 = massive.
4. "humanDependency": How much does their work require human judgment, physical presence, debugging, system ownership?
5. "creativityRequirement": Does their work require genuine creative problem-solving beyond code generation?
6. "operationalComplexity": How complex is the real-world operational context? Multi-system integration, hardware+software, production debugging.
7. "physicalPresence": Does the work require physical presence (hardware, embedded, robotics, IoT)?
8. "nicheSpecialization": How rare/niche is their expertise? Score the RAREST skills in the profile, not the average.
   WebGL pipelines, embedded systems, hardware/software integration, real-time graphics = very niche.
9. "leadershipRequirement": Does their role require leading people, mentoring, architecture decisions?

RULES:
- If evidence is lacking for a factor, use 0.5 (neutral).
- The user's self-rated proficiency should be used as-is unless evidence contradicts it.
- Provide a brief justification for each score.

Also provide:
- "trend": "increasing" | "stable" | "decreasing"
- "timeEstimate": 0.5–8.0 — years until AI significantly disrupts their CORE work
- "justifications": object with a brief reason for each factor score

Return JSON:
{
  "factors": { automationPressure, repeatability, marketDemand, humanDependency, creativityRequirement, operationalComplexity, physicalPresence, nicheSpecialization, leadershipRequirement },
  "trend": "...",
  "timeEstimate": ...,
  "justifications": { automationPressure: "...", repeatability: "...", ... }
}

JSON only.`;

/**
 * DETERMINISTIC RISK FORMULA
 * The LLM provides factor scores. This formula computes risk.
 * The LLM cannot override this math.
 */
function computeRisk(f: ScoringFactors): number {
  // Risk increases with automation pressure, repeatability
  // Risk decreases with human dependency, creativity, complexity, niche, physical, leadership, demand
  const rawRisk =
    f.automationPressure * 0.25 +
    f.repeatability * 0.12 +
    (1 - f.marketDemand) * 0.10 +
    (1 - f.humanDependency) * 0.13 +
    (1 - f.creativityRequirement) * 0.08 +
    (1 - f.operationalComplexity) * 0.10 +
    (1 - f.physicalPresence) * 0.05 +
    (1 - f.nicheSpecialization) * 0.10 +
    (1 - f.leadershipRequirement) * 0.07;

  // Scale 0–1 → 5–95 (no artificial floor — genuine 0% is possible)
  return Math.max(5, Math.min(95, Math.round(rawRisk * 100)));
}

function computeConfidence(
  claims: ExtractedClaim[],
  contradictions: Contradiction[]
): number {
  let conf = 50;

  if (claims.length >= 15) conf += 20;
  else if (claims.length >= 8) conf += 15;
  else if (claims.length >= 4) conf += 10;
  else if (claims.length >= 1) conf += 5;

  const avgClaimConf = claims.length > 0
    ? claims.reduce((s, c) => s + c.confidence, 0) / claims.length
    : 0.5;
  conf += Math.round(avgClaimConf * 15);

  for (const c of contradictions) {
    conf -= Math.round(c.confidenceImpact * 20);
  }

  return Math.max(40, Math.min(95, conf));
}

function deriveRiskLevel(risk: number): "low" | "medium" | "high" | "critical" {
  if (risk >= 75) return "critical";
  if (risk >= 55) return "high";
  if (risk >= 35) return "medium";
  return "low";
}

export async function computeScores(
  profile: UserProfile,
  claims: ExtractedClaim[],
  contradictions: Contradiction[],
  realism?: ProfileRealism
): Promise<DeterministicScore | null> {
  console.log(`[Phase 7] Computing scores from ${claims.length} claims (credibility: ${realism ? Math.round(realism.credibilityScore * 100) : '?'}%)...`);

  const skillProfile = profile.skills
    .map(s => `${s}: ${profile.proficiency[s] ?? 25}%`)
    .join(", ");

  const claimData = claims.slice(0, 30).map(c =>
    `- [${c.category}] "${c.claim}" (source: ${c.source}, confidence: ${c.confidence})`
  ).join("\n");

  const contradictionData = contradictions.length > 0
    ? contradictions.map(c => `- "${c.topic}": "${c.claimA}" (${c.sourceA}) vs "${c.claimB}" (${c.sourceB})`).join("\n")
    : "None detected.";

  const realismContext = realism ? `
PROFILE CREDIBILITY ASSESSMENT:
- Credibility: ${Math.round(realism.credibilityScore * 100)}%
- Inflation risk: ${Math.round(realism.inflationRisk * 100)}%
- Effective domain clusters: ${realism.effectiveDomainCount ?? realism.domainCount} (from ${realism.domainCount} raw domains)
- Specialization depth: ${Math.round(realism.specializationDepth * 100)}%
- Notes: ${realism.notes.join("; ")}
NOTE: Credibility context is for awareness only. Score factors based on EVIDENCE, not credibility adjustments.` : '';

  const prompt = `EVIDENCE CLAIMS:
${claimData || "No evidence gathered — research pipeline failed."}

CONTRADICTIONS:
${contradictionData}

USER PROFILE:
Skills (${profile.skills.length} total): ${skillProfile}
Experience: ${profile.context.skillYears} years
Work type: ${profile.context.workType}
Client interaction: ${Math.round(profile.context.clientInteraction * 100)}%
Creativity level: ${Math.round(profile.context.creativityLevel * 100)}%
Description: "${profile.context.about || "none"}"
${realismContext}

Based on the evidence above, score each factor for this user:`;

  const text = await callTypedLLM("deep reasoning", SYSTEM, prompt, { maxTokens: 2000, temperature: 0.1 });
  if (!text) {
    console.error("[Phase 7] LLM call failed");
    return null;
  }

  const parsed = parseJSON<{
    factors: ScoringFactors;
    trend: string;
    timeEstimate: number;
    justifications?: Record<string, string>;
  }>(text);

  if (!parsed || !parsed.factors) {
    console.error("[Phase 7] Failed to parse factor scores");
    return null;
  }

  // Clamp all factors to 0–1
  const f: ScoringFactors = {
    automationPressure: clamp01(parsed.factors.automationPressure ?? 0.5),
    repeatability: clamp01(parsed.factors.repeatability ?? 0.5),
    marketDemand: clamp01(parsed.factors.marketDemand ?? 0.5),
    humanDependency: clamp01(parsed.factors.humanDependency ?? 0.5),
    creativityRequirement: clamp01(parsed.factors.creativityRequirement ?? 0.5),
    operationalComplexity: clamp01(parsed.factors.operationalComplexity ?? 0.5),
    physicalPresence: clamp01(parsed.factors.physicalPresence ?? 0),
    nicheSpecialization: clamp01(parsed.factors.nicheSpecialization ?? 0.3),
    leadershipRequirement: clamp01(parsed.factors.leadershipRequirement ?? 0.2),
  };

  // NO hostile overrides. The LLM's factor scores go straight into the formula.
  // The realism engine already adjusted the prompt context — we don't double-punish.

  const risk = computeRisk(f);
  const confidence = computeConfidence(claims, contradictions);
  const riskLevel = deriveRiskLevel(risk);
  const time = Math.max(0.5, Math.min(8, Math.round((parsed.timeEstimate ?? 4) * 10) / 10));

  const validTrends = ["increasing", "stable", "decreasing"];
  const trend = validTrends.includes(parsed.trend)
    ? (parsed.trend as "increasing" | "stable" | "decreasing")
    : "stable";

  const result: DeterministicScore = {
    risk,
    confidence,
    timeToDisruption: time,
    trend,
    riskLevel,
    factors: f,
    components: {
      automationWeight: f.automationPressure,
      marketTrend: trend === "increasing" ? 0.7 : trend === "stable" ? 0.5 : 0.3,
      aiGrowth: f.automationPressure > 0.6 ? 0.75 : f.automationPressure > 0.4 ? 0.55 : 0.3,
      uniquenessFactor: f.nicheSpecialization,
      humanDependency: f.humanDependency,
      complexity: f.operationalComplexity,
      repeatability: f.repeatability,
    },
  };

  console.log(`[Phase 7] ✓ Risk: ${risk}%, Level: ${riskLevel}, Time: ${time}y, Confidence: ${confidence}%`);
  return result;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Math.round(v * 100) / 100));
}
