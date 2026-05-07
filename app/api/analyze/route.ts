import { NextRequest } from "next/server";
import { z } from "zod";
import { getClaudeAnalysis } from "@/lib/bedrock";
import type { ProgressEvent } from "@/lib/browser-search";
import { connectDB } from "@/lib/mongodb";
import { AnalysisResult } from "@/lib/models/AnalysisResult";
import crypto from "crypto";

// ─── Route Config (Amplify/Lambda) ───
export const maxDuration = 300; // 5 minutes (Amplify max)
export const dynamic = "force-dynamic";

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
  userId: z.string().optional(),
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
      return new Response(
        JSON.stringify({ error: "Invalid input", details: parseResult.error.flatten() }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const input = parseResult.data;

    // Cache check
    const cacheKey = getCacheKey(input);
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      // For cached results, send as SSE with immediate result
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode("data: " + JSON.stringify({ type: "cached" }) + "\n\n"));
          controller.enqueue(encoder.encode("data: " + JSON.stringify({ type: "result", data: cached.data }) + "\n\n"));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

    console.log("[Analyze] Starting analysis for: " + input.skills.join(", "));

    // ── SSE Stream ──
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        function sendEvent(event: ProgressEvent | { type: string; data?: unknown }) {
          try {
            controller.enqueue(encoder.encode("data: " + JSON.stringify(event) + "\n\n"));
          } catch {
            // Stream may be closed
          }
        }

        // Progress callback → SSE
        const onProgress = (event: ProgressEvent) => {
          sendEvent(event);
        };

        try {
          const claudeResult = await getClaudeAnalysis(
            input.skills,
            input.proficiency,
            input.context,
            onProgress
          );

          if (!claudeResult) {
            sendEvent({ type: "error", data: "AI analysis service is temporarily unavailable." });
            controller.close();
            return;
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
          } as Record<string, unknown>;

          console.log("[Analyze] ✓ Done — risk: " + claudeResult.scores.risk + "%, time: " + claudeResult.scores.time + "y");

          // Save to MongoDB
          try {
            await connectDB();
            const userId = input.userId;
            if (userId) {
              const existing = await AnalysisResult.findOne({ userId });
              if (existing) {
                await AnalysisResult.findOneAndUpdate(
                  { userId },
                  { ...result, shareId: existing.shareId, userId },
                  { new: true }
                );
                result.id = existing.shareId;
              } else {
                await AnalysisResult.create({
                  ...result,
                  shareId: result.id,
                  userId,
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

          // Send final result
          sendEvent({ type: "result", data: result });

        } catch (error) {
          console.error("[Analyze] Fatal:", error);
          sendEvent({ type: "error", data: "Something went wrong. Please try again." });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("[Analyze] Fatal:", error);
    return new Response(
      JSON.stringify({ error: "Something went wrong. Please try again." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
