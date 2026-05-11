// ═══════════════════════════════════════════════════════════════
//  PIPELINE TYPES — Shared across all phases
// ═══════════════════════════════════════════════════════════════

// ── Phase 1: Search Planning ──
export interface SearchIntent {
  query: string;
  intent: "automation_risk" | "market_demand" | "ai_capability" | "hiring_trend" | "industry_outlook";
  priority: number; // 0–1
  skillGroup: string; // which skill(s) this query covers
}

// ── Phase 2: Search Results ──
export interface RawSearchResult {
  query: string;
  intent: string;
  snippets: string;
  links: string[];
}

// ── Phase 3: Extracted Articles ──
export interface ExtractedArticle {
  url: string;
  title: string;
  source: string;       // domain name
  date: string | null;   // publication date if found
  author: string | null;
  text: string;          // cleaned article content
  wordCount: number;
}

// ── Phase 4: Claims ──
export interface ExtractedClaim {
  claim: string;
  source: string;        // domain/publication name
  sourceUrl: string;
  date: string | null;
  confidence: number;    // 0–1
  category: "automation" | "market_demand" | "hiring" | "ai_capability" | "expert_opinion" | "industry_trend" | "statistic";
  relevantSkills: string[];
}

// ── Phase 5: Trust ──
export interface SourceTrust {
  domain: string;
  trustScore: number; // 0–1
  category: "research" | "enterprise" | "tech" | "news" | "community" | "blog" | "unknown";
}

// ── Phase 6: Contradictions ──
export interface Contradiction {
  claimA: string;
  sourceA: string;
  claimB: string;
  sourceB: string;
  topic: string;
  confidenceImpact: number; // how much to reduce confidence 0–1
}

// ── Phase 7: Scoring ──
export interface ScoringFactors {
  automationPressure: number;  // 0–1: how automatable are their core skills
  repeatability: number;        // 0–1: how repetitive/templatable is their work
  marketDemand: number;         // 0–1: current hiring demand (1=high demand, 0=no demand)
  humanDependency: number;      // 0–1: how much human judgment is required
  creativityRequirement: number;// 0–1: how much creative thinking is needed
  operationalComplexity: number;// 0–1: complexity of real-world operational context
  physicalPresence: number;     // 0–1: requires physical presence
  nicheSpecialization: number;  // 0–1: how niche/rare is their expertise
  leadershipRequirement: number;// 0–1: requires leadership/mentoring
}

export interface DeterministicScore {
  risk: number;           // 10–95
  confidence: number;     // 40–95
  timeToDisruption: number; // 0.5–8.0 years
  trend: "increasing" | "stable" | "decreasing";
  riskLevel: "low" | "medium" | "high" | "critical";
  factors: ScoringFactors;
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

// ── Phase 8: Reasoning ──
export interface StructuredReasoning {
  strongestProtectionFactors: string[];
  highestRiskFactors: string[];
  reasoning: string;
  uncertainties: string[];
}

// ── Phase 9: Final Report ──
export interface FinalReport {
  summary: string;
  reasons: string[];
  actions: string[];
  news: string[];
}

// ── Combined Pipeline Output ──
export interface PipelineResult {
  profileRealism: {
    credibilityScore: number;
    breadthPenalty: number;
    specializationDepth: number;
    domainConsistency: number;
    inflationRisk: number;
    domainCount: number;
    effectiveDomainCount: number;
    primaryDomains: string[];
    notes: string[];
  };
  scores: DeterministicScore;
  evidence: ExtractedClaim[];
  contradictions: Contradiction[];
  reasoning: StructuredReasoning;
  report: FinalReport;
  citations: { url: string; title: string; source: string }[];
  evidenceQuality: {
    strength: number; // 0–1
    weaknesses: string[];
  };
  meta: {
    searchesExecuted: number;
    articlesRead: number;
    claimsExtracted: number;
    contradictionsFound: number;
    pipelineDurationMs: number;
  };
}

// ── Progress Events ──
export type ProgressCallback = (event: ProgressEvent) => void;

export type ProgressEvent =
  | { type: "phase"; phase: string; status: "started" | "done"; detail?: string }
  | { type: "search"; query: string; index: number; total: number; status: "started" | "done" | "failed"; chars?: number }
  | { type: "article"; url: string; status: "reading" | "done" | "failed"; chars?: number }
  | { type: "claims"; count: number; status: "extracting" | "done" }
  | { type: "scoring"; status: "computing" | "done"; risk?: number }
  | { type: "error"; message: string };

// ── User Input ──
export interface UserProfile {
  skills: string[];
  proficiency: Record<string, number>; // 0–100
  context: {
    workType: string;
    enrollment: string;
    clientInteraction: number;
    creativityLevel: number;
    skillYears: number;
    about: string;
  };
}
