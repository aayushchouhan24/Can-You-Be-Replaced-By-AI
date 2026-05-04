import type { Skill, Context, ScoringResult } from "@/types";
import type { TrendSignal } from "@/types";
import { findSkillById, findSkillByName, getAllSkills } from "@/data/skills";
import { findTrend } from "@/data/trends";

// ─── Clamp utility ───
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

// ─── Resolve skills from user input ───
export function resolveSkills(skillNames: string[]): Skill[] {
  const resolved: Skill[] = [];
  const allSkills = getAllSkills();

  for (const name of skillNames) {
    // Try exact id match first
    let skill = findSkillById(name);
    if (!skill) {
      // Try name match
      skill = findSkillByName(name);
    }
    if (!skill) {
      // Fuzzy: find by partial name match
      const lower = name.toLowerCase();
      skill = allSkills.find(
        (s) =>
          s.name.toLowerCase().includes(lower) ||
          s.id.includes(lower)
      );
    }
    if (skill) {
      resolved.push(skill);
    } else {
      // Custom skill — assign high risk values (unknown skills are likely automatable)
      resolved.push({
        id: name.toLowerCase().replace(/\s+/g, "-"),
        name,
        category: "Custom",
        automationWeight: 0.65,
        humanDependency: 0.35,
        complexity: 0.4,
        repeatability: 0.6,
      });
    }
  }

  return resolved;
}

// ─── Compute averages ───
function computeAverages(
  skills: Skill[],
  proficiency: Record<string, number>
) {
  if (skills.length === 0) {
    return {
      avgAutomationWeight: 0.5,
      avgHumanDependency: 0.5,
      avgComplexity: 0.5,
      avgRepeatability: 0.5,
    };
  }

  let totalAutomation = 0;
  let totalHuman = 0;
  let totalComplexity = 0;
  let totalRepeatability = 0;

  for (const skill of skills) {
    // Proficiency strongly modifies automation risk
    // Expert (100%) gets 30% reduction, Beginner (0%) gets 15% increase
    const prof = (proficiency[skill.name] ?? proficiency[skill.id] ?? 25) / 100;
    const profModifier = prof >= 0.8 ? 0.70        // Expert: -30%
      : prof >= 0.6 ? 0.85                          // Advanced: -15%
      : prof >= 0.4 ? 1.0                           // Intermediate: baseline
      : prof >= 0.2 ? 1.10                           // Junior: +10%
      : 1.18;                                        // Beginner: +18%

    totalAutomation += skill.automationWeight * profModifier;
    totalHuman += skill.humanDependency * (prof >= 0.8 ? 1.15 : 1.0); // Experts are MORE human-dependent (they do things AI can't)
    totalComplexity += skill.complexity;
    totalRepeatability += skill.repeatability * profModifier;
  }

  const count = skills.length;
  return {
    avgAutomationWeight: totalAutomation / count,
    avgHumanDependency: totalHuman / count,
    avgComplexity: totalComplexity / count,
    avgRepeatability: totalRepeatability / count,
  };
}

// ─── Compute market trend & AI growth from trend signals ───
function computeTrendFactors(skills: Skill[]): {
  marketTrend: number;
  aiGrowth: number;
  overallTrend: "increasing" | "stable" | "decreasing";
} {
  const trends: TrendSignal[] = [];

  for (const skill of skills) {
    const trend = findTrend(skill.id);
    if (trend) {
      trends.push(trend);
    }
  }

  if (trends.length === 0) {
    return { marketTrend: 0.5, aiGrowth: 0.5, overallTrend: "stable" };
  }

  // marketTrend: higher = more demand decline = more risk
  // Convert demandChange (-1 to 1) to risk factor (0 to 1)
  const avgDemandChange =
    trends.reduce((sum, t) => sum + t.demandChange, 0) / trends.length;
  const marketTrend = clamp(0.5 - avgDemandChange * 0.5, 0, 1);

  // aiGrowth: direct average of automation progress
  const aiGrowth =
    trends.reduce((sum, t) => sum + t.automationProgress, 0) / trends.length;

  // Overall trend direction
  let overallTrend: "increasing" | "stable" | "decreasing";
  const avgProgress =
    trends.reduce((sum, t) => sum + t.automationProgress, 0) / trends.length;
  if (avgProgress > 0.55) overallTrend = "increasing";
  else if (avgProgress < 0.35) overallTrend = "decreasing";
  else overallTrend = "stable";

  return { marketTrend, aiGrowth, overallTrend };
}

