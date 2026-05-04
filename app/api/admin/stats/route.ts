import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/lib/models/User";
import { AnalysisResult } from "@/lib/models/AnalysisResult";

export async function GET() {
  try {
    await connectDB();

    const totalUsers = await User.countDocuments();
    const totalScans = await AnalysisResult.countDocuments();
    
    // Average risk
    const riskStats = await AnalysisResult.aggregate([
      { $group: { _id: null, avgRisk: { $avg: "$risk" } } }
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
      { $limit: 5 }
    ]);

    return NextResponse.json({
      totalUsers,
      totalScans,
      avgRisk: Math.round(avgRisk),
      recentScans,
      topSkills: skillStats.map(s => ({ name: s._id, count: s.count }))
    });
  } catch (error) {
    console.error("[Stats] Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
