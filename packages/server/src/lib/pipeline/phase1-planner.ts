// ═══════════════════════════════════════════════════════════════
//  PHASE 1 — SEARCH PLANNING
//  Generates high-quality, structured search intents from user profile
// ═══════════════════════════════════════════════════════════════

import { callTypedLLM, parseJSON } from "./llm.js";
import type { SearchIntent, UserProfile } from "./types.js";

const SYSTEM = `You are an AI research planner specializing in labor market intelligence. Your job is to generate search queries that will find REAL evidence about AI's impact on specific jobs and skills.

RULES:
1. MERGE related skills into single queries. "React, Vue, Angular" → one query about frontend dev.
2. DROP sub-skills that are just features (e.g. "React Hooks", "State Management"). Search for the parent skill instead.
3. DROP extremely vague terms (e.g. "Web", "Code", "Computer").
4. Each query must target EVIDENCE: hiring data, automation stats, AI capability reports, expert analysis.
5. Prioritize queries about: labor market changes, AI tool capabilities, hiring trends, automation reports.
6. Generate 8–15 queries. Never more than 20.

INTENT TYPES:
- "automation_risk": How much of this skill can AI automate?
- "market_demand": Are companies hiring for this skill? Growing or shrinking?
- "ai_capability": What can AI tools actually do in this domain right now?
- "hiring_trend": Job posting data, salary trends, demand shifts
- "industry_outlook": Expert predictions, industry reports

Return a JSON array of objects. Each object has:
- "query": the Google search query string
- "intent": one of the intent types above
- "priority": 0.0–1.0 (higher = more important to execute)
- "skillGroup": which user skill(s) this covers

Return ONLY the JSON array.`;

export async function planSearches(profile: UserProfile): Promise<SearchIntent[]> {
  console.log("[Phase 1] Planning searches for", profile.skills.length, "skills...");

  const skillProfile = profile.skills
    .map(s => `${s}: ${profile.proficiency[s] ?? 25}%`)
    .join(", ");

  const prompt = `User skills (${profile.skills.length} total): ${skillProfile}
Experience: ${profile.context.skillYears} years
Work type: ${profile.context.workType}
Description: "${profile.context.about || "none"}"

Generate structured search queries to research how AI affects this person's career:`;

  const text = await callTypedLLM("utility", SYSTEM, prompt, { maxTokens: 2000, temperature: 0.1 });
  if (!text) return fallbackQueries(profile.skills);

  const parsed = parseJSON<SearchIntent[]>(text);
  if (!parsed || !Array.isArray(parsed) || parsed.length === 0) {
    return fallbackQueries(profile.skills);
  }

  // Validate and clean
  const valid = parsed
    .filter(q => q.query && typeof q.query === "string" && q.query.length > 10)
    .map(q => ({
      query: q.query,
      intent: (["automation_risk", "market_demand", "ai_capability", "hiring_trend", "industry_outlook"].includes(q.intent) ? q.intent : "automation_risk") as SearchIntent["intent"],
      priority: Math.max(0, Math.min(1, q.priority ?? 0.5)),
      skillGroup: q.skillGroup || "general",
    }))
    // Sort by priority descending
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 20);

  console.log(`[Phase 1] ✓ Planned ${valid.length} searches`);
  return valid;
}

function fallbackQueries(skills: string[]): SearchIntent[] {
  return skills.slice(0, 10).map(s => ({
    query: `AI impact on ${s} jobs 2026`,
    intent: "automation_risk" as const,
    priority: 0.5,
    skillGroup: s,
  }));
}
