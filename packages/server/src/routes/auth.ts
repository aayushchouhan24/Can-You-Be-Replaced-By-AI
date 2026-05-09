import { Router } from "express";
import bcrypt from "bcryptjs";
import { connectDB } from "../lib/mongodb.js";
import { User } from "../models/User.js";
import { AnalysisResult } from "../models/AnalysisResult.js";
import { extractToken, verifyRefreshToken } from "../lib/jwt.js";
import {
  buildAuthUserSnapshot,
  getRefreshCookieName,
  issueAuthSession,
  revokeAuthSession,
  rotateAuthSession,
} from "../lib/auth-session.js";

const router = Router();

function getCookieValue(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map((part) => part.trim());
  const match = parts.find((part) => part.startsWith(`${name}=`));
  if (!match) return null;
  return decodeURIComponent(match.slice(name.length + 1));
}

async function attachSession(
  res: Parameters<typeof router.post>[1] extends (...args: infer P) => unknown ? P[1] : never,
  user: { _id: { toString(): string } | string; email: string; isAdmin: boolean }
) {
  const { accessToken } = await issueAuthSession(res, user);
  return accessToken;
}

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    await connectDB();
    const { name, mobile, email } = req.body;

    if (!name || !mobile || !email) {
      res.status(400).json({ error: "Missing fields" });
      return;
    }

    let user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      user = await User.create({
        name,
        mobile,
        email: email.toLowerCase(),
      });
    }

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

    const latestResult = await AnalysisResult.findOne({ userId: user._id }).sort({ createdAt: -1 });
    const token = await attachSession(res, user);

    res.json({
      success: true,
      token,
      user: buildAuthUserSnapshot(user),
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
    const { email, password } = req.body;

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

    const latestResult = await AnalysisResult.findOne({ userId: user._id }).sort({ createdAt: -1 });
    const token = await attachSession(res, user);

    res.json({
      success: true,
      token,
      user: buildAuthUserSnapshot(user),
      latestResult,
    });
  } catch (error) {
    console.error("[Login] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// POST /api/auth/set-password
router.post("/set-password", async (req, res) => {
  try {
    await connectDB();
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters" });
      return;
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      res.status(404).json({ error: "Account not found" });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    user.password = hashedPassword;
    await user.save();

    const token = await attachSession(res, user);

    res.json({
      success: true,
      token,
      user: buildAuthUserSnapshot(user),
    });
  } catch (error) {
    console.error("[SetPassword] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET /api/auth/verify
router.get("/verify", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractToken(authHeader);
    if (!token) {
      res.status(401).json({ error: "Missing authorization header" });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    console.error("[Verify] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// POST /api/auth/refresh
router.post("/refresh", async (req, res) => {
  try {
    await connectDB();
    const refreshCookie = getCookieValue(req.headers.cookie, getRefreshCookieName());
    if (!refreshCookie) {
      res.status(401).json({ error: "Missing refresh token" });
      return;
    }

    const refreshPayload = verifyRefreshToken(refreshCookie);
    if (!refreshPayload) {
      res.status(401).json({ error: "Invalid refresh token" });
      return;
    }

    const rotated = await rotateAuthSession(refreshPayload, res);
    if (!rotated) {
      res.status(401).json({ error: "Refresh session expired" });
      return;
    }

    const user = await User.findOne({ email: refreshPayload.email.toLowerCase() });
    if (!user) {
      res.status(404).json({ error: "Account not found" });
      return;
    }

    res.json({
      success: true,
      token: rotated.accessToken,
      user: buildAuthUserSnapshot(user),
    });
  } catch (error) {
    console.error("[Refresh] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// POST /api/auth/logout
router.post("/logout", async (req, res) => {
  try {
    const token = extractToken(req.headers.authorization);
    const refreshCookie = getCookieValue(req.headers.cookie, getRefreshCookieName());
    await revokeAuthSession(token || undefined, refreshCookie || undefined, res);
    res.json({ success: true });
  } catch (error) {
    console.error("[Logout] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
