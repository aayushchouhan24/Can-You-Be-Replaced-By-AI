import { Router, type Response, type Request } from "express";
import { authMiddleware } from "../middleware/auth.js";
import { analyzeQueue, analyzeQueueEvents } from "../queue/analyze-queue.js";
import type { AnalyzeProgressEvent } from "../queue/types.js";
import {
  AnalyzeInputSchema,
  getCacheKey,
  getCachedAnalysis,
  sanitizeAbout,
} from "../lib/analysis-service.js";

const router = Router();

function writeSse(res: Response, event: AnalyzeProgressEvent) {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

router.post("/", authMiddleware, async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    res.status(401).json({ error: "User ID not found in token" });
    return;
  }

  const parseResult = AnalyzeInputSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid input", details: parseResult.error.flatten() });
    return;
  }

  const input = parseResult.data;
  const normalizedInput = {
    ...input,
    context: {
      ...input.context,
      about: sanitizeAbout(input.context.about),
    },
  };
  // Include userId in cache key to isolate cached results per user
  const cacheKey = `${userId}:${getCacheKey(normalizedInput)}`;
  // BullMQ job IDs cannot contain ":", so use a sanitized version
  const jobId = cacheKey.replace(/:/g, "_");

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const heartbeat = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      // ignore closed stream
    }
  }, 15000);

  const cleanup = () => {
    clearInterval(heartbeat);
    analyzeQueueEvents.removeListener("progress", onProgress);
    req.off("close", cleanup);
  };

  const onProgress = ({ jobId: progressJobId, data }: { jobId: string; data: unknown }) => {
    if (progressJobId !== jobId) return;
    try {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    } catch {
      cleanup();
    }
  };

  analyzeQueueEvents.on("progress", onProgress);
  req.on("close", cleanup);

  const cached = await getCachedAnalysis(cacheKey);
  if (cached) {
    writeSse(res, { type: "cached" });
    writeSse(res, { type: "result", data: cached });
    res.end();
    cleanup();
    return;
  }

  try {
    const job = await analyzeQueue.add(
      "analyze",
      {
        userId,
        ...normalizedInput,
        cacheKey,
      },
      { jobId }
    );

    writeSse(res, { type: "queued", jobId: job.id || jobId });

    const finished = await job.waitUntilFinished(analyzeQueueEvents);
    writeSse(res, { type: "result", data: finished.result });
    res.end();
  } catch (error) {
    console.error("[Analyze] Queue error:", error);
    writeSse(res, { type: "error", message: "Failed to queue analysis" });
    res.end();
  } finally {
    cleanup();
  }
});

export default router;
