import "dotenv/config";
import { initLogSystem } from "./lib/logger.js";
import * as Sentry from "@sentry/node";

import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/auth.js";
import analyzeRoutes from "./routes/analyze.js";
import adminRoutes from "./routes/admin.js";
import resultsRoutes from "./routes/results.js";
import userRoutes from "./routes/user.js";
import jobsRoutes from "./routes/jobs.js";
import { config } from "./lib/config.js";
import { seedModelsFromEnv } from "./lib/model-registry.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// ── Trust Proxy (required for X-Forwarded-For) ──
app.set("trust proxy", 1);

// ── Middleware ──
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3001",
  "https://skills.aayushchouhan.in",
  "https://api.skills.aayushchouhan.in",
];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else if (config.isProd) {
      // Strict in production — reject unknown origins
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    } else {
      // Permissive in dev for tooling (Postman, etc.)
      callback(null, true);
    }
  },
  credentials: true,
}));
app.use(express.json({ limit: "10mb" }));

// ── Rate Limiting (prod only) ──
if (config.isProd) {
  // General API: 60 req/min per IP
  const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please slow down." },
  });

  // Analyze: 3 per day per IP
  const analyzeLimiter = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,
    max: 3,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "RATE_LIMIT_DAILY", message: "You've used all 3 free analyses for today. Come back tomorrow!" },
  });

  // Auth: stricter limits to prevent brute-force / account farming
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many login attempts. Please wait 15 minutes." },
  });
  const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 8,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many registration attempts. Please wait 15 minutes." },
  });

  app.use("/api", generalLimiter);
  app.use("/api/analyze", analyzeLimiter);
  app.use("/api/auth/login", loginLimiter);
  app.use("/api/auth/register", registerLimiter);
}

// ── API Routes ──
app.use("/api/auth", authRoutes);
app.use("/api/analyze", analyzeRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/results", resultsRoutes);
app.use("/api/user", userRoutes);
app.use("/api/jobs", jobsRoutes);

// ── Health Check (for ALB / ECS) ──
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

// ── Production: Serve Vite build (local only — CloudFront serves in AWS) ──
if (process.env.NODE_ENV === "production" && process.env.SERVE_STATIC_CLIENT === "true") {
  const clientDist = path.join(__dirname, "../../client/dist");
  app.use(express.static(clientDist));
  app.get("/{*splat}", (_req, res) => { // Express 5 syntax for "every other path"
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// ── Sentry error handler — must be after all routes ──
Sentry.setupExpressErrorHandler(app);

// ── Start ──
app.listen(PORT, async () => {
  // Init log system FIRST — subscribe mode (aggregates worker logs too)
  await initLogSystem("server", { subscribe: true });
  console.log(`Server running on http://localhost:${PORT}`);
  // Seed model registry from env on first boot
  seedModelsFromEnv().catch(e => console.error("[Seed] Failed:", e));
  // Single-container hosting: run the job worker in this process (it must share memory with the user-key store).
  if (process.env.INLINE_WORKER === "true") await import("./worker.js");
});

export default app;
