// ═══════════════════════════════════════════════════════════════
//  PHASE 0 — PROFILE REALISM ENGINE  (v2 — Adjacency-Aware)
//  Evaluates profile credibility BEFORE any research.
//  Uses SKILL ADJACENCY GRAPHS to distinguish coherent
//  multi-disciplinary builders from random skill inflation.
// ═══════════════════════════════════════════════════════════════

import type { UserProfile } from "./types.js";

// ── Domain classification ──
const DOMAIN_KEYWORDS: Record<string, string[]> = {
  frontend: ["html", "css", "react", "vue", "angular", "next", "svelte", "three.js", "webgl", "tailwind", "sass", "bootstrap", "jquery", "ui/ux"],
  backend: ["node", "express", "django", "flask", "spring", "rails", "api design", "rest", "graphql", "fastapi", "nestjs", "laravel"],
  languages: ["javascript", "typescript", "python", "java", "go", "rust", "c++", "c#", "swift", "kotlin", "ruby", "php", "scala", "perl"],
  databases: ["sql", "database", "mongodb", "postgresql", "mysql", "redis", "dynamodb", "firebase", "cassandra"],
  devops: ["docker", "kubernetes", "ci/cd", "cloud", "terraform", "ansible", "jenkins", "devops", "aws", "gcp", "azure"],
  mobile: ["react native", "flutter", "android", "ios"],
  data_ml: ["machine learning", "data analysis", "data engineering", "data science", "statistics", "deep learning", "tensorflow", "pytorch"],
  security: ["cybersecurity", "security", "penetration", "cryptography"],
  design: ["graphic design", "ui/ux design", "motion design", "3d model", "video editing", "figma", "photoshop"],
  hardware: ["fpga", "plc", "arduino", "raspberry pi", "embedded", "electronics", "iot", "vlsi", "verilog", "power system"],
  management: ["project management", "product management", "team leadership", "scrum", "agile", "consulting", "strategy"],
  marketing: ["seo", "social media", "content writing", "copywriting", "marketing"],
  robotics: ["robotics", "control system", "mechatronics", "drone"],
  telecom: ["telecommunication", "networking", "5g"],
  gaming: ["game development", "game design", "unity", "unreal"],
  blockchain: ["blockchain", "web3", "smart contract", "solidity"],
  printing3d: ["3d printing", "cad"],
  graphics: ["three.js", "webgl", "opengl", "vulkan", "shader", "graphics", "rendering"],
  system_design: ["system design", "architecture"],
};

// ── Adjacency graph: domains that naturally overlap ──
// If two domains are adjacent, they should NOT be counted as "separate"
// when assessing coherence.
const DOMAIN_ADJACENCY: Record<string, string[]> = {
  frontend: ["backend", "languages", "design", "graphics", "mobile"],
  backend: ["frontend", "languages", "databases", "devops", "system_design"],
  languages: ["frontend", "backend", "data_ml", "devops"],
  databases: ["backend", "devops", "data_ml"],
  devops: ["backend", "databases", "security", "system_design"],
  mobile: ["frontend", "languages"],
  data_ml: ["languages", "databases"],
  security: ["devops", "backend", "hardware"],
  design: ["frontend", "graphics", "printing3d"],
  hardware: ["robotics", "printing3d", "security"],
  management: ["devops", "system_design"],
  graphics: ["frontend", "design", "gaming"],
  robotics: ["hardware", "data_ml"],
  gaming: ["graphics", "design"],
  printing3d: ["hardware", "design"],
  system_design: ["backend", "devops", "management"],
  telecom: ["hardware", "security"],
  blockchain: ["backend", "security"],
  marketing: [],
};

export interface ProfileRealism {
  credibilityScore: number;       // 0–1
  breadthPenalty: number;          // 0–1
  specializationDepth: number;    // 0–1
  domainConsistency: number;      // 0–1 — NOW based on adjacency graph
  inflationRisk: number;          // 0–1
  effectiveProficiency: Record<string, number>; // adjusted proficiency values
  domainCount: number;            // raw domain count
  effectiveDomainCount: number;   // after adjacency collapse
  primaryDomains: string[];
  notes: string[];
}

