import { Router } from "express";
import { connectDB } from "../lib/mongodb.js";
import { AnalysisResult, type IAnalysisResult } from "../models/AnalysisResult.js";
import "../models/User.js"; // Register User schema for populate

const router = Router();

// GET /api/results/:id
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    await connectDB();
    const result = (await AnalysisResult.findOne({ shareId: id })
      .populate("userId", "name email profilePic")
      .lean()) as
      | (IAnalysisResult & {
          userId?: { name: string; email: string; profilePic?: string };
        })
      | null;

    if (!result) {
      res.status(404).json({ error: "Result not found" });
      return;
    }

    res.json({
      risk: result.risk,
      time: result.time,
      uncertainty: result.uncertainty,
      confidence: result.confidence,
      trend: result.trend,
      riskLevel: result.riskLevel,
      components: result.components,
      summary: result.summary,
      reasons: result.reasons,
      actions: result.actions,
      news: result.news || [],
      id: result.shareId,
      analyzedAt: result.createdAt,
      skills: result.skills,
      proficiency: result.proficiency,
      context: result.context,
      user: result.userId
        ? {
            name: (result.userId as unknown as { name: string }).name,
            profilePic: (result.userId as unknown as { profilePic?: string }).profilePic,
          }
        : null,
    });
  } catch (error) {
    console.error("Get result error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
