import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { AnalysisResult } from "@/lib/models/AnalysisResult";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    await connectDB();
    const latestResult = await AnalysisResult.findOne({ userId }).sort({ createdAt: -1 });

    return NextResponse.json({ latestResult });
  } catch (error) {
    console.error("[User Result] Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
