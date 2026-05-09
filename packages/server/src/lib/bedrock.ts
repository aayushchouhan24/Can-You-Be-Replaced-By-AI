import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { deepResearch, disconnectBrowser } from "./browser-search.js";
import type { ProgressCallback, QueryDef } from "./browser-search.js";
import { config } from "./config.js";

// Re-export for routes
export type { ProgressCallback, ProgressEvent } from "./browser-search.js";

// ═══════════════════════════════════════════════════════════════
//  CONFIG
// ═══════════════════════════════════════════════════════════════

const MODEL_ID = config.bedrock.modelId;

const bedrock = new BedrockRuntimeClient({
  region: config.aws.region,
  credentials: config.aws.accessKeyId && config.aws.secretAccessKey
    ? {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      }
    : undefined,
});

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
}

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
    const text = (response.output?.message?.content?.[0] as { text?: string })?.text ?? null;
    if (!text) {
      console.error("[Bedrock] No text in response:", JSON.stringify(response.output?.message?.content?.[0], null, 2));
    }
    return text;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[Bedrock] Call failed:", msg);
    console.error("[Bedrock] Full error:", error);
    if (msg.includes("looping")) throw error;
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════
//  SMART QUERY GENERATION — covers EVERY skill
// ═══════════════════════════════════════════════════════════════

function generateSmartQueries(
  skills: string[],
  context: { workType: string; yearsExperience: number }
): QueryDef[] {
  const queries: QueryDef[] = [];

  // ── 1. Group similar skills to avoid redundant searches ──
  const groups: Record<string, string[]> = {};
  const groupMap: Record<string, string> = {
    "HTML/CSS": "frontend-styling", "Responsive Design": "frontend-styling", "CSS Animations": "frontend-styling",
    "React": "react", "React Hooks": "react", "State Management": "react", "Server Components": "react",
    "Vue.js": "frontend-frameworks", "Angular": "frontend-frameworks",
    "Next.js": "fullstack-meta", "TypeScript": "fullstack-meta",
    "Node.js": "backend-js", "Express.js": "backend-js", "NestJS": "backend-js",
    "Python": "python", "FastAPI": "python",
    "Java": "java-rust", "Rust": "java-rust",
    "SQL / Databases": "data", "Data Analysis": "data",
    "Machine Learning": "ai-ml", "NLP": "ai-ml", "Deep Learning": "ai-ml", "Computer Vision": "ai-ml",
    "UI/UX Design": "design", "User Research": "design", "Prototyping": "design",
    "Graphic Design": "creative", "Motion Design": "creative", "Video Editing": "creative",
    "3D Modeling": "3d",
    "DevOps / CI/CD": "devops", "Docker": "devops", "Cloud (AWS/GCP/Azure)": "devops",
    "Cybersecurity": "security",
    "Project Management": "management", "Product Management": "management",
    "Content Writing": "content", "SEO": "content",
    "React Native": "mobile", "Flutter": "mobile", "Android / Kotlin": "mobile",
    "Testing / QA": "testing", "Test Automation": "testing",
    "System Design / Architecture": "architecture",
    "Game Development": "game-dev",
    "Embedded Systems / IoT": "hardware", "Robotics": "hardware", "Electronics": "hardware",
    "IoT Development": "hardware", "Arduino": "hardware", "Raspberry Pi": "hardware",
    "3D Printing / CAD": "cad",
    "Three.js / WebGL": "3d-web",
  };

  for (const skill of skills) {
    const group = groupMap[skill] || skill.toLowerCase().replace(/[^a-z]/g, "-");
    if (!groups[group]) groups[group] = [];
    groups[group].push(skill);
  }

  // ── 2. Generate one search per group ──
  for (const [groupKey, groupSkills] of Object.entries(groups)) {
    if (groupSkills.length === 1) {
      queries.push({
        label: `AI vs ${groupSkills[0]}`,
        query: `can AI replace ${groupSkills[0]} developers 2026`,
      });
    } else {
      // Group search: "can AI replace React hooks state management developers 2026"
      const skillNames = groupSkills.slice(0, 3).join(" ");
      queries.push({
        label: `AI vs ${groupSkills.join(", ")}`,
        query: `can AI replace ${skillNames} developers 2026`,
      });
    }
  }

  // ── 3. Add job market + general context searches ──
  queries.push({
    label: "Job market overview",
    query: `${context.workType} developer job market 2026 hiring trends`,
  });
  queries.push({
    label: "AI coding tools capability",
    query: "what can AI coding tools actually build 2026 limitations",
  });
  queries.push({
    label: "AI replacement news",
    query: "companies laying off developers replacing with AI 2026",
  });

  console.log(`[Bedrock] ✓ Generated ${queries.length} searches covering ${skills.length} skills`);
  return queries;
}

// ═══════════════════════════════════════════════════════════════
//  Clean research text — deduplicate, compress
// ═══════════════════════════════════════════════════════════════

function cleanResearch(raw: string, maxChars = 12000): string {
  const lines = raw.split("\n");
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.length < 10) continue;
    const key = trimmed.toLowerCase().substring(0, 50);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(trimmed);
  }
  return unique.join("\n").substring(0, maxChars);
}

// ═══════════════════════════════════════════════════════════════
//  ANALYSIS — Claude thinks like a real career advisor
// ═══════════════════════════════════════════════════════════════

