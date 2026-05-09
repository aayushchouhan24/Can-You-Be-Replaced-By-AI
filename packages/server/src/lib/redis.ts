import Redis, { type RedisOptions } from "ioredis";
import { config } from "./config.js";

let client: Redis | null = null;

function buildRedisOptions(): RedisOptions {
  if (config.redis.url) {
    const parsed = new URL(config.redis.url);
    return {
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 6379,
      password: parsed.password || undefined,
      tls: parsed.protocol === "rediss:" ? {} : undefined,
      // BullMQ requires maxRetriesPerRequest to be null
      maxRetriesPerRequest: null,
      // Simple retry strategy (ms)
      retryStrategy: (times: number) => Math.min(times * 50, 2000),
    };
  }

  return {
    host: config.redis.host || "127.0.0.1",
    port: config.redis.port || 6379,
    password: config.redis.password,
    tls: config.redis.tls ? {} : undefined,
    // BullMQ requires maxRetriesPerRequest to be null
    maxRetriesPerRequest: null,
    retryStrategy: (times: number) => Math.min(times * 50, 2000),
  };
}

export function getRedisClient(): Redis {
  if (client) return client;

  client = new Redis(buildRedisOptions());

  // Throttle error logs: don't spam the console repeatedly when Redis is down.
  let lastLog = 0;
  client.on("error", (err) => {
    const now = Date.now();
    if (now - lastLog > 5000) {
      console.error("[Redis] connection error:", err.message || err);
      if (config.isDev) {
        console.error("[Redis] If you don't have Redis running locally, start it with: docker run -d -p 6379:6379 --name cy_redis redis:7-alpine");
      }
      lastLog = now;
    }
  });

  return client;
}

export function getRedisConnectionOptions(): RedisOptions {
  return buildRedisOptions();
}

export async function closeRedis(): Promise<void> {
  if (!client) return;
  try {
    await client.quit();
  } catch {
    client.disconnect();
  } finally {
    client = null;
  }
}
