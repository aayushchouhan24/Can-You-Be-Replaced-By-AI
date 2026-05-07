import { Router } from "express";
import { connectDB } from "../lib/mongodb.js";
import { User } from "../models/User.js";
import { AnalysisResult } from "../models/AnalysisResult.js";

const router = Router();

// GET /api/admin/stats
router.get("/stats", async (_req, res) => {
  try {
    await connectDB();

    const totalUsers = await User.countDocuments();
    const totalScans = await AnalysisResult.countDocuments();

    // Average risk
    const riskStats = await AnalysisResult.aggregate([
      { $group: { _id: null, avgRisk: { $avg: "$risk" } } },
    ]);
    const avgRisk = riskStats[0]?.avgRisk || 0;

    // Recent scans
    const recentScans = await AnalysisResult.find()
      .sort({ createdAt: -1 })
      .limit(15)
      .populate("userId", "name email mobile")
      .select("skills risk riskLevel createdAt userId");

    // Most common skills
    const skillStats = await AnalysisResult.aggregate([
      { $unwind: "$skills" },
      { $group: { _id: "$skills", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    res.json({
      totalUsers,
      totalScans,
      avgRisk: Math.round(avgRisk),
      recentScans,
      topSkills: skillStats.map((s) => ({ name: s._id, count: s.count })),
    });
  } catch (error) {
    console.error("[Stats] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
