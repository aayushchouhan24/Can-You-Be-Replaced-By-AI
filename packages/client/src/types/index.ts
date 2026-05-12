// ─── Skill Type ───
export type Skill = {
  id: string;
  name: string;
  category: string;
  children?: Skill[];
  automationWeight: number;   // 0–1: how automatable
  humanDependency: number;    // 0–1: how much human judgment needed
  complexity: number;         // 0–1: cognitive complexity
  repeatability: number;      // 0–1: how repetitive
};

// ─── Trend Signal ───
export type TrendSignal = {
  skill: string;
  demandChange: number;         // -1 to 1 (negative = declining)
  automationProgress: number;   // 0–1: how far AI has progressed
};

// ─── Context ───
export type WorkType = "not-working" | "solo" | "team" | "manager";
export type Enrollment = "none" | "student" | "bootcamp" | "self-learning";

export type Context = {
  workType: WorkType;
  enrollment: Enrollment;
  clientInteraction: number;   // 0–5 (0 = none)
  creativityLevel: number;     // 1–5
  skillYears: number;          // how long practicing main skills
  about: string;               // optional user description
};

// ─── Analysis Input ───
export type AnalysisInput = {
  skills: string[];
  proficiency: Record<string, number>;
  context: Context;
};

// ─── Gemini Response ───
export type GeminiResponse = {
  summary: string;
  reasons: string[];
  actions: string[];
  news: string[];
};

// ─── Scoring Output ───
export type ScoringResult = {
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
};

// ─── Full Analysis Result ───
export type AnalysisResult = ScoringResult & GeminiResponse & {
  id?: string;
  shareId?: string;
  analyzedAt: string;
  createdAt?: string | Date;
  skills: string[];
  proficiency: Record<string, number>;
  context: Context;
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
};

// ─── Selected Skill with Proficiency ───
export type SelectedSkill = {
  id: string;
  name: string;
  proficiency: number;
};

// ─── Client Intelligence ───
export type ClientIntel = {
  session: {
    timestamp: number;
    timezone: string;
    languages: string[];
    referrer: string;
    currentUrl: string;
    userAgent: string;
  };

  network: {
    ip?: string;
    city?: string;
    region?: string;
    country?: string;
    isp?: string;
    org?: string;
    timezone?: string;

    vpn?: boolean;
    proxy?: boolean;
    hosting?: boolean;

    online: boolean;

    connectionType?: string;
    effectiveType?: string;

    downlink?: number;
    rtt?: number;
    saveData?: boolean;

    estimatedLatencyMs?: number;
  };

  environment: {
    platform: string;
    hardwareConcurrency?: number;
    deviceMemory?: number;

    cookieEnabled: boolean;
    doNotTrack: string | null;

    maxTouchPoints: number;

    pdfViewerEnabled?: boolean;
  };

  browser: {
    vendor: string;
    language: string;
  };
};
