import { Router } from "express";
import { connectDB } from "../lib/mongodb.js";
import { User } from "../models/User.js";
import { AnalysisResult } from "../models/AnalysisResult.js";
import { CloudWatchLogs, type OutputLogEvent } from "@aws-sdk/client-cloudwatch-logs";
import { config } from "../lib/config.js";
import { adminOnly } from "../middleware/auth.js";
import { getLogBuffer, clearLogBuffer, subscribeSSE, type LogEntry } from "../lib/logger.js";

const router = Router();
router.use(adminOnly); // All admin routes require X-Admin-Key

// ── Stats ──────────────────────────────────────────────────────
router.get("/stats", async (_req, res) => {
  try {
    await connectDB();

    const [totalUsers, totalScans, riskStats, recentScans, skillStats] = await Promise.all([
      User.countDocuments(),
      AnalysisResult.countDocuments(),
      AnalysisResult.aggregate([{ $group: { _id: null, avgRisk: { $avg: "$risk" } } }]),
      AnalysisResult.find()
        .sort({ createdAt: -1 })
        .limit(20)
        .populate("userId", "name email mobile profilePic")
        .select("skills risk riskLevel createdAt userId shareId"),
      AnalysisResult.aggregate([
        { $unwind: "$skills" },
        { $group: { _id: "$skills", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    ]);

    res.json({
      totalUsers,
      totalScans,
      avgRisk: Math.round(riskStats[0]?.avgRisk || 0),
      recentScans,
      topSkills: skillStats.map((s) => ({ name: s._id, count: s.count })),
    });
  } catch (error) {
    console.error("[Stats] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// ── All Users with their top skills + latest result ─────────────
router.get("/users", async (_req, res) => {
  try {
    await connectDB();

    const users = await User.find().sort({ createdAt: -1 }).select("name email mobile profilePic isAdmin createdAt");

    // Get latest result for each user
    const userIds = users.map((u) => u._id);
    const results = await AnalysisResult.aggregate([
      { $match: { userId: { $in: userIds } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$userId",
          shareId: { $first: "$shareId" },
          risk: { $first: "$risk" },
          riskLevel: { $first: "$riskLevel" },
          skills: { $first: "$skills" },
          createdAt: { $first: "$createdAt" },
        },
      },
    ]);

    const resultMap = new Map(results.map((r) => [r._id.toString(), r]));

    const usersWithData = users.map((u) => {
      const r = resultMap.get(u._id.toString());
      return {
        id: u._id,
        name: u.name,
        email: u.email,
        mobile: u.mobile,
        profilePic: u.profilePic,
        isAdmin: u.isAdmin,
        createdAt: u.createdAt,
        latestResult: r
          ? { shareId: r.shareId, risk: r.risk, riskLevel: r.riskLevel, skills: r.skills, createdAt: r.createdAt }
          : null,
      };
    });

    res.json(usersWithData);
  } catch (error) {
    console.error("[Users] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// ── Single user detail (includes clientIntel) ────────────────────
router.get("/users/:id", async (req, res) => {
  try {
    await connectDB();
    const user = await User.findById(req.params.id).select("-password").lean();
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const results = await AnalysisResult.find({ userId: req.params.id })
      .sort({ createdAt: -1 })
      .limit(10)
      .select("shareId risk riskLevel skills context createdAt analyzedAt")
      .lean();

    res.json({ user, results });
  } catch (error) {
    console.error("[User Detail] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});


// ── Live logs from CloudWatch (prod) / ring buffer (dev) ────────
// ── GET /logs — fetch stored logs (initial load + polling fallback) ──
router.get("/logs", async (req, res) => {
  try {
    const isProd = process.env.NODE_ENV === "production";
    const limit = Math.min(parseInt(req.query.limit as string) || 300, 500);

    if (!isProd) {
      const since = req.query.since ? parseInt(req.query.since as string) : 0;
      const buffer = getLogBuffer();
      const events = since
        ? buffer.filter((e) => e.timestamp > since).slice(-limit)
        : buffer.slice(-limit);
      res.json({ events, source: "redis-buffer", total: buffer.length });
      return;
    }

    // Production: CloudWatch
    const logGroupName = (req.query.group as string) || "/ecs/cybrba-api";
    const cwl = new CloudWatchLogs({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    const streamsResp = await cwl.describeLogStreams({
      logGroupName,
      orderBy: "LastEventTime",
      descending: true,
      limit: 1,
    });

    const streamName = streamsResp.logStreams?.[0]?.logStreamName;
    if (!streamName) { res.json({ events: [] }); return; }

    const since = req.query.since ? parseInt(req.query.since as string) : Date.now() - 5 * 60 * 1000;

    const logsResp = await cwl.getLogEvents({
      logGroupName,
      logStreamName: streamName,
      startTime: since,
      limit,
    });

    const events = (logsResp.events || []).map((e: OutputLogEvent) => ({
      timestamp: e.timestamp,
      level: "info" as const,
      source: "cloudwatch",
      message: e.message?.replace(/[\u0000-\u001F\u007F-\u009F]/g, " ").trim() || "",
    }));

    res.json({ events, streamName });
  } catch (error) {
    console.error("[Logs] Error:", error);
    res.status(500).json({ error: "Failed to fetch logs" });
  }
});

// ── GET /logs/stream — SSE real-time log stream ──────────────────
router.get("/logs/stream", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  // Send existing buffer as initial burst
  const buffer = getLogBuffer();
  for (const entry of buffer.slice(-100)) {
    res.write(`data: ${JSON.stringify(entry)}\n\n`);
  }

  // Subscribe to new logs
  const unsubscribe = subscribeSSE((entry: LogEntry) => {
    try {
      res.write(`data: ${JSON.stringify(entry)}\n\n`);
    } catch {
      unsubscribe();
    }
  });

  // Heartbeat to keep connection alive
  const heartbeat = setInterval(() => {
    try { res.write(": heartbeat\n\n"); } catch { clearInterval(heartbeat); }
  }, 15000);

  req.on("close", () => {
    unsubscribe();
    clearInterval(heartbeat);
  });
});

// ── DELETE /logs — clear log buffer ──────────────────────────────
router.delete("/logs", (_req, res) => {
  clearLogBuffer();
  res.json({ ok: true, message: "Log buffer cleared" });
});

// ── AI Model Registry — CRUD ─────────────────────────────────────
import {
  getAllModels, getAllRankings, addModel, removeModel, toggleModel, reorderModels, getEnabledModels, clearAllModels, editModel
} from "../lib/model-registry.js";

// GET /api/admin/models — full list (all, not just enabled) for admin UI
router.get("/models", async (_req, res) => {
  try {
    const models = await getAllModels();
    res.json({ models });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// GET /api/admin/rankings — get ordered model lists per type
router.get("/rankings", async (_req, res) => {
  try {
    const rankings = await getAllRankings();
    res.json({ rankings });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// POST /api/admin/models — add a new model
router.post("/models", async (req, res) => {
  try {
    const { modelId, label, type, types } = req.body as { modelId?: string; label?: string; type?: any; types?: any };
    if (!modelId?.trim()) { res.status(400).json({ error: "modelId is required" }); return; }
    
    // Support both 'type' (legacy) and 'types' (new)
    const raw = types ?? type;
    let typeArray = ["reasoning"];
    if (Array.isArray(raw)) typeArray = raw;
    else if (typeof raw === "string") typeArray = [raw];
    
    await addModel(modelId.trim(), label, typeArray as any);
    res.json({ ok: true });
  } catch (e: any) {
    const msg = e.code === 11000 ? "Model ID already exists" : (e as Error).message;
    res.status(400).json({ error: msg });
  }
});

// PUT /api/admin/models/reorder — MUST be before /:modelId to avoid Express matching 'reorder' as a modelId
router.put("/models/reorder", async (req, res) => {
  try {
    const { orderedIds, type } = req.body as { orderedIds: string[], type: string };
    if (!Array.isArray(orderedIds)) { res.status(400).json({ error: "orderedIds must be array" }); return; }
    if (!type) { res.status(400).json({ error: "type is required" }); return; }
    console.log(`[Admin] Reorder ${type}: [${orderedIds.map(id => id.substring(0, 30)).join(', ')}]`);
    await reorderModels(type, orderedIds);
    console.log(`[Admin] ✓ Reorder ${type} saved`);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// PUT /api/admin/models/:modelId — edit a model (MUST be after /reorder)
router.put("/models/:modelId", async (req, res) => {
  try {
    const { label, type, types } = req.body as { label: string, type?: string[], types?: string[] };
    // Support both 'type' (legacy) and 'types' (new)
    const finalTypes = (types ?? type ?? []) as any;
    await editModel(decodeURIComponent(req.params.modelId), label, finalTypes);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// DELETE /api/admin/models — remove ALL
router.delete("/models", async (_req, res) => {
  try {
    await clearAllModels();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// DELETE /api/admin/models/:modelId — remove
router.delete("/models/:modelId", async (req, res) => {
  try {
    await removeModel(decodeURIComponent(req.params.modelId));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// PATCH /api/admin/models/:modelId — enable/disable
router.patch("/models/:modelId", async (req, res) => {
  try {
    const { enabled } = req.body as { enabled: boolean };
    await toggleModel(decodeURIComponent(req.params.modelId), enabled);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});


router.post("/models/ping", async (req, res) => {
  try {
    const { modelId } = req.body as { modelId?: string };
    if (!modelId?.trim()) { res.status(400).json({ error: "modelId is required" }); return; }

    const { BedrockRuntimeClient, ConverseCommand, InvokeModelCommand } = await import("@aws-sdk/client-bedrock-runtime");
    const { BedrockModel } = await import("../models/BedrockModel.js");
    
    const client = new BedrockRuntimeClient({
      region: config.aws.region,
      credentials: { accessKeyId: config.aws.accessKeyId, secretAccessKey: config.aws.secretAccessKey },
    });

    const start = Date.now();
    
    // Check registry for role
    await connectDB();
    const doc: any = await BedrockModel.findOne({ modelId: modelId.trim() }).lean();
    const types: string[] = doc?.type || ["reasoning"];

    try {
      if (types.includes("embedding")) {
        // Basic ping payload for embedding models
        const body = modelId.includes("cohere") 
          ? { texts: ["ping"], input_type: "search_document" } 
          : { inputText: "ping" };
          
        await client.send(new InvokeModelCommand({
          modelId: modelId.trim(),
          contentType: "application/json",
          accept: "application/json",
          body: JSON.stringify(body)
        }));
      } else {
        // Reasoning ping
        await client.send(new ConverseCommand({
          modelId: modelId.trim(),
          messages: [{ role: "user", content: [{ text: "ping" }] }],
          inferenceConfig: { maxTokens: 10 },
        }));
      }
      res.json({ ok: true, latencyMs: Date.now() - start });
    } catch (apiError: any) {
      const msg = apiError.message || "";
      // If we get a validation exception about unsupported converse or wrong payload format, 
      // the Bedrock API successfully resolved the model, meaning it's a valid ID.
      if (apiError.name === "ValidationException" && 
         (msg.includes("not supported") || msg.includes("format") || msg.includes("body"))) {
        res.json({ ok: true, latencyMs: Date.now() - start, note: "Format mismatched but model resolved" });
      } else {
        throw apiError;
      }
    }
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

// ── AI Model Chat (test a specific model) ────────────────────────
router.post("/models/chat", async (req, res) => {
  try {
    const { modelId, system, message } = req.body as {
      modelId?: string; system?: string; message?: string;
    };
    if (!message?.trim()) { res.status(400).json({ error: "message is required" }); return; }

    const { BedrockRuntimeClient, ConverseCommand } = await import("@aws-sdk/client-bedrock-runtime");
    const client = new BedrockRuntimeClient({
      region: config.aws.region,
      credentials: { accessKeyId: config.aws.accessKeyId, secretAccessKey: config.aws.secretAccessKey },
    });

    const isClaudeModel = (id: string) =>
      id.toLowerCase().includes("anthropic") || id.toLowerCase().includes("claude");

    // Fall back to first enabled model if none specified
    const enabledModels = await getEnabledModels();
    const targetModel = modelId || enabledModels[0] || "";
    if (!targetModel) { res.status(400).json({ error: "No models available" }); return; }

    const useSystemField = isClaudeModel(targetModel);
    const systemText = system?.trim() || "You are a helpful AI assistant.";
    const userText = useSystemField ? message! : `${systemText}\n\n---\n\n${message}`;

    const start = Date.now();
    const command = new ConverseCommand({
      modelId: targetModel,
      ...(useSystemField ? { system: [{ text: systemText }] } : {}),
      messages: [{ role: "user", content: [{ text: userText }] }],
      inferenceConfig: { maxTokens: 1024, temperature: 0.7 },
    });

    const response = await client.send(command);
    const text = (response.output?.message?.content?.[0] as { text?: string })?.text ?? "";

    res.json({
      modelId: targetModel,
      response: text,
      latencyMs: Date.now() - start,
      inputTokens: response.usage?.inputTokens ?? null,
      outputTokens: response.usage?.outputTokens ?? null,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[Admin/Chat] Error:", msg);
    res.status(500).json({ error: msg });
  }
});

export default router;