async function analyzeWithResearch(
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
  research: string,
  onProgress?: ProgressCallback
): Promise<ClaudeAnalysisResult | null> {
  onProgress?.({ type: "ai_start" });
  console.log("[Bedrock] 🧠 Analyzing (" + research.length + " chars of research)...");

  const skillProfile = skills
    .map((s) => `${s}: ${proficiency[s] ?? 25}%`)
    .join(", ");

  const cleaned = cleanResearch(research, 20000);

  const system = `You are an AI career analyst. The year is 2026.

You are about to receive REAL research data scraped from the internet — including full article content from real websites. This data shows the CURRENT state of AI capabilities, job markets, and industry trends.

YOUR JOB:
Read the research data carefully. Base your assessment on what the articles actually say — NOT on assumptions.

HOW TO THINK:
1. Read the articles. What can AI ACTUALLY do right now for each of this person's skills? The article content will tell you.
2. A person's STRONGEST skills define their value. If they have skills where AI is still weak (based on what the articles say), those skills PROTECT them. Weaker skills they're still learning are just extras — don't penalize for those.
3. More skills across different domains = harder to replace by any single AI system.
4. Use the article content as your primary evidence source.

CRITICAL RULES FOR OUTPUT:
- "news" must contain REAL facts/quotes/findings from the article content. Things like "According to [source], AI can now..." or "A 2026 report shows that...". NEVER write meta-commentary about search results failing or being blocked. If you can't find specific facts, write about real AI developments you know about.
- "actions" must include at least 2 SPECIFIC new skills or technologies to learn. Not vague advice like "keep learning" — name actual tools, frameworks, or domains.
- "summary" should reference specific findings from the articles.`;

  const prompt = `RESEARCH DATA (articles scraped from the internet):
${cleaned}

PERSON TO EVALUATE:
Total skills: ${skills.length}
Skills with self-rated proficiency: ${skillProfile}
Experience: ${context.skillYears} years focused on main skills
Work style: ${context.workType}
Learning Status: ${context.enrollment}
Client interaction: ${Math.round(context.clientInteraction * 100)}%
Creativity in work: ${Math.round(context.creativityLevel * 100)}%
User's Description: "${context.about || "No description provided."}"

Based on the article content above AND the user's personal description, assess this person:
1. Look at their "User's Description" FIRST — this is how they define their value. Check if the research supports their claim of being "irreplaceable" in that specific niche.
2. For each of their skills — what does the research say about AI's current ability in that area?
3. Which of their skills are still hard for AI? If they have even ONE skill where they are highly proficient AND the research says AI struggles, their risk is LOW, even if they have many other "garbage" skills.
4. Do not let "extra" or weak skills drag down the score if they have a clear high-proficiency anchor.
5. What's their real, evidence-based risk?

Return JSON:
{
  "risk": <number 10-95>,
  "time": <number 0.5-8.0, based on how fast the research shows AI is advancing in this person's STRONGEST skills — if AI is barely progressing in their anchor areas, time is high; if AI is rapidly catching up, time is low>,
  "riskLevel": "low|medium|high|critical",
  "trend": "increasing|stable|decreasing",
  "confidence": <number 40-92>,
  "summary": "4-5 sentences referencing specific findings from the articles. Mention their strongest skills.",
  "reasons": ["6 evidence-based observations about their specific skills and what the research shows"],
  "actions": ["6 concrete steps — include at least 2 specific new skills/tools/frameworks they should learn to become more irreplaceable"],
  "news": ["4 REAL facts or findings from the article content — quote or paraphrase actual information. NEVER write about search failures or access issues."]
}

JSON only:`;

  let text: string | null = null;

  try {
    text = await callClaude(system, prompt, 3000);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("looping")) {
      console.warn("[Bedrock] ⚠️ Retrying with shorter context...");
      try {
        text = await callClaude(system,
          "Research: " + cleaned.substring(0, 2000) + "\n\nPerson: " + skillProfile + "\nExp: " + context.skillYears + "y, " + context.workType +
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
        "No research data available. Use your knowledge.\n\nPerson: " + skillProfile + "\nExp: " + context.skillYears + "y, " + context.workType +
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

    console.log("[Bedrock] Parsing JSON, length:", jsonStr.length, "first 200 chars:", jsonStr.substring(0, 200));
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
    enrollment: string;
    clientInteraction: number;
    creativityLevel: number;
    skillYears: number;
    about: string;
  },
  onProgress?: ProgressCallback
): Promise<ClaudeAnalysisResult | null> {
  try {
    console.log("[Pipeline] 🚀 Skills (" + skills.length + "): " + skills.join(", "));

    // Phase 0: Generate queries covering EVERY skill (no Claude call needed)
    const queries = generateSmartQueries(skills, { workType: context.workType, yearsExperience: context.skillYears });
    console.log("[Pipeline] ✓ " + queries.length + " queries covering all " + skills.length + " skills");
    onProgress?.({ type: "ai_queries", queries: queries.map(q => q.query) });

    // Phase 1: Parallel research (with timeout for Lambda/serverless)
    let research: string;
    try {
      const RESEARCH_TIMEOUT = 120_000; // 2 minutes max for research
      const researchPromise = deepResearch(queries, onProgress);
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("RESEARCH_TIMEOUT")), RESEARCH_TIMEOUT)
      );
      research = await Promise.race([researchPromise, timeoutPromise]);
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
