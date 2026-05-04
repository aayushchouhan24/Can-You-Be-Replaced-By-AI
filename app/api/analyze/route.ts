import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClaudeAnalysis } from "@/lib/bedrock";
import { connectDB } from "@/lib/mongodb";
import { AnalysisResult } from "@/lib/models/AnalysisResult";
import crypto from "crypto";

// ─── Input Validation ───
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

// ─── Cache ───
const cache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 1000 * 60 * 5;

function getCacheKey(input: z.infer<typeof AnalyzeInputSchema>): string {
  return crypto.createHash("md5").update(JSON.stringify(input)).digest("hex");
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const parseResult = AnalyzeInputSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const input = parseResult.data;

    // Cache check
    const cacheKey = getCacheKey(input);
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json(cached.data);
    }

    console.log(`[Analyze] Starting analysis for: ${input.skills.join(", ")}`);

    // ── Claude Sonnet 4.6 — the ONLY source of truth ──
    const claudeResult = await getClaudeAnalysis(
      input.skills,
      input.proficiency,
      input.context
    );

    if (!claudeResult) {
      return NextResponse.json(
        { error: "AI analysis service is temporarily unavailable. Please try again in a moment." },
        { status: 503 }
      );
    }

    const shareId = crypto.randomBytes(6).toString("hex");
    const result = {
      ...claudeResult.scores,
      ...claudeResult.explanation,
      id: shareId,
      analyzedAt: new Date().toISOString(),
      skills: input.skills,
      proficiency: input.proficiency,
      context: input.context,
    };

    console.log(`[Analyze] ✓ Done — risk: ${claudeResult.scores.risk}%, time: ${claudeResult.scores.time}y`);

    // Save to MongoDB — one result per user (upsert)
    try {
      await connectDB();
      const userId = body.userId;
      if (userId) {
        // Update existing or create new
        const existing = await AnalysisResult.findOne({ userId });
        if (existing) {
          // Keep the same shareId so old shared links still work
          await AnalysisResult.findOneAndUpdate(
            { userId },
            { ...result, shareId: existing.shareId, userId },
            { new: true }
          );
          // Update the result id to match the existing shareId
          result.id = existing.shareId;
        } else {
          await AnalysisResult.create({ 
            ...result, 
            shareId: result.id,
            userId 
          });
        }
      } else {
        await AnalysisResult.create({ 
          ...result, 
          shareId: result.id,
        });
      }
    } catch (dbError) {
      console.error("[DB] Save error:", dbError);
    }

    // Cache
    cache.set(cacheKey, { data: result, timestamp: Date.now() });
    if (cache.size > 100) {
      const now = Date.now();
      for (const [key, value] of cache) {
        if (now - value.timestamp > CACHE_TTL) cache.delete(key);
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Analyze] Fatal:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