// ─── Uniqueness factor from context ───
function computeUniquenessFactor(context: Context): number {
  let factor = 0;

  // Client interaction adds uniqueness
  factor += context.clientInteraction * 0.3;

  // Creativity adds uniqueness
  factor += context.creativityLevel * 0.35;

  // Manager/team roles add uniqueness
  if (context.workType === "manager") factor += 0.2;
  else if (context.workType === "team") factor += 0.1;

  // Experience adds minor uniqueness
  factor += Math.min(context.yearsExperience / 20, 1) * 0.15;

  return clamp(factor, 0, 0.6); // Cap at 60% reduction
}

// ─── Experience factor ───
function computeExperienceFactor(yearsExperience: number): number {
  // More experience = slightly more time before replacement
  return clamp(yearsExperience / 15, 0, 1);
}

// ─── Confidence Score ───
function computeConfidence(
  skillCount: number,
  trendCoverage: number
): number {
  let confidence = 0;

  // More skills = more data = higher confidence
  confidence += Math.min(skillCount / 5, 1) * 50;

  // Trend coverage
  confidence += trendCoverage * 40;

  // Base confidence
  confidence += 10;

  return clamp(Math.round(confidence), 15, 95);
}

// ─── Risk Level ───
function computeRiskLevel(risk: number): "low" | "medium" | "high" | "critical" {
  if (risk < 25) return "low";
  if (risk < 45) return "medium";
  if (risk < 65) return "high";
  return "critical";
}

// ═══════════════════════════════════════
// MAIN SCORING FUNCTION
// ═══════════════════════════════════════
export function computeScores(
  skillNames: string[],
  proficiency: Record<string, number>,
  context: Context
): ScoringResult {
  // 1. Resolve skills
  const skills = resolveSkills(skillNames);

  // 2. Compute averages
  const { avgAutomationWeight, avgHumanDependency, avgComplexity, avgRepeatability } =
    computeAverages(skills, proficiency);

  // 3. Compute trend factors
  const { marketTrend, aiGrowth, overallTrend } = computeTrendFactors(skills);

  // 4. Uniqueness factor
  const uniquenessFactor = computeUniquenessFactor(context);

  // 5. Experience factor
  const experienceFactor = computeExperienceFactor(context.yearsExperience);

  // ─── Risk Probability (%) ───
  let risk =
    avgAutomationWeight * 0.45 +
    marketTrend * 0.25 +
    aiGrowth * 0.30;

  // Uniqueness reduces risk
  risk *= 1 - uniquenessFactor * 0.7;

  // Diversity bonus — more skills = more resilient
  const diversityBonus = skills.length >= 8 ? 0.12
    : skills.length >= 5 ? 0.06
    : 0;
  risk *= 1 - diversityBonus;

  // Convert to percentage
  risk = clamp(Math.round(risk * 110 + 8), 12, 95);

  // ─── Time to Impact (years) ───
  // Tighter window — AI is moving fast
  let time =
    5 -
    avgAutomationWeight * 2.2 -
    avgRepeatability * 1.8 +
    avgHumanDependency * 1.5 +
    avgComplexity * 1.0 +
    experienceFactor * 0.3;

  time = clamp(Math.round(time * 10) / 10, 0.5, 8);

  // ─── Uncertainty ───
  const uncertainty = Math.round(time * 0.4 * 10) / 10;

  // ─── Confidence ───
  const trendCoverage =
    skills.filter((s) => findTrend(s.id)).length / Math.max(skills.length, 1);
  const confidence = computeConfidence(skills.length, trendCoverage);

  // ─── Risk Level ───
  const riskLevel = computeRiskLevel(risk);

  return {
    risk,
    time,
    uncertainty,
    confidence,
    trend: overallTrend,
    riskLevel,
    components: {
      automationWeight: Math.round(avgAutomationWeight * 100) / 100,
      marketTrend: Math.round(marketTrend * 100) / 100,
      aiGrowth: Math.round(aiGrowth * 100) / 100,
      uniquenessFactor: Math.round(uniquenessFactor * 100) / 100,
      humanDependency: Math.round(avgHumanDependency * 100) / 100,
      complexity: Math.round(avgComplexity * 100) / 100,
      repeatability: Math.round(avgRepeatability * 100) / 100,
    },
  };
}
