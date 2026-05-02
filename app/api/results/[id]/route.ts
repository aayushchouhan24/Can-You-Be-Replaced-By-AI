import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { AnalysisResult, type IAnalysisResult } from "@/lib/models/AnalysisResult";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    await connectDB();
    const result = await AnalysisResult.findOne({ shareId: id }).lean() as IAnalysisResult | null;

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
      id: result.shareId,
      analyzedAt: result.createdAt,
      skills: result.skills,
      proficiency: result.proficiency,
      context: result.context,
    });
  } catch (error) {
    console.error("Get result error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
