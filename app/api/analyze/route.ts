import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { computeScores } from "@/lib/scoring";
import { getGeminiExplanation } from "@/lib/gemini";
import { connectDB } from "@/lib/mongodb";
import { AnalysisResult } from "@/lib/models/AnalysisResult";
import crypto from "crypto";

// ─── Input Validation Schema ───
const AnalyzeInputSchema = z.object({
  skills: z.array(z.string().min(1)).min(1, "At least one skill is required"),
  proficiency: z.record(z.string(), z.number().min(0).max(100)).default({}),
  context: z.object({
    workType: z.enum(["solo", "team", "manager"]).default("solo"),
    clientInteraction: z.number().min(0).max(1).default(0.3),
    creativityLevel: z.number().min(0).max(1).default(0.5),
    yearsExperience: z.number().min(0).max(50).default(3),
  }),
});

// ─── In-memory cache for identical requests ───
const cache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 1000 * 60 * 10; // 10 minutes

function getCacheKey(input: z.infer<typeof AnalyzeInputSchema>): string {
  return crypto
    .createHash("md5")
    .update(JSON.stringify(input))
    .digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate input
    const parseResult = AnalyzeInputSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const input = parseResult.data;

    // Check cache
    const cacheKey = getCacheKey(input);
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json(cached.data);
    }

    // 1. Compute deterministic scores
    const scores = computeScores(input.skills, input.proficiency, input.context);

    // 2. Get Gemini explanation (does NOT affect numbers)
    const explanation = await getGeminiExplanation(input.skills, scores);

    // 3. Generate share ID
    const shareId = crypto.randomBytes(6).toString("hex");

    // 4. Compose result
    const result = {
      ...scores,
      ...explanation,
      id: shareId,
      analyzedAt: new Date().toISOString(),
      skills: input.skills,
      proficiency: input.proficiency,
      context: input.context,
    };

    // 5. Save to MongoDB
    try {
      await connectDB();
      await AnalysisResult.create({
        ...scores,
        ...explanation,
        shareId,
        skills: input.skills,
        proficiency: input.proficiency,
        context: input.context,
      });
    } catch (dbError) {
      // Don't fail the request if DB save fails
      console.error("MongoDB save error:", dbError);
    }

    // 6. Cache the result
    cache.set(cacheKey, { data: result, timestamp: Date.now() });

    // Cleanup old cache entries
    if (cache.size > 100) {
      const now = Date.now();
      for (const [key, value] of cache) {
        if (now - value.timestamp > CACHE_TTL) cache.delete(key);
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Analyze API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
