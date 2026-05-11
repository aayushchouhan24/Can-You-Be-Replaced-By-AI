// ═══════════════════════════════════════════════════════════════
//  UNIFIED LOG SYSTEM — Redis Pub/Sub + In-Memory Ring Buffer
//  
//  Both server and worker processes publish logs to a Redis channel.
//  The server subscribes and stores them in a ring buffer.
//  The admin UI connects via SSE for real-time streaming.
//
//  Production: Only errors, warnings, and key info events.
//  Dev: Everything.
// ═══════════════════════════════════════════════════════════════

import IORedis from "ioredis";
import { config } from "./config.js";

const REDIS_LOG_CHANNEL = "app:logs";
const LOG_BUFFER_MAX = 300;
const IS_PROD = process.env.NODE_ENV === "production";

export type LogLevel = "error" | "warn" | "info" | "debug";

export interface LogEntry {
  timestamp: number;
  level: LogLevel;
  source: string;       // "server" | "worker:xxxx"
  message: string;
}

// ── In-memory ring buffer (server-side only) ──────────────────
const logBuffer: LogEntry[] = [];

export function getLogBuffer(): LogEntry[] {
  return logBuffer;
}

export function clearLogBuffer(): void {
  logBuffer.length = 0;
}

function pushToBuffer(entry: LogEntry) {
  logBuffer.push(entry);
  if (logBuffer.length > LOG_BUFFER_MAX) logBuffer.shift();
  // Notify SSE subscribers
  for (const cb of sseSubscribers) {
    try { cb(entry); } catch { /* subscriber disconnected */ }
  }
}

// ── SSE subscriber management ─────────────────────────────────
type SSECallback = (entry: LogEntry) => void;
const sseSubscribers = new Set<SSECallback>();

export function subscribeSSE(cb: SSECallback): () => void {
  sseSubscribers.add(cb);
  return () => sseSubscribers.delete(cb);
}

// ── Classify log importance ────────────────────────────────────
// DENY-FIRST: explicitly noisy patterns → debug (never shown in prod or info filter)
// ALLOW-SECOND: high-signal events → info
// Errors/warnings always bubble up regardless.
function classifyLevel(msg: string): LogLevel {
  // Always errors
  if (/✗ all models|✗ pipeline|fatal|exception/i.test(msg)) return "error";
  if (/\berror\b|\bfailed\b/i.test(msg) && !/cache hit|→ trying|modelregistry|phase.*started|phase.*done/i.test(msg)) return "error";

  // Always warnings
  if (/⚠|blacklisted|warn|falling back/i.test(msg)) return "warn";

  // ── Explicit debug: high-volume per-call noise ──────────────
  const debugPatterns = [
    /\[ModelRegistry\].*→ \[/,          // [ModelRegistry] type: N models → [...]
    /\[ModelRegistry\].*cache hit/,      // cache hit lines
    /\[LLM:.*\] → Trying model/,        // → Trying model N/M: ...
    /\[LLM:.*\] Skipping \d+ blacklist/, // Skipping N blacklisted
    /\[LLM:.*\] ✓ (Response from|Succeeded on)/, // per-call success (too frequent)
    /\[Phase [45678]b?\].*embed|dedup|topic group|trust scor|heuristic/i,
    /\[Phase 5b?\]/,                     // all embedding sub-steps
    /maxTokens:/,                        // model call params
    /Sentry.*not instrumented/i,
  ];
  if (debugPatterns.some(p => p.test(msg))) return "debug";

  // ── Info: high-signal pipeline events ──────────────────────
  const infoPatterns = [
    /🚀 STARTING/,                                      // Job start
    /✅ JOB COMPLETE|job \d+ (active|complete)/i,        // Job done
    /▶ Job \d+ ACTIVE/,                                  // Job picked up
    /💾 Saving to MongoDB|✓ Updated existing result|✓ Inserted new result/,
    /\[Pipeline\] ✓ Complete/,                           // Pipeline summary
    /\[Pipeline\] Evidence:/,                            // Evidence summary
    /📍 PHASE \[.*\] (STARTED|DONE)/,                   // Phase boundaries only
    /📊 SCORING (done|computing)/,
    /\[Phase [0789]\].*✓/,                              // Phase 0/7/8/9 results
    /\[Worker.*\] ✓ (Redis|MongoDB|Listening)/,         // Startup
    /\[Worker.*\] 🔧 Starting/,
    /Server running on/,
    /\[Analyze\] Queue/i,
    /\[Seed\]/,
    /risk: \d+%|credibility: \d+%/i,
    /account.*creat|registr|new user/i,
  ];
  if (infoPatterns.some(p => p.test(msg))) return "info";

  // Everything else → debug (not shown in prod or info filter)
  return "debug";
}

// ── Production filter: only errors, warnings, and key info ────
function shouldLogInProd(level: LogLevel): boolean {
  return level !== "debug";
}

// ── Redis publisher (used by both server + worker) ────────────
let publisher: IORedis | null = null;
let subscriber: IORedis | null = null;
let _source = "server";

/**
 * Initialize the log system.
 * @param source - "server" or "worker:XXXX"
 * @param opts.subscribe - if true, subscribe to Redis and buffer logs (server only)
 */
export async function initLogSystem(source: string, opts: { subscribe?: boolean } = {}): Promise<void> {
  _source = source;

  try {
    publisher = new IORedis(config.redis.url, { maxRetriesPerRequest: null, lazyConnect: true });
    await publisher.connect();
  } catch (e) {
    console.error(`[LogSystem] Failed to connect Redis publisher:`, e);
    return;
  }

  if (opts.subscribe) {
    try {
      subscriber = new IORedis(config.redis.url, { maxRetriesPerRequest: null, lazyConnect: true });
      await subscriber.connect();
      await subscriber.subscribe(REDIS_LOG_CHANNEL);
      subscriber.on("message", (_channel, message) => {
        try {
          const entry = JSON.parse(message) as LogEntry;
          pushToBuffer(entry);
        } catch { /* ignore parse errors */ }
      });
    } catch (e) {
      console.error(`[LogSystem] Failed to connect Redis subscriber:`, e);
    }
  }

  // Patch console methods to publish through Redis
  patchConsole();
}

// ── Console patching ──────────────────────────────────────────
let _patched = false;

function patchConsole() {
  if (_patched) return;
  _patched = true;

  const methodMap: Record<string, LogLevel> = {
    log: "info",
    info: "info",
    warn: "warn",
    error: "error",
    debug: "debug",
  };

  for (const [method, defaultLevel] of Object.entries(methodMap)) {
    const orig = (console as any)[method].bind(console);
    (console as any)[method] = (...args: unknown[]) => {
      // Always write to stdout/stderr
      orig(...args);

      const msg = args
        .map(a => (typeof a === "string" ? a : JSON.stringify(a)))
        .join(" ");

      // Classify the actual level from message content
      const level = classifyLevel(msg);

      // In production, skip debug-level noise
      if (IS_PROD && !shouldLogInProd(level)) return;

      const entry: LogEntry = {
        timestamp: Date.now(),
        level,
        source: _source,
        message: msg,
      };

      // Publish to Redis for cross-process visibility
      if (publisher && publisher.status === "ready") {
        publisher.publish(REDIS_LOG_CHANNEL, JSON.stringify(entry)).catch(() => {});
      } else {
        // Fallback: push directly to buffer (server-only, same process)
        pushToBuffer(entry);
      }
    };
  }
}
