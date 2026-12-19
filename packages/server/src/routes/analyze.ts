import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { addAnalysisJob } from "../lib/queue.js";
import { AnalysisResult } from "../models/AnalysisResult.js";
import { connectDB } from "../lib/mongodb.js";
import { config } from "../lib/config.js";
import { UserLLMSchema, rememberKey } from "../lib/user-llm.js";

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
  llm: UserLLMSchema.optional(), // the user's own AI key from Settings; kept in memory for this job only
});

// ─── Sanitize about text to prevent prompt injection ───
function sanitizeAbout(raw: string): string {
  if (!raw) return "";
  let text = raw
    .replace(/```[\s\S]*?```/g, "")
    .replace(/\{[\s\S]*?\}/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/ignore\s+(all\s+)?(previous|above|prior)/gi, "")
    .replace(/system\s*:/gi, "")
    .replace(/you\s+are\s+(now|a)/gi, "")
    .replace(/pretend\s+/gi, "")
    .replace(/act\s+as\s+/gi, "")
    .replace(/forget\s+(everything|all)/gi, "")
    .replace(/override/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text.substring(0, 300);
}

// POST /api/analyze — add job to BullMQ queue, return jobId instantly
router.post("/", async (req, res) => {
  try {
    const parseResult = AnalyzeInputSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({ error: "Invalid input", details: parseResult.error.flatten() });
      return;
    }

    const input = parseResult.data;
    input.context.about = sanitizeAbout(input.context.about);

    // ── Per-account daily limit (prod only, 3/day) ──
    if (config.isProd && input.userId) {
      await connectDB();
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const todayCount = await AnalysisResult.countDocuments({
        userId: input.userId,
        createdAt: { $gte: startOfDay },
      });

      if (todayCount >= 3) {
        res.status(429).json({
          error: "RATE_LIMIT_DAILY",
          message: "You've used all 3 free analyses for today. Come back tomorrow!",
        });
        return;
      }
    }

    if (!input.llm && !config.aws.accessKeyId) {
      res.status(400).json({ error: "NO_AI_KEY", message: "Add your AI API key in Settings to run an analysis." });
      return;
    }

    console.log("[Analyze] Queuing job for: " + input.skills.length + " skills");

    // The key is stored before the job exists, so the worker can never pick the job up without it.
    const newId = crypto.randomUUID();
    if (input.llm) rememberKey(newId, input.llm);
    const jobId = await addAnalysisJob({
      skills: input.skills,
      proficiency: input.proficiency,
      context: input.context,
      userId: input.userId,
    }, newId);

    console.log("[Analyze] Job queued: " + jobId);
    res.json({ jobId });
  } catch (error) {
    console.error("[Analyze] Fatal:", error);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

export default router;
