import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import type { GeminiResponse, ScoringResult } from "@/types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

const responseSchema = {
  type: SchemaType.OBJECT as const,
  properties: {
    summary: {
      type: SchemaType.STRING as const,
      description: "A 2-3 sentence blunt, direct assessment. Be harsh and honest. Don't sugarcoat. Reference the exact numbers.",
    },
    reasons: {
      type: SchemaType.ARRAY as const,
      items: { type: SchemaType.STRING as const },
      description: "4-6 brutally specific reasons why these skills are at risk. Name real AI tools/products (Cursor, Copilot, v0, Claude, GPT-4, Devin, etc). Don't hedge.",
    },
    actions: {
      type: SchemaType.ARRAY as const,
      items: { type: SchemaType.STRING as const },
      description: "5-7 actionable steps to reduce risk. Be specific and urgent. Make it clear time is running out.",
    },
  },
  required: ["summary", "reasons", "actions"],
};

export async function getGeminiExplanation(
  skills: string[],
  scores: ScoringResult
): Promise<GeminiResponse> {
  try {
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0.8,
      },
    });

    const prompt = `You are a brutally honest AI workforce analyst. Your job is to give people a wake-up call, not comfort them.

CRITICAL RULES:
- Be HARSH and DIRECT. Don't sugarcoat anything.
- Do NOT change or contradict the computed numbers below — they are ground truth
- Do NOT hallucinate statistics or invent percentages
- Reference SPECIFIC AI tools by name: Cursor, Copilot, Claude, GPT-4, Gemini, v0, Bolt, Devin, Midjourney, DALL-E, Suno, etc.
- Make it feel URGENT. AI is advancing faster than people realize.
- Don't say "may" or "might" — say "will" and "is already"
- For basic/common skills, be especially harsh — those are the first to go

COMPUTED ASSESSMENT (ground truth — do not alter):
- Skills analyzed: ${skills.join(", ")}
- Risk Probability: ${scores.risk}%
- Time to Significant Impact: ${scores.time} years (±${scores.uncertainty} years)
- Risk Level: ${scores.riskLevel.toUpperCase()}
- Trend Direction: ${scores.trend}
- Confidence: ${scores.confidence}%

COMPONENT BREAKDOWN:
- Automation Weight: ${scores.components.automationWeight} (how automatable these skills are)
- Market Trend Factor: ${scores.components.marketTrend} (demand trajectory)
- AI Growth Factor: ${scores.components.aiGrowth} (AI progress in this domain)
- Human Dependency: ${scores.components.humanDependency} (need for human judgment)
- Complexity: ${scores.components.complexity} (cognitive complexity)
- Repeatability: ${scores.components.repeatability} (task repetitiveness)
- Uniqueness Factor: ${scores.components.uniquenessFactor} (role differentiation)

Generate a JSON response with:
- summary: 2-3 sentences. Be blunt. Tell them what they're up against. Don't soften it.
- reasons: 4-6 harsh, specific reasons citing real AI products and trends
- actions: 5-7 urgent, concrete steps. Frame them as "do this NOW or fall behind"`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const parsed = JSON.parse(text) as GeminiResponse;

    return {
      summary: parsed.summary || "Your skills are at serious risk. Act now.",
      reasons: parsed.reasons || ["AI tools are already replacing this work."],
      actions: parsed.actions || ["Start upskilling immediately."],
    };
  } catch (error) {
    console.error("Gemini API error:", error);
    return generateFallbackResponse(skills, scores);
  }
}

function generateFallbackResponse(
  skills: string[],
  scores: ScoringResult
): GeminiResponse {
  const riskAdj = scores.risk > 60 ? "dangerously high" : scores.risk > 40 ? "serious" : "concerning";
  
  return {
    summary: `Your skill set in ${skills.slice(0, 3).join(", ")}${skills.length > 3 ? ` and ${skills.length - 3} others` : ""} faces ${riskAdj} AI displacement risk at ${scores.risk}%. Tools like Cursor, Copilot, and Claude are already doing what you do — and they're getting better every month. You have roughly ${scores.time} years before the market shifts fundamentally.`,
    reasons: [
      `AI coding tools (Cursor, Copilot, Cline) are already writing production-quality code in ${skills[0] || "your stack"} — and they don't need sleep, benefits, or salary.`,
      `The automation weight of ${(scores.components.automationWeight * 100).toFixed(0)}% means ${scores.components.automationWeight > 0.5 ? "the majority" : "a significant chunk"} of your daily tasks are already automatable today, not hypothetically.`,
      `Market demand is ${scores.trend === "increasing" ? "shifting rapidly" : "already showing pressure"} — companies are hiring fewer developers and expecting more output per person via AI tools.`,
      `Task repeatability at ${(scores.components.repeatability * 100).toFixed(0)}% means ${scores.components.repeatability > 0.5 ? "most of what you do is pattern-matching that AI excels at" : "a meaningful portion of your work follows predictable patterns AI can learn"}.`,
      `Every week, new AI models are released that narrow the gap. What required a senior developer last year can now be done by a junior with Cursor.`,
    ],
    actions: [
      "Stop relying on basic implementation skills — AI does that faster. Move to system design and architecture NOW.",
      "Learn to use AI tools professionally. If you're not using Cursor or Copilot daily, you're already falling behind.",
      "Build expertise in areas AI genuinely struggles with: ambiguous requirements, stakeholder negotiation, and complex trade-off decisions.",
      "Create a personal brand around problem-solving, not code output. Your value is in judgment, not keystrokes.",
      "Invest in leadership and communication skills immediately — those are the last things AI will replace.",
      "Start building something only you can build. Unique domain knowledge + AI tools = job security.",
    ],
  };
}
