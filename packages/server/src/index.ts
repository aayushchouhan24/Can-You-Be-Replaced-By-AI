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
import jobsRoutes from "./routes/jobs.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ──
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3001",
  "https://skills.aayushchouhan.in",
];
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (server-to-server, curl, etc.)
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, true); // Allow all in early stage, tighten later
    }
  },
  credentials: true,
}));
app.use(express.json({ limit: "10mb" }));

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
if (process.env.NODE_ENV === "production") {
  const clientDist = path.join(__dirname, "../../client/dist");
  app.use(express.static(clientDist));
  app.get("/{*path}", (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// ── Start ──
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

export default app;
