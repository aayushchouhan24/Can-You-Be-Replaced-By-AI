// ═══════════════════════════════════════════════════════════════
//  BEDROCK — Thin compatibility wrapper
//  Maps the new pipeline output to the existing frontend contract
// ═══════════════════════════════════════════════════════════════

import { runPipeline } from "./pipeline/index.js";
import type { ProgressCallback, ProgressEvent } from "./pipeline/types.js";

// Re-export for routes
export type { ProgressCallback, ProgressEvent };

export interface ScoringResult {
  risk: number;
  time: number;
  uncertainty: number;
  confidence: number;
  trend: "increasing" | "stable" | "decreasing";
  riskLevel: "low" | "medium" | "high" | "critical";
  components: {
    automationWeight: number;
    marketTrend: number;
    aiGrowth: number;
    uniquenessFactor: number;
    humanDependency: number;
    complexity: number;
    repeatability: number;
  };
}

export interface ClaudeAnalysisResult {
  scores: ScoringResult;
  explanation: {
    summary: string;
    reasons: string[];
    actions: string[];
    news: string[];
  };
  profileRealism?: {
    credibilityScore: number;
    breadthPenalty: number;
    specializationDepth: number;
    domainConsistency: number;
    inflationRisk: number;
    domainCount: number;
    primaryDomains: string[];
    notes: string[];
  };
  evidenceQuality?: {
    strength: number;
    weaknesses: string[];
  };
  contradictions?: {
    claimA: string;
    sourceA: string;
    claimB: string;
    sourceB: string;
    topic: string;
  }[];
}

/**
 * Main entry point — called by worker.ts
 * Runs the full pipeline and maps output to the existing data contract.
 */
export async function getClaudeAnalysis(
  skills: string[],
  proficiency: Record<string, number>,
  context: {
    workType: string;
    enrollment: string;
    clientInteraction: number;
    creativityLevel: number;
    skillYears: number;
    about: string;
  },
  onProgress?: ProgressCallback
): Promise<ClaudeAnalysisResult | null> {
  const profile = { skills, proficiency, context };
  const result = await runPipeline(profile, onProgress);

  if (!result) return null;

  return {
    scores: {
      risk: result.scores.risk,
      time: result.scores.timeToDisruption,
      uncertainty: Math.round(result.scores.timeToDisruption * 0.3 * 10) / 10,
      confidence: result.scores.confidence,
      trend: result.scores.trend,
      riskLevel: result.scores.riskLevel,
      components: result.scores.components,
    },
    explanation: {
      summary: result.report.summary,
      reasons: result.report.reasons,
      actions: result.report.actions,
      news: result.report.news,
    },
    profileRealism: result.profileRealism,
    evidenceQuality: result.evidenceQuality,
    contradictions: result.contradictions.map(c => ({
      claimA: c.claimA,
      sourceA: c.sourceA,
      claimB: c.claimB,
      sourceB: c.sourceB,
      topic: c.topic,
    })),
  };
}
