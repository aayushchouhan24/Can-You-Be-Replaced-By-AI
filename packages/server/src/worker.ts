import { Worker } from "bullmq";
import crypto from "crypto";
import { getClaudeAnalysis } from "./lib/bedrock.js";
import { disconnectBrowser } from "./lib/browser-search.js";
import { getRedisConnectionOptions } from "./lib/redis.js";
import { AnalyzeInputSchema, sanitizeAbout, saveAnalysisResult, storeCachedAnalysis } from "./lib/analysis-service.js";
import { ANALYZE_QUEUE_NAME, type AnalyzeJobInput, type AnalyzeJobResult } from "./queue/types.js";

const worker = new Worker<AnalyzeJobInput, AnalyzeJobResult>(
  ANALYZE_QUEUE_NAME,
  async (job) => {
    const jobData = job.data as AnalyzeJobInput;
    const input = AnalyzeInputSchema.parse(jobData);
    const cacheKey = jobData.cacheKey;
    const sanitizedContext = {
      ...input.context,
      about: sanitizeAbout(input.context.about),
    };

    const onProgress = async (event: unknown) => {
      await job.updateProgress(event as never);
    };

    const claudeResult = await getClaudeAnalysis(
      input.skills,
      input.proficiency,
      sanitizedContext,
      onProgress
    );

    if (!claudeResult) {
      throw new Error("AI analysis service is temporarily unavailable.");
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

    await saveAnalysisResult(result, input.userId);
    await storeCachedAnalysis(cacheKey, result);

    return { result };
  },
  {
    connection: getRedisConnectionOptions(),
    concurrency: 2,
  }
);

worker.on("completed", (job) => {
  console.log(`[Worker] ✓ completed ${job.id}`);
});

worker.on("failed", (job, error) => {
  console.error(`[Worker] ✗ failed ${job?.id}`, error);
});

process.on("SIGTERM", async () => {
  await disconnectBrowser();
  await worker.close();
  process.exit(0);
});
