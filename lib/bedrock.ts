import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import type { ScoringResult } from "@/types";
import { deepResearch, disconnectBrowser } from "@/lib/browser-search";
import type { ProgressCallback, QueryDef } from "@/lib/browser-search";

// ═══════════════════════════════════════════════════════════════
//  CONFIG
// ═══════════════════════════════════════════════════════════════

const MODEL_ID =
  process.env.BEDROCK_MODEL_ID || "global.anthropic.claude-sonnet-4-6";

const bedrock = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || "ap-south-2",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
});

export interface ClaudeAnalysisResult {
  scores: ScoringResult;
  explanation: {
    summary: string;
    reasons: string[];
    actions: string[];
    news: string[];
  };
}

// Re-export for route.ts
export type { ProgressCallback, ProgressEvent } from "@/lib/browser-search";

// ─── Call Claude ───
async function callClaude(system: string, prompt: string, maxTokens = 4096): Promise<string | null> {
  try {
    const command = new ConverseCommand({
      modelId: MODEL_ID,
      system: [{ text: system }],
      messages: [{ role: "user", content: [{ text: prompt }] }],
      inferenceConfig: { maxTokens, temperature: 0.7 },
    });
    const response = await bedrock.send(command);
    return (response.output?.message?.content?.[0] as { text?: string })?.text ?? null;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[Bedrock] Call failed:", msg);
    if (msg.includes("looping")) throw error;
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════
//  PHASE 0: AI decides WHAT to research — like a real analyst
// ═══════════════════════════════════════════════════════════════

async function generateResearchPlan(
  skills: string[],
  proficiency: Record<string, number>,
  context: { workType: string; yearsExperience: number },
  onProgress?: ProgressCallback
): Promise<QueryDef[]> {
  console.log("[Bedrock] 🧠 AI is thinking about what to research...");

  const skillProfile = skills.map(s => {
    const p = proficiency[s] ?? 25;
    return `${s} (self-rated ${p}%)`;
  }).join(", ");

  const text = await callClaude(
    `You help research AI replacement risk for job skills. Generate web search queries a real person would type — natural, short, not jargon-heavy. Year is 2026.`,

    `Person: ${context.workType} developer, ${context.yearsExperience} years experience.
Skills: ${skillProfile}

Generate 8 natural search queries to research their AI replacement risk. Think:
- Can AI do their specific skills today?
- Job market for their role right now?
- What are companies actually doing with AI here?

Rules:
- Short and natural: "can AI replace React developers 2026" not "Cursor AI Claude React generation quality benchmark"
- Use year 2026, not 2024 or 2025
- Mix: some per-skill, some job market, some news

Return JSON only: [{"label":"brief reason","query":"natural search query"},...]`,
    800
  );

  if (!text) {
    console.warn("[Bedrock] Research planning failed, using direct queries");
    return directQueries(skills);
  }

  try {
    let jsonStr = text.trim();
    const s = text.indexOf("[");
    const e = text.lastIndexOf("]");
    if (s !== -1 && e !== -1) jsonStr = text.substring(s, e + 1);

    const parsed = JSON.parse(jsonStr) as QueryDef[];
    if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("Empty");

    const queries = parsed.filter(q => q.label && q.query).slice(0, 10);
    console.log("[Bedrock] ✓ Research plan: " + queries.length + " queries");
    onProgress?.({ type: "ai_queries", queries: queries.map(q => q.query) });
    return queries;
  } catch {
    console.warn("[Bedrock] Parse failed, using direct queries");
    return directQueries(skills);
  }
}

function directQueries(skills: string[]): QueryDef[] {
  const queries: QueryDef[] = [];
  for (const skill of skills.slice(0, 5)) {
    queries.push({
      label: "AI vs " + skill,
      query: "can AI replace " + skill + " developer 2025 real examples"
    });
  }
  queries.push({
    label: "Job market",
    query: skills.slice(0, 3).join(" ") + " developer jobs layoffs hiring 2025"
  });
  queries.push({
    label: "AI coding tools",
    query: "Cursor Devin Copilot what can they actually build 2025"
  });
  return queries;
}

// ═══════════════════════════════════════════════════════════════
//  Clean research text
// ═══════════════════════════════════════════════════════════════

function cleanResearch(raw: string, maxChars = 6000): string {
  const lines = raw.split("\n");
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.length < 8) continue;
    const key = trimmed.toLowerCase().substring(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(trimmed);
  }
  return unique.join("\n").substring(0, maxChars);
}

// ═══════════════════════════════════════════════════════════════
//  PHASE 2: Claude THINKS like a real analyst
// ═══════════════════════════════════════════════════════════════

async function analyzeWithResearch(
  skills: string[],
  proficiency: Record<string, number>,
  context: { workType: string; clientInteraction: number; creativityLevel: number; yearsExperience: number },
  research: string,
  onProgress?: ProgressCallback
): Promise<ClaudeAnalysisResult | null> {
  onProgress?.({ type: "ai_start" });
  console.log("[Bedrock] 🧠 Analyzing (" + research.length + " chars of research)...");

  const skillProfile = skills
    .map((s) => {
      const p = proficiency[s] ?? 25;
      return `${s}: ${p}% self-rated proficiency`;
    })
    .join("\n  ");

  const cleaned = cleanResearch(research, 6000);

  const system = `You are an expert technology career analyst. You think deeply and honestly about whether AI can replace specific people based on their actual skills, proficiency levels, and the current reality of AI tools.

You just received live research data from Google. Read it carefully — this is real, current information. Use it to form your opinion.

Your job is to think through this like a real person would:
- Look at each skill this person has. How good are THEY at it? How good is AI at it?
- A beginner who can barely use React is in a very different position than someone who architects complex React systems.
- Someone with 8 diverse skills is much harder to replace than someone with 2.
- Some skills (hardware, embedded, niche domains) AI barely touches. Others (basic CRUD, data entry, simple frontends) AI is already doing well.
- Be honest. If they're at risk, say so. If they're safe, say so. Don't sugarcoat and don't fearmonger.

Think step by step about this specific person, then give your assessment as JSON.`;

  const prompt = `Here's what I found when researching this person's skills:

${cleaned}

THE PERSON:
  Skills:
  ${skillProfile}
  Experience: ${context.yearsExperience} years
  Work style: ${context.workType}
  Client interaction: ${Math.round(context.clientInteraction * 100)}%
  Creativity in their work: ${Math.round(context.creativityLevel * 100)}%

Based on the research data and your own knowledge, think through:
1. For each of their skills — what's the gap between their proficiency and what AI can do?
2. Which of their skills are most/least at risk?
3. What's their overall picture — considering all skills together, their experience, how they work?
4. What should they actually DO about this?

Give me your honest assessment as JSON:
{
  "risk": <number 10-95, your honest assessment of replacement probability>,
  "time": <number 0.5-8.0, years until AI could realistically do what they do>,
  "riskLevel": "low|medium|high|critical",
  "trend": "increasing|stable|decreasing",
  "confidence": <number 40-92, how confident you are in this assessment>,
  "summary": "Your honest, personal assessment of this person's situation. Talk directly to them. Reference their specific skills and what you found in the research. 4-5 sentences.",
  "reasons": ["6 specific observations about their risk — reference specific skills and AI capabilities you found"],
  "actions": ["6 concrete things they should actually do — specific to THEIR situation, not generic advice"],
  "news": ["4 relevant findings from the research that directly affect them"]
}

Return ONLY the JSON, nothing else.`;

  let text: string | null = null;

  try {
    text = await callClaude(system, prompt, 3000);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("looping")) {
      console.warn("[Bedrock] ⚠️ Retrying with shorter context...");
      try {
        text = await callClaude(system,
          "Research: " + cleaned.substring(0, 1500) + "\n\nPerson: " + skillProfile + "\nExp: " + context.yearsExperience + "y, " + context.workType +
          "\n\nGive your honest assessment as JSON: {\"risk\":<10-95>,\"time\":<0.5-8>,\"riskLevel\":\"...\",\"trend\":\"...\",\"confidence\":<40-92>,\"summary\":\"...\",\"reasons\":[...],\"actions\":[...],\"news\":[...]}",
          2000
        );
      } catch { /* swallow */ }
    }
  }

  if (!text) {
    console.warn("[Bedrock] 🔄 Analyzing without research data...");
    try {
      text = await callClaude(system,
        "I couldn't get research data, but use your training knowledge.\n\nPerson: " + skillProfile + "\nExp: " + context.yearsExperience + "y, " + context.workType +
        "\n\nGive your honest assessment as JSON: {\"risk\":<10-95>,\"time\":<0.5-8>,\"riskLevel\":\"...\",\"trend\":\"...\",\"confidence\":<40-92>,\"summary\":\"...\",\"reasons\":[...],\"actions\":[...],\"news\":[...]}",
        2000
      );
    } catch { /* swallow */ }
    if (!text) return null;
  }

  // Parse JSON
  try {
    let jsonStr = text.trim();
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) {
      jsonStr = fenceMatch[1].trim();
    } else {
      const s = text.indexOf("{");
      const e = text.lastIndexOf("}");
      if (s !== -1 && e !== -1) jsonStr = text.substring(s, e + 1);
    }

    const parsed = JSON.parse(jsonStr);

    const risk = Math.max(10, Math.min(95, Math.round(parsed.risk ?? 50)));
    const time = Math.max(0.5, Math.min(8, Math.round((parsed.time ?? 4) * 10) / 10));
    const confidence = Math.max(40, Math.min(92, Math.round(parsed.confidence ?? 70)));

    const validLevels = ["low", "medium", "high", "critical"];
    const riskLevel = validLevels.includes(parsed.riskLevel)
      ? (parsed.riskLevel as "low" | "medium" | "high" | "critical")
      : risk >= 65 ? "critical" : risk >= 45 ? "high" : risk >= 25 ? "medium" : "low";

    const validTrends = ["increasing", "stable", "decreasing"];
    const trend = validTrends.includes(parsed.trend)
      ? (parsed.trend as "increasing" | "stable" | "decreasing")
      : "stable";

    const result: ClaudeAnalysisResult = {
      scores: {
        risk, time,
        uncertainty: Math.round(time * 0.3 * 10) / 10,
        confidence, trend, riskLevel,
        components: {
          automationWeight: Math.round((risk / 100) * 100) / 100,
          marketTrend: trend === "increasing" ? 0.7 : trend === "stable" ? 0.5 : 0.3,
          aiGrowth: risk > 65 ? 0.75 : risk > 45 ? 0.55 : 0.3,
          uniquenessFactor: Math.round(((100 - risk) / 150) * 100) / 100,
          humanDependency: Math.round((1 - risk / 120) * 100) / 100,
          complexity: Math.round((time / 8) * 100) / 100,
          repeatability: Math.round((risk / 110) * 100) / 100,
        },
      },
      explanation: {
        summary: typeof parsed.summary === "string" ? parsed.summary : "Analysis completed.",
        reasons: Array.isArray(parsed.reasons) ? parsed.reasons.slice(0, 6) : [],
        actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 7) : [],
        news: Array.isArray(parsed.news) ? parsed.news.slice(0, 5) : [],
      },
    };

    onProgress?.({ type: "ai_done", risk: result.scores.risk });
    console.log("[Bedrock] ✓ risk: " + result.scores.risk + "%, time: " + result.scores.time + "y, level: " + result.scores.riskLevel);
    return result;
  } catch (parseError) {
    console.error("[Bedrock] JSON parse failed:", parseError);
    console.error("[Bedrock] Raw:", text.substring(0, 500));
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════
//  MAIN PIPELINE
// ═══════════════════════════════════════════════════════════════

export async function getClaudeAnalysis(
  skills: string[],
  proficiency: Record<string, number>,
  context: {
    workType: string;
    clientInteraction: number;
    creativityLevel: number;
    yearsExperience: number;
  },
  onProgress?: ProgressCallback
): Promise<ClaudeAnalysisResult | null> {
  try {
    console.log("[Pipeline] 🚀 Skills (" + skills.length + "): " + skills.join(", "));

    // Phase 0: AI decides what to research
    const queries = await generateResearchPlan(skills, proficiency, context, onProgress);
    console.log("[Pipeline] ✓ Research plan ready — " + queries.length + " queries");

    // Phase 1: Research
    let research: string;
    try {
      research = await deepResearch(queries, onProgress);
    } catch (browserError: unknown) {
      const msg = browserError instanceof Error ? browserError.message : "Unknown";
      console.error("[Pipeline] Research failed: " + msg);
      onProgress?.({ type: "error", message: "Research unavailable — using AI knowledge" });
      research = "Could not fetch live data. Analyze based on your training knowledge for: " + skills.join(", ");
    }

    // Phase 2: Think and analyze
    const result = await analyzeWithResearch(skills, proficiency, context, research, onProgress);
    if (!result) {
      onProgress?.({ type: "error", message: "Analysis failed" });
      return null;
    }

    return result;
  } catch (error) {
    await disconnectBrowser();
    console.error("[Pipeline] Fatal:", error);
    return null;
  }
}
