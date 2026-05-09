import "dotenv/config";
import crypto from "crypto";
import { Worker, Job } from "bullmq";
import IORedis from "ioredis";
import { config } from "./lib/config.js";
import { connectDB } from "./lib/mongodb.js";
import { AnalysisResult } from "./models/AnalysisResult.js";
import { getClaudeAnalysis } from "./lib/bedrock.js";
import type { ProgressEvent } from "./lib/browser-search.js";

const WORKER_ID = crypto.randomBytes(4).toString("hex");
const CONCURRENCY = 2; // Process 2 jobs simultaneously per worker instance

console.log(`[Worker ${WORKER_ID}] 🔧 Starting (concurrency: ${CONCURRENCY})...`);

// ─── Redis Connection (separate from queue — BullMQ requirement) ───
const redisConnection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null,
});

// ─── Job Processor ───
async function processAnalysisJob(job: Job) {
  const { skills, proficiency, context, userId } = job.data;
  console.log(`[Worker ${WORKER_ID}] 🚀 Job ${job.id} — ${skills.length} skills`);

  // Initialize progress
  await job.updateProgress({
    phase: "planning",
    steps: [
      { id: "queries", label: "AI planning search strategy", status: "active" },
      { id: "connect", label: "Connecting to browser", status: "pending" },
      { id: "search", label: "Researching your skills", status: "pending" },
      { id: "analyze", label: "AI analyzing your profile", status: "pending" },
      { id: "report", label: "Generating report", status: "pending" },
    ],
    searchesDone: 0,
    searchesTotal: 0,
    currentQuery: "",
  });

  // Progress callback updates the BullMQ job
  const onProgress = async (event: ProgressEvent) => {
    const current = (job.progress as Record<string, unknown>) || {};
    const steps = (current.steps as any[]) || [];

    switch (event.type) {
      case "ai_queries": {
        const s = [...steps];
        if (s[0]) { s[0] = { ...s[0], status: "done", label: `AI planned ${(event as any).queries?.length || 0} searches` }; }
        await job.updateProgress({ ...current, phase: "connecting", steps: s });
        break;
      }
      case "connect": {
        const s = [...steps];
        if (s[1]) {
          s[1] = {
            ...s[1],
            status: (event as any).status === "connected" ? "done" : "active",
            detail: (event as any).status === "connected" ? "Browser connected" : "Connecting...",
          };
        }
        await job.updateProgress({ ...current, phase: "connecting", steps: s });
        break;
      }
      case "search": {
        const s = [...steps];
        const done = (current.searchesDone as number) || 0;
        const newDone = (event as any).status === "done" ? done + 1 : done;
        if (s[2]) {
          s[2] = { ...s[2], status: "active", label: `Researching (${newDone}/${(event as any).total})` };
        }
        await job.updateProgress({
          ...current,
          phase: "searching",
          steps: s,
          searchesDone: newDone,
          searchesTotal: (event as any).total,
          currentQuery: (event as any).query || "",
        });
        break;
      }
      case "research_done": {
        const s = [...steps];
        if (s[2]) {
          s[2] = { ...s[2], status: "done", label: `Research complete (${(event as any).totalSearches} searches)`, detail: `${(event as any).totalChars} chars` };
        }
        await job.updateProgress({ ...current, phase: "analyzing", steps: s });
        break;
      }
      case "ai_start": {
        const s = [...steps];
        if (s[3]) { s[3] = { ...s[3], status: "active", detail: "Claude is thinking..." }; }
        await job.updateProgress({ ...current, phase: "analyzing", steps: s });
        break;
      }
      case "ai_done": {
        const s = [...steps];
        if (s[3]) { s[3] = { ...s[3], status: "done", detail: `Risk: ${(event as any).risk}%` }; }
        if (s[4]) { s[4] = { ...s[4], status: "active", detail: "Saving results..." }; }
        await job.updateProgress({ ...current, phase: "saving", steps: s });
        break;
      }
    }
  };

  // Run the agentic pipeline
  const claudeResult = await getClaudeAnalysis(skills, proficiency, context, onProgress);

  if (!claudeResult) {
    throw new Error("AI analysis service is temporarily unavailable.");
  }

  // Build result
  const shareId = crypto.randomBytes(6).toString("hex");
  const result = {
    ...claudeResult.scores,
    ...claudeResult.explanation,
    id: shareId,
    analyzedAt: new Date().toISOString(),
    skills,
    proficiency,
    context,
  } as Record<string, unknown>;

  console.log(`[Worker ${WORKER_ID}] ✓ Job ${job.id} — risk: ${claudeResult.scores.risk}%, time: ${claudeResult.scores.time}y`);

  // Save to MongoDB AnalysisResult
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
        result.id = existing.shareId;
      } else {
        await AnalysisResult.create({ ...result, shareId: result.id, userId });
      }
    } else {
      await AnalysisResult.create({ ...result, shareId: result.id });
    }
  } catch (dbError) {
    console.error("[Worker] DB save error:", dbError);
  }

  // Update final progress
  const finalSteps = ((job.progress as any)?.steps || []).map((s: any) => ({ ...s, status: "done" }));
  await job.updateProgress({ phase: "done", steps: finalSteps, searchesDone: 0, searchesTotal: 0, currentQuery: "" });

  // Return the result (stored as job.returnvalue in Redis)
  return result;
}

// ─── Create BullMQ Worker ───
async function main() {
  await connectDB();
  console.log(`[Worker ${WORKER_ID}] ✓ MongoDB connected`);

  const worker = new Worker("analysis", processAnalysisJob, {
    connection: redisConnection,
    concurrency: CONCURRENCY,
    limiter: {
      max: 5,
      duration: 60000, // Max 5 jobs per minute per worker to avoid overwhelming Obscura
    },
  });

  worker.on("completed", (job) => {
    console.log(`[Worker ${WORKER_ID}] ✓ Job ${job.id} completed`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[Worker ${WORKER_ID}] ✗ Job ${job?.id} failed:`, err.message);
  });

  worker.on("error", (err) => {
    console.error(`[Worker ${WORKER_ID}] Error:`, err);
  });

  console.log(`[Worker ${WORKER_ID}] ✓ Listening for jobs on "analysis" queue`);
}

main().catch((err) => {
  console.error("[Worker] Fatal:", err);
  process.exit(1);
});
