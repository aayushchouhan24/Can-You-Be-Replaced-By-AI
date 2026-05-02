import type { TrendSignal } from "@/types";

export const trendSignals: TrendSignal[] = [
  // HIGH AUTOMATION PROGRESS
  { skill: "content-writing", demandChange: -0.3, automationProgress: 0.8 },
  { skill: "copywriting", demandChange: -0.25, automationProgress: 0.75 },
  { skill: "customer-support", demandChange: -0.4, automationProgress: 0.8 },
  { skill: "manual-testing", demandChange: -0.5, automationProgress: 0.85 },
  { skill: "data-analysis", demandChange: -0.2, automationProgress: 0.7 },
  { skill: "html-css", demandChange: -0.3, automationProgress: 0.75 },
  { skill: "seo", demandChange: -0.2, automationProgress: 0.7 },
  { skill: "sql", demandChange: -0.15, automationProgress: 0.65 },
  { skill: "social-media", demandChange: -0.15, automationProgress: 0.65 },
  { skill: "graphic-design", demandChange: -0.2, automationProgress: 0.65 },
  { skill: "technical-writing", demandChange: -0.2, automationProgress: 0.65 },
  { skill: "testing-qa", demandChange: -0.3, automationProgress: 0.7 },

  // MEDIUM AUTOMATION PROGRESS
  { skill: "react", demandChange: 0.05, automationProgress: 0.5 },
  { skill: "vue", demandChange: 0.0, automationProgress: 0.5 },
  { skill: "angular", demandChange: -0.1, automationProgress: 0.5 },
  { skill: "nextjs", demandChange: 0.15, automationProgress: 0.45 },
  { skill: "typescript", demandChange: 0.1, automationProgress: 0.45 },
  { skill: "nodejs", demandChange: 0.05, automationProgress: 0.5 },
  { skill: "python", demandChange: 0.1, automationProgress: 0.5 },
  { skill: "express", demandChange: -0.05, automationProgress: 0.55 },
  { skill: "django", demandChange: -0.05, automationProgress: 0.5 },
  { skill: "devops", demandChange: 0.1, automationProgress: 0.55 },
  { skill: "docker", demandChange: 0.05, automationProgress: 0.5 },
  { skill: "video-editing", demandChange: 0.0, automationProgress: 0.5 },
  { skill: "react-native", demandChange: 0.0, automationProgress: 0.45 },
  { skill: "flutter", demandChange: 0.05, automationProgress: 0.45 },
  { skill: "ui-ux", demandChange: 0.1, automationProgress: 0.45 },
  { skill: "scrum-agile", demandChange: -0.05, automationProgress: 0.4 },
  { skill: "api-design", demandChange: 0.05, automationProgress: 0.5 },
  { skill: "data-engineering", demandChange: 0.15, automationProgress: 0.5 },
  { skill: "automation-testing", demandChange: 0.1, automationProgress: 0.5 },

  // LOW AUTOMATION PROGRESS (safe-ish)
  { skill: "threejs", demandChange: 0.2, automationProgress: 0.2 },
  { skill: "java", demandChange: -0.05, automationProgress: 0.4 },
  { skill: "golang", demandChange: 0.2, automationProgress: 0.3 },
  { skill: "rust", demandChange: 0.3, automationProgress: 0.2 },
  { skill: "machine-learning", demandChange: 0.4, automationProgress: 0.3 },
  { skill: "deep-learning", demandChange: 0.35, automationProgress: 0.25 },
  { skill: "nlp", demandChange: 0.3, automationProgress: 0.35 },
  { skill: "computer-vision", demandChange: 0.25, automationProgress: 0.3 },
  { skill: "cloud", demandChange: 0.2, automationProgress: 0.4 },
  { skill: "kubernetes", demandChange: 0.2, automationProgress: 0.35 },
  { skill: "cybersecurity", demandChange: 0.3, automationProgress: 0.25 },
  { skill: "system-design", demandChange: 0.2, automationProgress: 0.15 },
  { skill: "blockchain", demandChange: 0.1, automationProgress: 0.2 },
  { skill: "game-dev", demandChange: 0.1, automationProgress: 0.25 },
  { skill: "embedded-systems", demandChange: 0.15, automationProgress: 0.15 },
  { skill: "product-management", demandChange: 0.15, automationProgress: 0.25 },
  { skill: "project-management", demandChange: 0.05, automationProgress: 0.35 },
  { skill: "team-leadership", demandChange: 0.1, automationProgress: 0.1 },
  { skill: "sales", demandChange: 0.05, automationProgress: 0.3 },
  { skill: "consulting", demandChange: 0.1, automationProgress: 0.2 },
  { skill: "motion-design", demandChange: 0.1, automationProgress: 0.35 },
  { skill: "3d-modeling", demandChange: 0.15, automationProgress: 0.3 },
  { skill: "ios-swift", demandChange: 0.05, automationProgress: 0.35 },
  { skill: "android-kotlin", demandChange: 0.05, automationProgress: 0.4 },
  { skill: "user-research", demandChange: 0.2, automationProgress: 0.2 },
  { skill: "design-systems", demandChange: 0.15, automationProgress: 0.35 },
  { skill: "prototyping", demandChange: 0.05, automationProgress: 0.45 },
];

// Helper: find trend for a skill
export function findTrend(skillId: string): TrendSignal | undefined {
  return trendSignals.find((t) => t.skill === skillId);
}
