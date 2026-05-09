import { Router } from "express";
import { analysisQueue } from "../lib/queue.js";

const router = Router();

// GET /api/jobs/:id — poll for job status from BullMQ
router.get("/:id", async (req, res) => {
  try {
    const job = await analysisQueue.getJob(req.params.id);
    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return;
    }

    const state = await job.getState();
    const progress = (job.progress as Record<string, unknown>) || {};

    res.json({
      id: job.id,
      status: state === "active" ? "processing" : state,
      progress,
      result: job.returnvalue || null,
      error: job.failedReason || null,
      createdAt: job.timestamp,
      processedAt: job.processedOn || null,
      completedAt: job.finishedOn || null,
    });
  } catch (error) {
    console.error("[Jobs] Error:", error);
    res.status(500).json({ error: "Failed to fetch job status" });
  }
});

export default router;
