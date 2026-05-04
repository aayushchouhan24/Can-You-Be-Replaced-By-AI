import { GoogleGenAI } from "@google/genai";

// ─── Step 1: Web Research (Robust Multi-Model & Multi-Key Fallback) ───
export async function fetchWebResearch(skills: string[]): Promise<string> {
  const skillList = skills.join(", ");
  const prompt = `Search the web and gather real, current information about AI automation impact on these professional skills: ${skillList}

Find and summarize:
1. Specific AI tools that currently automate or assist with each skill (Cursor, Copilot, Devin, v0, Claude, GPT-4, Bolt, Midjourney, etc.)
2. Recent news (2025-2026) about AI replacing workers in these fields
3. Current job market trends — are these roles growing or shrinking?
4. Major AI breakthroughs in the last 12 months affecting these skills
5. What percentage of work in these roles can AI handle vs humans?
6. Are companies actually replacing people or using AI to augment existing staff?

Be specific with facts, tool names, company announcements, and real numbers.`;

  // Only models that actually exist in the API — fastest first
  const models = ["gemini-2.5-flash-lite", "gemini-2.5-flash"];
  const keys = [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY2].filter(Boolean) as string[];

  if (keys.length === 0) {
    throw new Error("SERVER DOWN - No Gemini API keys configured.");
  }

  const TIMEOUT_MS = 20000; // 20s max per attempt

  for (const key of keys) {
    const aiClient = new GoogleGenAI({ apiKey: key });
    
    for (const modelName of models) {
      try {
        console.log(`[Gemini] Attempting web research with ${modelName}...`);
        
        const response = await Promise.race([
          aiClient.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
              tools: [{ googleSearch: {} }],
              temperature: 0.3,
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Timeout")), TIMEOUT_MS)
          ),
        ]);

        const text = response.text ?? "";
        if (text && text.length >= 50) {
          console.log(`[Gemini] ✓ Web research successful using ${modelName} (${text.length} chars)`);
          return text;
        }
      } catch (error: unknown) {
        const err = error as { message?: string };
        const errMessage = err?.message?.toLowerCase() || "";
        if (errMessage.includes("not found") || errMessage.includes("invalid")) {
          continue;
        }
        console.warn(`[Gemini] ${modelName} failed: ${err?.message?.substring(0, 80)}`);
      }
    }
  }

  throw new Error("SERVER DOWN - All AI models and keys exhausted. Internet search unavailable.");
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



// ─── Export the prompt builder for Bedrock to reuse ───
export { buildAnalysisPrompt };
