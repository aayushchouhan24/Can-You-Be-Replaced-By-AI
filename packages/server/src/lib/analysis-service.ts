import crypto from "crypto";
import { z } from "zod";
import { connectDB } from "./mongodb.js";
import { AnalysisResult } from "../models/AnalysisResult.js";
import { getRedisClient } from "./redis.js";

export const AnalyzeInputSchema = z.object({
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

export type AnalyzeInput = z.infer<typeof AnalyzeInputSchema>;

export function sanitizeAbout(raw: string): string {
  if (!raw) return "";
  return raw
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
    .trim()
    .substring(0, 300);
}

export function getCacheKey(input: AnalyzeInput): string {
  return crypto.createHash("md5").update(JSON.stringify(input)).digest("hex");
}

const CACHE_PREFIX = "analysis:result:";
const CACHE_TTL_SECONDS = 60 * 30;

export async function getCachedAnalysis(cacheKey: string): Promise<Record<string, unknown> | null> {
  const redis = getRedisClient();
  const payload = await redis.get(`${CACHE_PREFIX}${cacheKey}`);
  if (!payload) return null;
  try {
    return JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function storeCachedAnalysis(cacheKey: string, result: Record<string, unknown>): Promise<void> {
  const redis = getRedisClient();
  await redis.set(`${CACHE_PREFIX}${cacheKey}`, JSON.stringify(result), "EX", CACHE_TTL_SECONDS);
}

export async function saveAnalysisResult(result: Record<string, unknown>, userId?: string): Promise<void> {
  try {
    await connectDB();
    if (userId) {
      const existing = await AnalysisResult.findOne({ userId });
      if (existing) {
        await AnalysisResult.findOneAndUpdate(
          { userId },
          { ...result, shareId: existing.shareId, userId },
          { new: true }
        );
        return;
      }
    }

    await AnalysisResult.create({
      ...result,
      shareId: result.id,
      userId,
    });
  } catch (error) {
    console.error("[DB] Save error:", error);
  }
}
