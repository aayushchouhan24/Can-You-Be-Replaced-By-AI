import { Queue, QueueEvents } from "bullmq";
import { getRedisClient } from "../lib/redis.js";
import type { AnalyzeJobInput, AnalyzeJobResult } from "./types.js";
import { ANALYZE_QUEUE_NAME } from "./types.js";

const connection = getRedisClient();

export const analyzeQueue = new Queue<AnalyzeJobInput, AnalyzeJobResult>(ANALYZE_QUEUE_NAME, {
  connection,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: { age: 3600 },
    removeOnFail: { age: 24 * 3600 },
  },
});

export const analyzeQueueEvents = new QueueEvents(ANALYZE_QUEUE_NAME, { connection });
