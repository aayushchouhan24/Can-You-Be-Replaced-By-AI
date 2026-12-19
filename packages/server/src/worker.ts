import "dotenv/config";
import crypto from "crypto";
import { Worker, Job } from "bullmq";
import IORedis from "ioredis";
import { config } from "./lib/config.js";
import { connectDB } from "./lib/mongodb.js";
import { AnalysisResult } from "./models/AnalysisResult.js";
import { getClaudeAnalysis } from "./lib/bedrock.js";
import type { ProgressEvent } from "./lib/pipeline/types.js";
import { initLogSystem } from "./lib/logger.js";
import { keyFor, forgetKey, withUserLLM } from "./lib/user-llm.js";

const WORKER_ID = crypto.randomBytes(4).toString("hex");
const CONCURRENCY = 2;

// Initialize log system BEFORE any console output — publish mode (no subscribe)
await initLogSystem(`worker:${WORKER_ID}`);

console.log(`[Worker ${WORKER_ID}] 🔧 Starting (concurrency: ${CONCURRENCY})...`);

// ─── Redis Connection ───
const redisConnection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null,
});

redisConnection.on("connect", () => console.log(`[Worker ${WORKER_ID}] ✓ Redis connected`));
redisConnection.on("error", (err) => console.error(`[Worker ${WORKER_ID}] ✗ Redis error:`, err.message));

