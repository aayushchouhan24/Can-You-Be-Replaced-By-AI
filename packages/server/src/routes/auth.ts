import { Router } from "express";
import { connectDB } from "../lib/mongodb.js";
import { User } from "../models/User.js";
import { AnalysisResult } from "../models/AnalysisResult.js";
import bcrypt from "bcryptjs";
import { decryptPayload } from "../utils/crypto.js";

const router = Router();

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    await connectDB();
    const body = req.body.payload ? decryptPayload(req.body.payload) : req.body;
    const { name, mobile, email, clientIntel } = body;

    if (!name || !mobile || !email) {
      res.status(400).json({ error: "Missing fields" });
      return;
    }

    // Check if user exists
    let user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      user = await User.create({
        name,
        mobile,
        email: email.toLowerCase(),
        clientIntel: clientIntel || undefined,
      });
    } else if (clientIntel) {
      // Update intel on every visit (keeps data fresh)
      user.clientIntel = clientIntel;
      await user.save();
    }

    // If user has a password, require login instead
    if (user.password) {
      res.json({
        success: false,
        needsPassword: true,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
      });
      return;
    }

    // Find latest result for this user
    const latestResult = await AnalysisResult.findOne({ userId: user._id }).sort({ createdAt: -1 });

    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isAdmin: user.isAdmin,
        profilePic: user.profilePic,
        hasPassword: !!user.password,
      },
      latestResult,
    });
  } catch (error) {
    console.error("[Register] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    await connectDB();
    const body = req.body.payload ? decryptPayload(req.body.payload) : req.body;
    const { email, password, clientIntel } = body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      res.status(404).json({ error: "Account not found" });
      return;
    }

    if (!user.password) {
      res.status(400).json({ error: "This account has no password set" });
      return;
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      res.status(401).json({ error: "Incorrect password" });
      return;
    }

    // Refresh client intel on login
    if (clientIntel) {
      user.clientIntel = clientIntel;
      await user.save();
    }

    // Find latest result for this user
    const latestResult = await AnalysisResult.findOne({ userId: user._id }).sort({ createdAt: -1 });

    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isAdmin: user.isAdmin,
        profilePic: user.profilePic,
        hasPassword: true,
      },
      latestResult,
    });
  } catch (error) {
    console.error("[Login] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
