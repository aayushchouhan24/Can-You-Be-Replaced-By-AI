import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/lib/models/User";
import { AnalysisResult } from "@/lib/models/AnalysisResult";

export async function POST(req: Request) {
  try {
    await connectDB();
    const { name, mobile, email } = await req.json();

    if (!name || !mobile || !email) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    // Check if user exists
    let user = await User.findOne({ email: email.toLowerCase() });
    
    if (!user) {
      user = await User.create({
        name,
        mobile,
        email: email.toLowerCase(),
      });
    }

    // If user has a password, require login instead
    if (user.password) {
      return NextResponse.json({ 
        success: false,
        needsPassword: true,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        }
      });
    }

    // Find latest result for this user
    const latestResult = await AnalysisResult.findOne({ userId: user._id }).sort({ createdAt: -1 });

    return NextResponse.json({ 
      success: true, 
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isAdmin: user.isAdmin,
        profilePic: user.profilePic,
        hasPassword: !!user.password,
      },
      latestResult
    });
  } catch (error) {
    console.error("[Register] Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