// ─── Job Processor ───
async function processAnalysisJob(job: Job) {
  const { skills, proficiency, context, userId } = job.data;
  const JOB_TAG = `[Worker ${WORKER_ID}][Job ${job.id}]`;

  console.log(`${JOB_TAG} ═══════════════════════════════════════════════════`);
  console.log(`${JOB_TAG} 🚀 STARTING — ${skills.length} skills, userId: ${userId || "anonymous"}`);
  console.log(`${JOB_TAG} Skills: ${skills.slice(0, 10).join(", ")}${skills.length > 10 ? ` ... +${skills.length - 10} more` : ""}`);
  console.log(`${JOB_TAG} Context: ${context.workType}, ${context.skillYears}yrs exp`);
  console.log(`${JOB_TAG} ═══════════════════════════════════════════════════`);

  // Initialize progress
  await job.updateProgress({
    phase: "planning",
    steps: [
      { id: "queries", label: "AI planning search strategy", status: "active" },
      { id: "search", label: "Searching & reading articles", status: "pending" },
      { id: "evidence", label: "Extracting evidence claims", status: "pending" },
      { id: "analyze", label: "Computing risk score", status: "pending" },
      { id: "report", label: "Generating report", status: "pending" },
    ],
    searchesDone: 0,
    searchesTotal: 0,
    currentQuery: "",
  });

  // ── Progress callback — logs EVERY pipeline event ──────────────
  const onProgress = async (event: ProgressEvent) => {
    // Log every single event to terminal
    const ts = new Date().toISOString().substring(11, 19);
    switch (event.type) {
      case "phase":
        console.log(`${JOB_TAG} [${ts}] 📍 PHASE [${(event as any).phase}] ${(event as any).status.toUpperCase()}${(event as any).detail ? ` — ${(event as any).detail}` : ""}`);
        break;
      case "search":
        console.log(`${JOB_TAG} [${ts}] 🔍 SEARCH [${(event as any).index + 1}/${(event as any).total}] ${(event as any).status} — "${(event as any).query?.substring(0, 80)}"`);
        break;
      case "article":
        console.log(`${JOB_TAG} [${ts}] 📄 ARTICLE ${(event as any).status} — ${(event as any).url?.substring(0, 80)} (${(event as any).chars || 0} chars)`);
        break;
      case "claims":
        console.log(`${JOB_TAG} [${ts}] 🧩 CLAIMS ${(event as any).status} — count: ${(event as any).count}`);
        break;
      case "scoring":
        console.log(`${JOB_TAG} [${ts}] 📊 SCORING ${(event as any).status}${(event as any).risk !== undefined ? ` — risk: ${(event as any).risk}%` : ""}`);
        break;
      case "error":
        console.error(`${JOB_TAG} [${ts}] ❌ PIPELINE ERROR — ${(event as any).message}`);
        break;
    }

    // Update BullMQ progress (UI update)
    try {
      const current = (job.progress as Record<string, unknown>) || {};
      const steps = [...((current.steps as any[]) || [])];
      const e = event as any;

      if (event.type === "phase") {
        if (e.phase === "planning" && e.status === "done") {
          if (steps[0]) steps[0] = { ...steps[0], status: "done", label: e.detail || "Search planned" };
          if (steps[1]) steps[1] = { ...steps[1], status: "active" };
          await job.updateProgress({ ...current, phase: "searching", steps });
        } else if (e.phase === "extracting" && e.status === "done") {
          if (steps[1]) steps[1] = { ...steps[1], status: "done", label: e.detail || "Articles read" };
          await job.updateProgress({ ...current, phase: "extracting", steps });
        } else if (e.phase === "claims" && e.status === "started") {
          if (steps[2]) steps[2] = { ...steps[2], status: "active" };
          await job.updateProgress({ ...current, phase: "claims", steps });
        } else if (e.phase === "claims" && e.status === "done") {
          if (steps[2]) steps[2] = { ...steps[2], status: "active", label: e.detail || "Claims extracted" };
          await job.updateProgress({ ...current, phase: "claims", steps });
        } else if (e.phase === "embedding") {
          if (steps[2]) steps[2] = { ...steps[2], status: "active", label: e.status === "done" ? (e.detail || "Semantic dedup done") : "Semantic deduplication..." };
          await job.updateProgress({ ...current, phase: "embedding", steps });
        } else if (e.phase === "reranking") {
          if (steps[2]) steps[2] = { ...steps[2], status: "active", label: e.status === "done" ? (e.detail || "Evidence ranked") : "Ranking evidence..." };
          await job.updateProgress({ ...current, phase: "reranking", steps });
        } else if (e.phase === "classification") {
          if (steps[2]) steps[2] = { ...steps[2], status: e.status === "done" ? "done" : "active", label: e.status === "done" ? (e.detail || "Evidence filtered") : "Filtering evidence..." };
          await job.updateProgress({ ...current, phase: "classification", steps });
        } else if (e.phase === "contradictions" && e.status === "done") {
          if (steps[2]) steps[2] = { ...steps[2], status: "active", label: e.detail || "Contradictions checked" };
          await job.updateProgress({ ...current, phase: "contradictions", steps });
        } else if (e.phase === "scoring" && e.status === "started") {
          if (steps[3]) steps[3] = { ...steps[3], status: "active", detail: "Analyzing evidence..." };
          await job.updateProgress({ ...current, phase: "analyzing", steps });
        } else if (e.phase === "reasoning" && e.status === "done") {
          if (steps[3]) steps[3] = { ...steps[3], status: "done" };
          await job.updateProgress({ ...current, phase: "reporting", steps });
        } else if (e.phase === "report" && e.status === "started") {
          if (steps[4]) steps[4] = { ...steps[4], status: "active", detail: "Writing report..." };
          await job.updateProgress({ ...current, phase: "reporting", steps });
        } else if (e.phase === "report" && e.status === "done") {
          if (steps[4]) steps[4] = { ...steps[4], status: "done" };
          await job.updateProgress({ ...current, phase: "saving", steps });
        }
      } else if (event.type === "search") {
        const done = (current.searchesDone as number) || 0;
        const newDone = e.status === "done" ? done + 1 : done;
        if (steps[1]) steps[1] = { ...steps[1], status: "active", label: `Searching (${newDone}/${e.total})` };
        await job.updateProgress({ ...current, phase: "searching", steps, searchesDone: newDone, searchesTotal: e.total, currentQuery: e.query || "" });
      } else if (event.type === "scoring" && e.status === "done" && e.risk !== undefined) {
        if (steps[3]) steps[3] = { ...steps[3], detail: `Risk: ${e.risk}%` };
        await job.updateProgress({ ...current, steps });
      }
    } catch (progressErr) {
      console.warn(`${JOB_TAG} ⚠ Progress update failed:`, (progressErr as Error).message);
    }
  };

  // ── Run the pipeline ────────────────────────────────────────────
  console.log(`${JOB_TAG} ▶ Calling getClaudeAnalysis...`);
  let claudeResult;
  try {
    claudeResult = await withUserLLM(keyFor(String(job.id)), () => getClaudeAnalysis(skills, proficiency, context, onProgress));
  } catch (pipelineError) {
    const msg = (pipelineError as Error).message;
    const stack = (pipelineError as Error).stack;
    console.error(`${JOB_TAG} ❌ PIPELINE CRASHED: ${msg}`);
    console.error(`${JOB_TAG} Stack: ${stack}`);
    throw pipelineError; // Re-throw so BullMQ marks it as failed
  }

  if (!claudeResult) {
    console.error(`${JOB_TAG} ❌ Pipeline returned null — AI analysis failed`);
    throw new Error("AI analysis service returned null. Check pipeline logs above for the failure point.");
  }

  console.log(`${JOB_TAG} ✓ Pipeline complete — risk: ${claudeResult.scores.risk}%, time: ${claudeResult.scores.time}y`);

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
    profileRealism: claudeResult.profileRealism,
    evidenceQuality: claudeResult.evidenceQuality,
    contradictions: claudeResult.contradictions,
  } as Record<string, unknown>;

  // Save to MongoDB
  try {
    console.log(`${JOB_TAG} 💾 Saving to MongoDB...`);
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
        console.log(`${JOB_TAG} ✓ Updated existing result for userId: ${userId}`);
      } else {
        await AnalysisResult.create({ ...result, shareId: result.id, userId });
        console.log(`${JOB_TAG} ✓ Created new result for userId: ${userId}`);
      }
    } else {
      await AnalysisResult.create({ ...result, shareId: result.id });
      console.log(`${JOB_TAG} ✓ Created anonymous result`);
    }
  } catch (dbError) {
    console.error(`${JOB_TAG} ❌ DB save error:`, dbError);
  }

  // Update final progress
  const finalSteps = ((job.progress as any)?.steps || []).map((s: any) => ({ ...s, status: "done" }));
  await job.updateProgress({ phase: "done", steps: finalSteps, searchesDone: 0, searchesTotal: 0, currentQuery: "" });

  console.log(`${JOB_TAG} ✅ JOB COMPLETE`);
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
      duration: 60000,
    },
  });

  worker.on("active", (job) => {
    console.log(`[Worker ${WORKER_ID}] ▶ Job ${job.id} ACTIVE (picked up from queue)`);
  });

  worker.on("completed", (job) => {
    forgetKey(String(job.id));
    console.log(`[Worker ${WORKER_ID}] ✅ Job ${job.id} COMPLETED`);
  });

  worker.on("failed", (job, err) => {
    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) forgetKey(String(job.id));
    console.error(`[Worker ${WORKER_ID}] ❌ Job ${job?.id} FAILED: ${err.message}`);
    console.error(`[Worker ${WORKER_ID}] Stack: ${err.stack}`);
  });

  worker.on("error", (err) => {
    console.error(`[Worker ${WORKER_ID}] ⚠ Worker error:`, err.message, err.stack);
  });

  worker.on("stalled", (jobId) => {
    console.warn(`[Worker ${WORKER_ID}] ⚠ Job ${jobId} STALLED`);
  });

  console.log(`[Worker ${WORKER_ID}] ✓ Listening for jobs on "analysis" queue`);
}

main().catch((err) => {
  console.error("[Worker] ❌ Fatal startup error:", err.message);
  console.error("[Worker] Stack:", err.stack);
  process.exit(1);
});
