import { Router } from "express";
import { connectDB } from "../lib/mongodb.js";
import { User } from "../models/User.js";
import { AnalysisResult } from "../models/AnalysisResult.js";
import { CloudWatchLogs, type OutputLogEvent } from "@aws-sdk/client-cloudwatch-logs";
import { config } from "../lib/config.js";
import { adminOnly } from "../middleware/auth.js";

const router = Router();
router.use(adminOnly); // All admin routes require X-Admin-Key

// ── Stats ──────────────────────────────────────────────────────
router.get("/stats", async (_req, res) => {
  try {
    await connectDB();

    const [totalUsers, totalScans, riskStats, recentScans, skillStats] = await Promise.all([
      User.countDocuments(),
      AnalysisResult.countDocuments(),
      AnalysisResult.aggregate([{ $group: { _id: null, avgRisk: { $avg: "$risk" } } }]),
      AnalysisResult.find()
        .sort({ createdAt: -1 })
        .limit(20)
        .populate("userId", "name email mobile profilePic")
        .select("skills risk riskLevel createdAt userId shareId"),
      AnalysisResult.aggregate([
        { $unwind: "$skills" },
        { $group: { _id: "$skills", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    ]);

    res.json({
      totalUsers,
      totalScans,
      avgRisk: Math.round(riskStats[0]?.avgRisk || 0),
      recentScans,
      topSkills: skillStats.map((s) => ({ name: s._id, count: s.count })),
    });
  } catch (error) {
    console.error("[Stats] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// ── All Users with their top skills + latest result ─────────────
router.get("/users", async (_req, res) => {
  try {
    await connectDB();

    const users = await User.find().sort({ createdAt: -1 }).select("name email mobile profilePic isAdmin createdAt");

    // Get latest result for each user
    const userIds = users.map((u) => u._id);
    const results = await AnalysisResult.aggregate([
      { $match: { userId: { $in: userIds } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$userId",
          shareId: { $first: "$shareId" },
          risk: { $first: "$risk" },
          riskLevel: { $first: "$riskLevel" },
          skills: { $first: "$skills" },
          createdAt: { $first: "$createdAt" },
        },
      },
    ]);

    const resultMap = new Map(results.map((r) => [r._id.toString(), r]));

    const usersWithData = users.map((u) => {
      const r = resultMap.get(u._id.toString());
      return {
        id: u._id,
        name: u.name,
        email: u.email,
        mobile: u.mobile,
        profilePic: u.profilePic,
        isAdmin: u.isAdmin,
        createdAt: u.createdAt,
        latestResult: r
          ? { shareId: r.shareId, risk: r.risk, riskLevel: r.riskLevel, skills: r.skills, createdAt: r.createdAt }
          : null,
      };
    });

    res.json(usersWithData);
  } catch (error) {
    console.error("[Users] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// ── Live logs from CloudWatch ────────────────────────────────────
router.get("/logs", async (req, res) => {
  try {
    const isProd = process.env.NODE_ENV === "production";
    const logGroupName = (req.query.group as string) || "/ecs/cybrba-api";
    const limit = Math.min(parseInt(req.query.limit as string) || 100, 500);

    if (!isProd) {
      // In dev, stream from in-process console capture
      res.json({
        events: [
          { timestamp: Date.now(), message: "[Dev Mode] Live logs only available in production (CloudWatch)" },
        ],
      });
      return;
    }

    const cwl = new CloudWatchLogs({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    // Get latest log stream
    const streamsResp = await cwl.describeLogStreams({
      logGroupName,
      orderBy: "LastEventTime",
      descending: true,
      limit: 1,
    });

    const streamName = streamsResp.logStreams?.[0]?.logStreamName;
    if (!streamName) {
      res.json({ events: [] });
      return;
    }

    const since = req.query.since ? parseInt(req.query.since as string) : Date.now() - 5 * 60 * 1000;

    const logsResp = await cwl.getLogEvents({
      logGroupName,
      logStreamName: streamName,
      startTime: since,
      limit,
    });

    const events = (logsResp.events || []).map((e: OutputLogEvent) => ({
      timestamp: e.timestamp,
      message: e.message?.replace(/[\u0000-\u001F\u007F-\u009F]/g, " ").trim(),
    }));

    res.json({ events, streamName, nextToken: logsResp.nextForwardToken });
  } catch (error) {
    console.error("[Logs] Error:", error);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

export default router;
