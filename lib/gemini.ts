import { GoogleGenAI } from "@google/genai";
import type { GeminiResponse, ScoringResult } from "@/types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

// ─── Step 1: Web Research (Gemini + Google Search grounding) ───
export async function fetchWebResearch(skills: string[]): Promise<string | null> {
  try {
    const skillList = skills.join(", ");
    const prompt = `Search the web and gather real, current information about AI automation impact on these professional skills: ${skillList}

Find and summarize:
1. Specific AI tools that currently automate or assist with each skill (Cursor, Copilot, Devin, v0, Claude, GPT-4, Bolt, Midjourney, etc.)
2. Recent news (2024-2026) about AI replacing workers in these fields
3. Current job market trends — are these roles growing or shrinking?
4. Major AI breakthroughs in the last 12 months affecting these skills
5. What percentage of work in these roles can AI handle vs humans?
6. Are companies actually replacing people or using AI to augment existing staff?

Be specific with facts, tool names, company announcements, and real numbers.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.3,
      },
    });

    const text = response.text ?? "";
    if (!text || text.length < 50) return null;
    console.log(`[Gemini] Web research gathered: ${text.length} chars`);
    return text;
  } catch (error: unknown) {
    if (error && typeof error === "object" && "status" in error && (error as { status: number }).status === 429) {
      console.warn("[Gemini] Rate limited (429) — skipping web research");
      return null;
    }
    console.error("[Gemini] Web research error:", error);
    return null;
  }
}

// ─── Build the deep analysis prompt (shared between Gemini and Bedrock) ───
function buildAnalysisPrompt(
  skills: string[],
  proficiency: Record<string, number>,
  context: { workType: string; clientInteraction: number; creativityLevel: number; yearsExperience: number },
  webResearch?: string
) {
  const profDesc = skills
    .map((s) => {
      const p = proficiency[s] ?? 25;
      const level = p >= 80 ? "Expert" : p >= 60 ? "Advanced" : p >= 40 ? "Intermediate" : p >= 20 ? "Junior" : "Beginner";
      return `${s} (${level}, ${p}%)`;
    })
    .join(", ");

  const contextDesc = [
    `Work type: ${context.workType}`,
    `Client interaction: ${Math.round(context.clientInteraction * 100)}%`,
    `Creativity level: ${Math.round(context.creativityLevel * 100)}%`,
    `Years of experience: ${context.yearsExperience}`,
  ].join(" | ");

  const researchSection = webResearch
    ? `\n<web_research>\n${webResearch}\n</web_research>\n`
    : "";

  return `You are advising a professional about their career risk from AI. Analyze thoughtfully.
${researchSection}
<user_profile>
Skills & proficiency: ${profDesc}
Context: ${contextDesc}
</user_profile>

THINK STEP BY STEP before scoring:

Step 1 — For EACH skill, ask yourself honestly:
- Can current AI tools (Cursor, Copilot, Devin, Claude, v0, etc.) do this work at production quality?
- Can AI do it with 100% accuracy, or does it still need human review?
- Does this skill require physical presence, creative judgment, or human relationships?
- What's the difference between AI doing 80% of this work vs 100%? That gap matters.

Step 2 — Consider the PERSON, not just the skills:
- A BEGINNER in React can be replaced by Cursor tomorrow. An EXPERT React architect who designs component systems, optimizes performance, debugs complex state issues, and mentors teams? That's a completely different risk profile.
- Someone with 14 expert-level skills across frontend, backend, and specialized areas is NOT a "coder" — they're a technical leader. AI tools HELP these people, they don't replace them.
- Years of experience means domain knowledge, soft skills, and judgment that AI lacks.

Step 3 — Be REALISTIC about AI limitations:
- AI generates code but struggles with: complex debugging, understanding business context, system architecture trade-offs, cross-team coordination, novel problem-solving, edge cases in production
- AI can write a React component but cannot: decide WHAT to build, understand user psychology, negotiate with stakeholders, handle production incidents at 3am
- Three.js/WebGL, robotics, electronics, FPGA — AI barely touches these domains
- Even for coding, AI still produces bugs, misunderstands requirements, and needs expert supervision

SCORING FORMULA:

1. Compute base risk per skill:
   - Pure typing/boilerplate work (HTML, CSS, basic CRUD): 70-85%
   - Standard coding (React components, REST APIs, SQL queries): 45-65%
   - Architecture/design (system design, Next.js app structure): 25-40%
   - Specialized/niche (Three.js, Rust, embedded, FPGA): 15-30%
   - Physical/hardware (robotics, electronics, IoT): 10-25%
   - Human-centric (leadership, consulting, negotiation): 10-30%

2. Adjust per skill by proficiency:
   - Beginner: +15-20% (easily replaceable)
   - Junior: +5-10%
   - Intermediate: no change
   - Advanced: -10-15%
   - Expert: -20-30% (experts architect, debug, decide — AI cannot do these)

3. Average across all skills

4. Apply diversity bonus:
   - 4-7 skills: -5%
   - 8+ skills: -10-15% (broad expertise = very resilient)

5. Apply context adjustments:
   - High creativity (60%+): -5-10%
   - High client interaction (60%+): -5-10%
   - Team/manager role: -5-10%
   - 10+ years experience: time +0.5-1y (more runway)

IMPORTANT REALITY CHECKS:
- An expert full-stack dev with 10+ skills at expert level should score 18-32% risk
- A beginner with only HTML/CSS should score 75-85% risk
- A mid-level React dev with 3 skills should score 45-60% risk
- A robotics/electronics engineer should score 12-25% risk
- The risk score should feel FAIR and REALISTIC, not artificially scary

Return ONLY valid JSON:
{
  "risk": <integer 12-95>,
  "time": <float 0.5-8.0>,
  "riskLevel": <"low"|"medium"|"high"|"critical">,
  "trend": <"increasing"|"stable"|"decreasing">,
  "confidence": <integer 40-92>,
  "summary": "<2-3 honest sentences. Address them directly. If they're an expert, acknowledge their strength but warn about trends. If beginner, be blunt.>",
  "reasons": [
    "<reason 1: name specific AI tools relevant to their skills>",
    "<reason 2: what their proficiency level means for their risk>",
    "<reason 3: a real market trend or AI development>",
    "<reason 4: what specifically protects or endangers them>",
    "<reason 5: where AI is heading in their domain>"
  ],
  "actions": [
    "<action 1: specific to their level>",
    "<action 2>",
    "<action 3>",
    "<action 4>",
    "<action 5>",
    "<action 6>"
  ]
}`;
}

// ─── Gemini standalone analysis (with or without web research) ───
export async function getAIResearchAnalysis(
  skills: string[],
  proficiency: Record<string, number>,
  context: { workType: string; clientInteraction: number; creativityLevel: number; yearsExperience: number },
  webResearch?: string
): Promise<{
  scores: ScoringResult;
  explanation: GeminiResponse;
} | null> {
  const prompt = buildAnalysisPrompt(skills, proficiency, context, webResearch);

  // Try up to 2 times with a delay for rate limits
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: prompt,
        config: {
          tools: webResearch ? undefined : [{ googleSearch: {} }],
          temperature: 0.6,
        },
      });

    const text = response.text ?? "";
    let jsonStr = text;
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) jsonStr = fenceMatch[1].trim();
    else {
      const s = text.indexOf("{"), e = text.lastIndexOf("}");
      if (s !== -1 && e !== -1) jsonStr = text.substring(s, e + 1);
    }

    const parsed = JSON.parse(jsonStr);
    const risk = Math.max(12, Math.min(95, Math.round(parsed.risk ?? 55)));
    const time = Math.max(0.5, Math.min(8, Math.round((parsed.time ?? 4) * 10) / 10));
    const confidence = Math.max(40, Math.min(92, Math.round(parsed.confidence ?? 65)));

    const validLevels = ["low", "medium", "high", "critical"];
    const riskLevel = validLevels.includes(parsed.riskLevel)
      ? (parsed.riskLevel as "low" | "medium" | "high" | "critical")
      : risk >= 65 ? "critical" : risk >= 45 ? "high" : risk >= 25 ? "medium" : "low";
    const validTrends = ["increasing", "stable", "decreasing"];
    const trend = validTrends.includes(parsed.trend)
      ? (parsed.trend as "increasing" | "stable" | "decreasing")
      : "increasing";

    const scores: ScoringResult = {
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
    };

    return {
      scores,
      explanation: {
        summary: parsed.summary || "Your skills face AI disruption risk.",
        reasons: Array.isArray(parsed.reasons) ? parsed.reasons : ["AI is advancing in this domain."],
        actions: Array.isArray(parsed.actions) ? parsed.actions : ["Start adapting now."],
      },
    };
    } catch (error: unknown) {
      const is429 = error && typeof error === "object" && "status" in error && (error as { status: number }).status === 429;
      if (is429 && attempt < 2) {
        console.warn("[Gemini] Rate limited, retrying in 3s...");
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      console.error("[Gemini] Analysis error:", error);
      return null;
    }
  }
  return null;
}

// ─── Export the prompt builder for Bedrock to reuse ───
export { buildAnalysisPrompt };

// ─── Last resort fallback explanation ───
export async function getGeminiExplanation(
  skills: string[],
  scores: ScoringResult
): Promise<GeminiResponse> {
  try {
    const prompt = `You are an AI workforce analyst. Explain this risk assessment honestly.

Skills: ${skills.join(", ")}
Risk: ${scores.risk}% | Time: ${scores.time}y | Level: ${scores.riskLevel.toUpperCase()} | Trend: ${scores.trend}

Return ONLY JSON: { "summary": "<2-3 honest sentences>", "reasons": ["<4-6 specific reasons>"], "actions": ["<5-7 specific steps>"] }`;

    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
      config: { temperature: 0.7 },
    });

    const text = response.text ?? "";
    let jsonStr = text;
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) jsonStr = fenceMatch[1].trim();
    else {
      const s = text.indexOf("{"), e = text.lastIndexOf("}");
      if (s !== -1 && e !== -1) jsonStr = text.substring(s, e + 1);
    }
    const parsed = JSON.parse(jsonStr);
    return {
      summary: parsed.summary || "Your skills face AI disruption risk.",
      reasons: Array.isArray(parsed.reasons) ? parsed.reasons : ["AI is advancing in this domain."],
      actions: Array.isArray(parsed.actions) ? parsed.actions : ["Start adapting now."],
    };
  } catch {
    return generateFallbackResponse(skills, scores);
  }
}

function generateFallbackResponse(skills: string[], scores: ScoringResult): GeminiResponse {
  const riskAdj = scores.risk > 60 ? "significant" : scores.risk > 40 ? "moderate" : "manageable";
  return {
    summary: `Your skill set in ${skills.slice(0, 3).join(", ")}${skills.length > 3 ? ` and ${skills.length - 3} others` : ""} faces ${riskAdj} AI displacement risk at ${scores.risk}%. Tools like Cursor, Copilot, and Claude are actively developing capabilities in your domain.`,
    reasons: [
      `AI coding tools are writing production code in ${skills[0] || "your stack"} with increasing quality.`,
      `${(scores.components.automationWeight * 100).toFixed(0)}% of tasks in your domain have automation potential.`,
      `Market demand is ${scores.trend === "increasing" ? "shifting rapidly" : "showing pressure"} as companies adopt AI tools.`,
      `New AI models release weekly, each narrowing the gap between AI output and human work.`,
    ],
    actions: [
      "Move beyond implementation — focus on architecture, design decisions, and system thinking.",
      "Learn to use AI tools as force multipliers, not threats.",
      "Build expertise in areas AI struggles with: ambiguous requirements, stakeholder management, complex trade-offs.",
      "Create visibility for your unique value — soft skills, domain knowledge, leadership.",
      "Stay current with AI capabilities so you can leverage them, not compete with them.",
    ],
  };
}
