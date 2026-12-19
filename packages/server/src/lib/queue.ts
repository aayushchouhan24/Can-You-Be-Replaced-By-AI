import { Queue } from "bullmq";
import IORedis from "ioredis";
import { config } from "./config.js";

// Shared Redis connection for the queue
export const redisConnection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null, // Required by BullMQ
});

// The analysis job queue
export const analysisQueue = new Queue("analysis", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: { age: 86400 },  // Keep completed jobs for 24h
    removeOnFail: { age: 86400 },      // Keep failed jobs for 24h
  },
});

// Helper to add a job with priority
export async function addAnalysisJob(data: {
  skills: string[];
  proficiency: Record<string, number>;
  context: Record<string, unknown>;
  userId?: string;
}, jobId?: string) {
  const job = await analysisQueue.add("analyze", data, {
    jobId,
    priority: data.skills.length > 20 ? 2 : 1, // More skills = slightly lower priority (takes longer)
  });
  return job.id!;
}
