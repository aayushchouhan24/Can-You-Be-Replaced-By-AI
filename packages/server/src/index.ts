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
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// ── API Routes ──
app.use("/api/auth", authRoutes);
app.use("/api/analyze", analyzeRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/results", resultsRoutes);
app.use("/api/user", userRoutes);
app.use("/api/jobs", jobsRoutes);

// ── Production: Serve Vite build ──
if (process.env.NODE_ENV === "production") {
  const clientDist = path.join(__dirname, "../../client/dist");
  app.use(express.static(clientDist));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// ── Start ──
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

export default app;
