import { Router } from "express";
import { z } from "zod";
import crypto from "crypto";
import { getClaudeAnalysis } from "../lib/bedrock.js";
import type { ProgressEvent } from "../lib/browser-search.js";
import { connectDB } from "../lib/mongodb.js";
import { AnalysisResult } from "../models/AnalysisResult.js";

const router = Router();

// ─── Input Validation ───
const AnalyzeInputSchema = z.object({
  skills: z.array(z.string().min(1)).min(1, "At least one skill is required"),
  proficiency: z.record(z.string(), z.number().min(0).max(100)).default({}),
  context: z.object({
    workType: z.enum(["not-working", "solo", "team", "manager"]).default("not-working"),
    enrollment: z.enum(["none", "student", "bootcamp", "self-learning"]).default("none"),
    clientInteraction: z.number().min(0).max(1).default(0),
    creativityLevel: z.number().min(0).max(1).default(0.5),
    skillYears: z.number().min(0).max(50).default(0),
    about: z.string().max(300).default(""),
  }),
  userId: z.string().optional(),
});

// ─── Sanitize about text to prevent prompt injection ───
function sanitizeAbout(raw: string): string {
  if (!raw) return "";
  // Remove anything that looks like prompt injection
  let text = raw
    .replace(/```[\s\S]*?```/g, "")           // remove code fences
    .replace(/\{[\s\S]*?\}/g, "")              // remove JSON-like blocks
    .replace(/<[^>]*>/g, "")                   // remove HTML tags
    .replace(/ignore\s+(all\s+)?(previous|above|prior)/gi, "")  // common injection patterns
    .replace(/system\s*:/gi, "")
    .replace(/you\s+are\s+(now|a)/gi, "")
    .replace(/pretend\s+/gi, "")
    .replace(/act\s+as\s+/gi, "")
    .replace(/forget\s+(everything|all)/gi, "")
    .replace(/override/gi, "")
    .replace(/\n{3,}/g, "\n\n")                // collapse excessive newlines
    .trim();
  // Cap length
  return text.substring(0, 300);
}

// ─── Cache ───
const cache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 1000 * 60 * 5;

function getCacheKey(input: z.infer<typeof AnalyzeInputSchema>): string {
  return crypto.createHash("md5").update(JSON.stringify(input)).digest("hex");
}

// POST /api/analyze
router.post("/", async (req, res) => {
  try {
    const parseResult = AnalyzeInputSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({ error: "Invalid input", details: parseResult.error.flatten() });
      return;
    }

    const input = parseResult.data;

    // Cache check
    const cacheKey = getCacheKey(input);
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      // For cached results, send as SSE with immediate result
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders();
      res.write("data: " + JSON.stringify({ type: "cached" }) + "\n\n");
      res.write("data: " + JSON.stringify({ type: "result", data: cached.data }) + "\n\n");
      res.end();
      return;
    }

    console.log("[Analyze] Starting analysis for: " + input.skills.join(", "));

    // ── SSE Stream ──
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    function sendEvent(event: ProgressEvent | { type: string; data?: unknown }) {
      try {
        res.write("data: " + JSON.stringify(event) + "\n\n");
      } catch {
        // Stream may be closed
      }
    }

    // Progress callback → SSE
    const onProgress = (event: ProgressEvent) => {
      sendEvent(event);
    };

    try {
      // Sanitize the 'about' field before sending to AI
      const sanitizedContext = {
        ...input.context,
        about: sanitizeAbout(input.context.about),
      };

      const claudeResult = await getClaudeAnalysis(
        input.skills,
        input.proficiency,
        sanitizedContext,
        onProgress
      );

      if (!claudeResult) {
        sendEvent({ type: "error", data: "AI analysis service is temporarily unavailable." });
        res.end();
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
      res.end();
    }
  } catch (error) {
    console.error("[Analyze] Fatal:", error);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

export default router;
