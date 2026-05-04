import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import type { ScoringResult } from "@/types";

// Claude Sonnet 4.6 — global inference profile
const MODEL_ID =
  process.env.BEDROCK_MODEL_ID ||
  "global.anthropic.claude-sonnet-4-6";

const bedrock = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || "us-east-1",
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
  };
}

// ─── Helper: Call Claude ───
async function callClaude(system: string, prompt: string, maxTokens = 3000): Promise<string | null> {
  try {
    const command = new ConverseCommand({
      modelId: MODEL_ID,
      system: [{ text: system }],
      messages: [{ role: "user", content: [{ text: prompt }] }],
      inferenceConfig: { maxTokens, temperature: 0.5 },
    });

    const response = await bedrock.send(command);
    return (response.output?.message?.content?.[0] as { text?: string })?.text ?? null;
  } catch (error) {
    console.error("[Bedrock] Call failed:", error);
    return null;
  }
}

// ════════════════════════════════════════════════════════════
// STEP 1: DEEP RESEARCH — Claude investigates each skill
// ════════════════════════════════════════════════════════════
async function researchSkills(skills: string[]): Promise<string | null> {
  console.log("[Bedrock] Step 1 — Researching skills...");

  const system = `You are an AI industry research analyst. Your job is to provide FACTUAL, SPECIFIC, CURRENT information about how AI is impacting professional skills. 

You must cite REAL tools, REAL companies, REAL capabilities. Do NOT make up facts. If you're unsure about something, say so. Your research must be grounded in reality.`;

  const prompt = `Research the following professional skills and provide a detailed briefing on AI's REAL-WORLD impact on each one:

Skills to research: ${skills.join(", ")}

For EACH skill, provide:

1. **AI Tools That Do This Work Today**
   - Name specific tools (Cursor, Copilot, Devin, Claude, GPT-4, v0, Bolt, Midjourney, Suno, Runway, Lovable, etc.)
   - What exactly can they do? What can't they do?
   - What accuracy/quality level do they achieve compared to a human expert?

2. **Current Market Reality**
   - Are companies actually hiring for this skill? Growing or shrinking demand?
   - Are companies replacing workers with AI or augmenting them?
   - Any major layoffs or hiring freezes related to AI in this domain?

3. **Recent News & Facts**
   - Any major AI breakthroughs in the last 12 months affecting this skill?
   - Company announcements, product launches, or industry shifts?
   - Real statistics or reports about AI adoption in this field?

4. **What AI Still Cannot Do**
   - Where does AI fail or produce unreliable results?
   - What parts of this skill require human judgment, creativity, or physical presence?

Be SPECIFIC. Use real tool names, real company names, real numbers. No vague generalities.`;

  return await callClaude(system, prompt, 4000);
}

// ════════════════════════════════════════════════════════════
// STEP 2: ANALYSIS — Claude scores based on the research
// ════════════════════════════════════════════════════════════
async function analyzeWithResearch(
  skills: string[],
  proficiency: Record<string, number>,
  context: { workType: string; clientInteraction: number; creativityLevel: number; yearsExperience: number },
  research: string
): Promise<ClaudeAnalysisResult | null> {
  console.log("[Bedrock] Step 2 — Analyzing with research data...");

  const profDesc = skills
    .map((s) => {
      const p = proficiency[s] ?? 25;
      const level = p >= 80 ? "Expert" : p >= 60 ? "Advanced" : p >= 40 ? "Intermediate" : p >= 20 ? "Junior" : "Beginner";
      return `${s} → ${level} (${p}%)`;
    })
    .join("\n");

  const system = `You are an AI career risk analyst. You have been given REAL research data about the user's skills. Use ONLY this research to form your assessment. Be brutally honest but fair. Address the user directly.`;

  const prompt = `Based on the research below, analyze this person's AI replacement risk.

<research_data>
${research}
</research_data>

<user_profile>
Skills & Proficiency:
${profDesc}

Work type: ${context.workType}
Client interaction: ${Math.round(context.clientInteraction * 100)}%
Creativity level: ${Math.round(context.creativityLevel * 100)}%
Years of experience: ${context.yearsExperience}
</user_profile>

SCORING RULES:

1. Use the research data — what can AI ACTUALLY do today for each skill?
2. Proficiency matters enormously:
   - Beginner who writes basic code → easily replaced by Cursor/Copilot
   - Expert who architects systems, debugs production, mentors teams → NOT replaceable
   - Expert in niche fields (Three.js, embedded, robotics) → very safe
3. Diversity: someone with 8+ varied skills is much harder to replace than a specialist
4. Be specific in your summary — mention real AI tools, real trends from the research
5. Include real-world facts and news in your reasons

GUARDRAILS:
- Expert full-stack with 10+ skills: 15-30% risk
- Beginner with only HTML/CSS: 75-85% risk  
- Mid-level React dev, 3 skills: 45-60% risk
- Hardware/robotics engineer: 10-25% risk

Return ONLY valid JSON:
{
  "risk": <integer 10-95>,
  "time": <float 0.5-8.0 years until significant impact>,
  "riskLevel": <"low"|"medium"|"high"|"critical">,
  "trend": <"increasing"|"stable"|"decreasing">,
  "confidence": <integer 40-92>,
  "summary": "<3-4 sentences. Address them directly. Cite specific AI tools and real facts from the research.>",
  "reasons": ["<5-6 reasons citing specific tools, news, and facts from the research>"],
  "actions": ["<5-6 specific actionable advice based on their skill level and the research>"]
}`;

  const text = await callClaude(system, prompt, 2500);
  if (!text) return null;

  try {
    // Extract JSON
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

    return {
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
      },
    };
  } catch (parseError) {
    console.error("[Bedrock] JSON parse failed:", parseError);
    console.error("[Bedrock] Raw response:", text.substring(0, 500));
    return null;
  }
}

// ════════════════════════════════════════════════════════════
// MAIN: Two-step pipeline — Research → Analyze
// ════════════════════════════════════════════════════════════
export async function getClaudeAnalysis(
  skills: string[],
  proficiency: Record<string, number>,
  context: {
    workType: string;
    clientInteraction: number;
    creativityLevel: number;
    yearsExperience: number;
  }
): Promise<ClaudeAnalysisResult | null> {
  // Step 1: Research each skill deeply
  const research = await researchSkills(skills);
  if (!research) {
    console.error("[Bedrock] Research step failed");
    return null;
  }
  console.log(`[Bedrock] ✓ Research complete (${research.length} chars)`);

  // Step 2: Analyze with the research data
  const result = await analyzeWithResearch(skills, proficiency, context, research);
  if (!result) {
    console.error("[Bedrock] Analysis step failed");
    return null;
  }

  console.log(`[Bedrock] ✓ Final — risk: ${result.scores.risk}%, time: ${result.scores.time}y, level: ${result.scores.riskLevel}`);
  return result;
}
