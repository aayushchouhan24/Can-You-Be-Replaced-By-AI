import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import authRoutes from "./routes/auth.js";
import analyzeRoutes from "./routes/analyze.js";
import adminRoutes from "./routes/admin.js";
import resultsRoutes from "./routes/results.js";
import userRoutes from "./routes/user.js";
import { config } from "./lib/config.js";
import { closeRedis } from "./lib/redis.js";
import { analyzeQueue, analyzeQueueEvents } from "./queue/analyze-queue.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
const requestCounts = new Map<string, { count: number; expiresAt: number }>();

const allowedOrigins = config.http.allowedOrigins
  ? config.http.allowedOrigins.split(",").map((origin) => origin.trim()).filter(Boolean)
  : [];

// ── Middleware ──
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(cors({
  origin: allowedOrigins.length > 0 ? allowedOrigins : true,
  credentials: true,
}));
app.use((req, res, next) => {
  if (!req.path.startsWith("/api/analyze")) {
    next();
    return;
  }

  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const entry = requestCounts.get(ip);
  if (!entry || entry.expiresAt <= now) {
    requestCounts.set(ip, { count: 1, expiresAt: now + 60_000 });
    next();
    return;
  }

  entry.count += 1;
  if (entry.count > 30) {
    res.status(429).json({ error: "Too many requests" });
    return;
  }

  next();
});
app.use(express.json({ limit: "10mb" }));

app.get("/healthz", (_req, res) => {
  res.json({ ok: true, service: "api", uptime: process.uptime() });
});

app.get("/readyz", (_req, res) => {
  res.json({ ok: true });
});

// ── API Routes ──
app.use("/api/auth", authRoutes);
app.use("/api/analyze", analyzeRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/results", resultsRoutes);
app.use("/api/user", userRoutes);

// ── Production: Serve Vite build ──
if (process.env.NODE_ENV === "production" && process.env.SERVE_CLIENT_DIST !== "false") {
  const clientDist = path.join(__dirname, "../../client/dist");
  app.use(express.static(clientDist));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// ── Start ──
const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

server.keepAliveTimeout = 75_000;
server.headersTimeout = 90_000;
server.requestTimeout = 0;

async function shutdown(signal: string) {
  console.log(`[Shutdown] ${signal} received`);
  server.close(async () => {
    await analyzeQueueEvents.close();
    await analyzeQueue.close();
    await closeRedis();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

export default app;