function classifySkill(skill: string): string[] {
  const lower = skill.toLowerCase();
  const matches: string[] = [];
  for (const [domain, keywords] of Object.entries(DOMAIN_KEYWORDS)) {
    if (keywords.some(kw => lower.includes(kw))) matches.push(domain);
  }
  return matches.length > 0 ? matches : ["other"];
}

/**
 * Count effective domains by collapsing adjacent ones into clusters.
 * e.g. frontend + backend + languages + databases = ~1.5 effective domains, not 4.
 */
function computeEffectiveDomains(domains: string[]): number {
  if (domains.length <= 1) return domains.length;

  const visited = new Set<string>();
  let clusters = 0;

  for (const domain of domains) {
    if (visited.has(domain)) continue;

    // BFS to find all reachable adjacent domains in the profile
    clusters++;
    const queue = [domain];
    visited.add(domain);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = DOMAIN_ADJACENCY[current] || [];
      for (const n of neighbors) {
        if (!visited.has(n) && domains.includes(n)) {
          visited.add(n);
          queue.push(n);
        }
      }
    }
  }

  return clusters;
}

/**
 * Compute profile realism — entirely deterministic, no LLM call.
 * v2: Uses skill adjacency to avoid punishing coherent multi-disciplinary builders.
 */
export function assessProfileRealism(profile: UserProfile): ProfileRealism {
  const { skills, proficiency, context } = profile;
  const notes: string[] = [];
  const skillCount = skills.length;

  // ── 1. Proficiency statistics ──
  const values = skills.map(s => proficiency[s] ?? 50);
  const mean = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 50;
  const stddev = Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length || 1));
  const maxedOut = values.filter(v => v >= 95).length;
  const maxedRatio = skillCount > 0 ? maxedOut / skillCount : 0;

  // ── 2. Domain analysis (adjacency-aware) ──
  const domainSet = new Set<string>();
  for (const skill of skills) {
    for (const d of classifySkill(skill)) {
      if (d !== "other") domainSet.add(d);
    }
  }
  const domains = Array.from(domainSet);
  const domainCount = domains.length;
  const effectiveDomainCount = computeEffectiveDomains(domains);

  // Sort domains by skill count
  const domainSkillCount: Record<string, number> = {};
  for (const skill of skills) {
    for (const d of classifySkill(skill)) {
      domainSkillCount[d] = (domainSkillCount[d] || 0) + 1;
    }
  }
  const sortedDomains = Object.entries(domainSkillCount)
    .sort((a, b) => b[1] - a[1])
    .map(([d]) => d);
  const primaryDomains = sortedDomains.slice(0, 3);

  // ── 3. Inflation Risk ──
  let inflationRisk = 0;

  // Check proficiency distribution — do they have natural variation?
  if (stddev > 12) {
    // Good — they rate some things lower, shows self-awareness
    inflationRisk -= 0.05;
  }

  // Only flag inflation when MOST skills are maxed with no variation
  if (maxedRatio > 0.85 && stddev < 5) {
    inflationRisk += 0.3;
    notes.push(`${Math.round(maxedRatio * 100)}% of skills rated at maximum with almost no variation — may indicate inflated self-assessment.`);
  } else if (maxedRatio > 0.6 && stddev < 8) {
    inflationRisk += 0.15;
  }

  // Impossible breadth at high proficiency — BUT only if domains are disconnected
  if (skillCount > 30 && mean > 85 && effectiveDomainCount > 4) {
    inflationRisk += 0.2;
    notes.push(`Claiming expert-level proficiency across ${skillCount} skills in ${effectiveDomainCount} disconnected domains is unusual.`);
  }

  inflationRisk = Math.max(0, Math.min(1, inflationRisk));

  // ── 4. Breadth Penalty (now adjacency-aware) ──
  // Use EFFECTIVE domain count, not raw skill count
  let breadthPenalty = 0;
  if (effectiveDomainCount <= 2) breadthPenalty = 0;
  else if (effectiveDomainCount <= 3) breadthPenalty = 0.05;
  else if (effectiveDomainCount <= 4) breadthPenalty = 0.12;
  else if (effectiveDomainCount <= 6) breadthPenalty = 0.22;
  else breadthPenalty = 0.35;

  if (effectiveDomainCount >= 5) {
    notes.push(`Skills span ${domainCount} domains but collapse to ${effectiveDomainCount} effective clusters via adjacency analysis.`);
  }

  // ── 5. Domain Consistency (adjacency-based) ──
  let domainConsistency = 1;
  if (effectiveDomainCount <= 1) domainConsistency = 0.95;
  else if (effectiveDomainCount <= 2) domainConsistency = 0.85;
  else if (effectiveDomainCount <= 3) domainConsistency = 0.70;
  else if (effectiveDomainCount <= 4) domainConsistency = 0.55;
  else domainConsistency = 0.35;

  // ── 6. Specialization Depth ──
  // Multi-disciplinary builders with deep pockets of mastery ARE specialists
  const highProfCount = values.filter(v => v >= 80).length;
  const hasDeepPockets = highProfCount >= 3 && stddev > 10;

  let specializationDepth = 0;
  if (skillCount <= 5 && mean > 70) {
    specializationDepth = 0.95;
  } else if (skillCount <= 10 && effectiveDomainCount <= 2) {
    specializationDepth = 0.80;
  } else if (hasDeepPockets && effectiveDomainCount <= 3) {
    // Multi-disciplinary builder with real mastery in connected domains
    specializationDepth = 0.65;
    notes.push("Profile shows deep expertise pockets within connected domains — consistent with a multi-disciplinary builder.");
  } else if (skillCount <= 20 && effectiveDomainCount <= 3) {
    specializationDepth = 0.55;
  } else if (skillCount <= 30 && effectiveDomainCount <= 4) {
    specializationDepth = 0.40;
  } else {
    specializationDepth = Math.max(0.15, 0.35 - (effectiveDomainCount - 4) * 0.05);
  }

  // Only reduce for inflation if it's genuinely flagged
  if (inflationRisk > 0.2) {
    specializationDepth = Math.max(0.1, specializationDepth * (1 - inflationRisk * 0.3));
  }

  // ── 7. Credibility Score ──
  let credibilityScore = 1;
  credibilityScore -= inflationRisk * 0.3;
  credibilityScore -= breadthPenalty * 0.2;
  credibilityScore -= (1 - domainConsistency) * 0.15;

  // Bonus for realistic proficiency variation
  if (stddev > 15 && skillCount <= 20) {
    credibilityScore += 0.08;
    notes.push("Profile shows natural proficiency variation — appears realistic.");
  }
  // Bonus for coherent adjacent domains
  if (effectiveDomainCount <= 2 && domainCount >= 4) {
    credibilityScore += 0.05;
    notes.push("Multiple domains are tightly connected, indicating a coherent engineering ecosystem.");
  }

  credibilityScore = Math.max(0.2, Math.min(1, credibilityScore));

  // ── 8. Effective Proficiency ──
  // Only discount if inflation is genuinely detected
  const discountFactor = inflationRisk > 0.2 ? 1 - inflationRisk * 0.2 : 1;
  const effectiveProficiency: Record<string, number> = {};
  for (const skill of skills) {
    const raw = proficiency[skill] ?? 50;
    effectiveProficiency[skill] = Math.round(Math.max(15, raw * discountFactor));
  }

  // ── Summary notes ──
  if (notes.length === 0) {
    notes.push("Profile appears balanced and coherent for analysis.");
  }

  console.log(`[Phase 0] ✓ Realism: credibility=${credibilityScore.toFixed(2)}, inflation=${inflationRisk.toFixed(2)}, breadth=${breadthPenalty.toFixed(2)}, domains=${domainCount} (effective: ${effectiveDomainCount}), primary=(${primaryDomains.join(", ")})`);

  return {
    credibilityScore: Math.round(credibilityScore * 100) / 100,
    breadthPenalty: Math.round(breadthPenalty * 100) / 100,
    specializationDepth: Math.round(specializationDepth * 100) / 100,
    domainConsistency: Math.round(domainConsistency * 100) / 100,
    inflationRisk: Math.round(inflationRisk * 100) / 100,
    effectiveProficiency,
    domainCount,
    effectiveDomainCount,
    primaryDomains,
    notes,
  };
}
