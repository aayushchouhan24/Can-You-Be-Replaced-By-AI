import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { connectToBrowser, executeSearches, readSpecificArticles, disconnectBrowser } from "./browser-search.js";
import type { ProgressCallback, ProgressEvent } from "./browser-search.js";
import { config } from "./config.js";

// Re-export for routes
export type { ProgressCallback, ProgressEvent };

// ═══════════════════════════════════════════════════════════════
//  CONFIG
// ═══════════════════════════════════════════════════════════════

const MODEL_ID = config.bedrock.modelId;

const bedrock = new BedrockRuntimeClient({
  region: config.aws.region,
  credentials: {
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey,
  },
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
async function callClaude(system: string, prompt: string, maxTokens = 4096, fallback = false): Promise<string | null> {
  try {
    const modelIdToUse = fallback ? "us.anthropic.claude-3-5-sonnet-20241022-v2:0" : MODEL_ID;
    const command = new ConverseCommand({
      modelId: modelIdToUse,
      system: [{ text: system }],
      messages: [{ role: "user", content: [{ text: prompt }] }],
      inferenceConfig: { maxTokens, temperature: 0.7 },
    });
    const response = await bedrock.send(command);
    return (response.output?.message?.content?.[0] as { text?: string })?.text ?? null;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!fallback && msg.includes("model identifier is invalid")) {
      console.warn("[Bedrock] Invalid model ID configured. Falling back to Sonnet 3.5...");
      return callClaude(system, prompt, maxTokens, true);
    }
    console.error("[Bedrock] Call failed:", msg);
    if (msg.includes("looping")) throw error;
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════
//  AI AGENTS
// ═══════════════════════════════════════════════════════════════

async function planSearchesWithAI(skills: string[], context: any): Promise<string[]> {
  console.log("[Bedrock] 🤖 AI is planning searches...");
const system = `You are an AI research planner. Your goal is to investigate how fast AI is replacing specific skills by the year 2026.

Return a JSON array of Google search queries.

CRITICAL RULES:
1. FILTER OUT GARBAGE: Entirely drop overly specific sub-skills (like "React Hooks", "State Management", "Server Components") since they are just features of React/Next.js and will pollute search results. Also drop extremely vague terms (like "Web", "Code", "Computer"). Do not search for them.
2. GROUP EFFICIENTLY: Group related core skills into ONE query. For example: React, Vue, Angular → "can AI replace frontend web developers 2026". Docker, CI/CD → "can AI replace DevOps 2026".
3. UNIQUE: Skills that are truly distinct (e.g. "Cybersecurity" vs "3D Modeling") MUST get their own search.
4. Each query should be specific and searchable. Aim for 10-15 highly targeted queries, NEVER more than 20.

Only output the JSON array of strings, nothing else.`;
  
  const prompt = `User has ${skills.length} skills: ${skills.join(", ")}\nUser Description: ${context.about || "none"}\n\nReturn JSON array of search queries:`;
  const text = await callClaude(system, prompt, 2000);
  if (text) {
    try {
      const match = text.match(/\[[\s\S]*\]/);
      if (match) return JSON.parse(match[0]);
    } catch {}
  }
  // Fallback if AI fails
  return skills.slice(0, 10).map(s => `can AI replace ${s} professionals 2026`);
}

async function selectLinksWithAI(searchResults: any[], allLinks: string[]): Promise<string[]> {
  console.log("[Bedrock] 🤖 AI is selecting the best articles...");
  const system = `You are an AI research assistant. Given a list of search snippets and available URLs, select the 15 most promising URLs that are likely to contain deep, factual analysis about AI replacing jobs or developers.
Return a JSON array of strings (the exact URLs). Only output the JSON array.`;
  
  const prompt = `Available Snippets & URLs:\n${JSON.stringify(searchResults.slice(0, 20))}\n\nAll extracted URLs:\n${JSON.stringify(allLinks.slice(0, 40))}\n\nReturn JSON array of the best 15 URLs to read:`;
  
  const text = await callClaude(system, prompt, 1000);
  if (text) {
    try {
      const match = text.match(/\[.*\]/s);
      if (match) return JSON.parse(match[0]).slice(0, 15);
    } catch {}
  }
  // Fallback if AI fails
  return allLinks.slice(0, 15);
}

async function refineSearchWithAI(query: string, snippet: string): Promise<string> {
  const system = "You are an AI data refiner. Compress raw scraped data into high-signal intelligence. Drop all navigation menus, ads, and noise. Return only facts.";
  const prompt = `Raw search results for: "${query}"\n\n${snippet}\n\nExtract and summarize all specific facts, statistics, and expert opinions regarding how AI affects these skills. Return a dense, fact-packed summary.`;
  const refined = await callClaude(system, prompt, 800);
  return refined || snippet;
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
  context: any,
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
- EXPLICIT BIAS WARNING: Treat "HTML/CSS" as extremely vulnerable to AI. They offer ZERO protection. Basic React, boilerplate code, copywriting, and simple UI/UX are also highly susceptible. Do NOT treat HTML/CSS as a safe or complex skill that requires human expertise. Be absolutely BRUTAL and realistic. If a user's skills are mostly easily automated, do NOT artificially soften the blow by claiming "AI cannot fully replace human creativity". Tell them they are highly likely to be replaced.
- "news" must contain REAL facts/quotes/findings from the article content. Things like "According to [source], AI can now..." or "A 2026 report shows that...". NEVER write meta-commentary about search results failing or being blocked.
- "actions" must include at least 2 SPECIFIC new skills or technologies to learn. Not vague advice like "keep learning" — name actual tools, frameworks, or domains.
- "summary" should reference specific findings from the articles and give a brutally honest assessment. Do not sugarcoat.`;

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
3. SKILL HIERARCHY OVERRIDE: If the user is highly proficient (Expert/Master/Pro) in ANY extremely complex skill (like Three.js, WebGL, Node.js, System Architecture, Robotics, deep backend logic), this MUST act as an absolute anchor. Their risk should immediately drop to LOW (< 40%), because complex engineering is highly protective.
4. DO NOT average the score. If they have a 30% risk for Three.js and a 95% risk for HTML/CSS, their overall risk is 30% because their highest-value, hardest-to-replace skill protects them in the job market.
5. ONLY assign HIGH risk (> 60%) if their ENTIRE profile consists of easily automated skills (HTML/CSS, basic web dev, UI/UX, copywriting) and they lack ANY complex engineering anchor.
6. DYNAMIC CONFIDENCE: Do NOT default to 85%. If the research articles specifically discuss their exact niche or tech stack, your confidence should be HIGH (80-95). If the research is vague or misses their core complex skills, your confidence must be LOW (40-60).
7. SUMMARY CLARITY: In your summary, explicitly explain WHAT their assigned risk level means (e.g., "A 'Low' risk level means AI will augment your workflow but cannot automate your core architecture tasks," or "A 'High' risk level means your daily tasks are directly in the crosshairs of upcoming AI agents.").

Return JSON:
{
  "risk": <number 10-95>,
  "time": <number 0.5-8.0, based on how fast the research shows AI is advancing in this person's STRONGEST skills — if AI is barely progressing in their anchor areas, time is high; if AI is rapidly catching up, time is low>,
  "riskLevel": "low|medium|high|critical",
  "trend": "increasing|stable|decreasing",
  "confidence": <number 40-95, use dynamic confidence logic>,
  "summary": "4-5 sentences. Explicitly define what their assigned risk level (Low/Medium/High/Critical) means for their specific day-to-day job security based on the research. Mention their strongest skills.",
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
//  MAIN AGENTIC PIPELINE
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
  let browserObj: any = null;

  try {
    console.log("[Pipeline] 🚀 Agentic Pipeline Started for " + skills.length + " skills");

    // Phase 1: AI Planner
    const queries = await planSearchesWithAI(skills, context);
    console.log("[Pipeline] ✓ AI Planned " + queries.length + " searches");
    onProgress?.({ type: "ai_queries", queries });

    // Phase 2: Connect to Browser (now handled per search)
    onProgress?.({ type: "connect", status: "starting" });
    onProgress?.({ type: "connect", status: "connected" });

    // Phase 3: Execute Searches (parallel using multiple browser instances)
    const { searchResults, allLinks } = await executeSearches(queries, onProgress);
    
    // Phase 3.5: Refine Search Data with AI
    console.log("[Pipeline] 🤖 Refining search results with AI...");
    for (let i = 0; i < searchResults.length; i += 3) {
      const batch = searchResults.slice(i, i + 3);
      await Promise.all(batch.map(async (res) => {
        if (res.snippet.length > 300) {
          res.snippet = await refineSearchWithAI(res.query, res.snippet);
        }
      }));
    }
    console.log("[Pipeline] ✓ Search results refined.");

    // Phase 4: AI Link Selector
    const bestUrls = await selectLinksWithAI(searchResults, allLinks);
    console.log("[Pipeline] ✓ AI Selected " + bestUrls.length + " URLs for reading as targets/backups");

    // Phase 5: Read Articles (sequential using individual browser instances)
    const articles = await readSpecificArticles(bestUrls, onProgress);

    // Assemble Research
    const sections: string[] = [];
    if (searchResults.length > 0) {
      sections.push("## SEARCH RESULTS OVERVIEW\n" + searchResults.map(r => `### ${r.query}\n${r.snippet}`).join("\n\n"));
    }
    if (articles.length > 0) {
      sections.push("## FULL ARTICLE CONTENT\n" + articles.map(a => `### Source: ${a.url.substring(0, 80)}\n${a.text}`).join("\n\n---\n\n"));
    }
    const combinedResearch = sections.join("\n\n===\n\n");
    onProgress?.({ type: "research_done", totalSearches: queries.length, totalArticles: articles.length, totalChars: combinedResearch.length, sections: sections.length });

    if (combinedResearch.length < 100) {
      console.warn("[Pipeline] Research returned empty data.");
    }

    // Phase 6: AI Final Analysis
    const result = await analyzeWithResearch(skills, proficiency, context, combinedResearch, onProgress);
    if (!result) {
      onProgress?.({ type: "error", message: "Analysis failed" });
      return null;
    }

    return result;
  } catch (error) {
    console.error("[Pipeline] Fatal Error:", error);
    return null;
  }
}
