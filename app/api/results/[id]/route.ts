import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { AnalysisResult, type IAnalysisResult } from "@/lib/models/AnalysisResult";
import "@/lib/models/User"; // Register User schema for populate

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    await connectDB();
    const result = await AnalysisResult.findOne({ shareId: id })
      .populate("userId", "name email profilePic")
      .lean() as (IAnalysisResult & { userId?: { name: string; email: string; profilePic?: string } }) | null;

    if (!result) {
      return NextResponse.json(
        { error: "Result not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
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
      user: result.userId ? {
        name: (result.userId as unknown as { name: string }).name,
        profilePic: (result.userId as unknown as { profilePic?: string }).profilePic,
      } : null,
    });
  } catch (error) {
    console.error("Get result error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
