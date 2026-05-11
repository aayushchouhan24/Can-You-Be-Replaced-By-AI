// ═══════════════════════════════════════════════════════════════
//  MODEL REGISTRY v2 — Completely redesigned
//
//  ARCHITECTURE:
//  ┌──────────────────────────────────────────────┐
//  │  BedrockModel  (metadata — what a model IS)  │
//  │  { modelId, label, types[], enabled }        │
//  └──────────────────────────────────────────────┘
//  ┌──────────────────────────────────────────────┐
//  │  ModelRanking  (order — which to try FIRST)  │
//  │  { type, models: ["best", "ok", "last"] }    │
//  └──────────────────────────────────────────────┘
//
//  getEnabledModels(type):
//    1. Load ranking doc for this type
//    2. Filter to only enabled models that have this type
//    3. Return in ranking order (index 0 = best)
// ═══════════════════════════════════════════════════════════════

import IORedis from "ioredis";
import { connectDB } from "./mongodb.js";
import { BedrockModel } from "../models/BedrockModel.js";
import { ModelRanking } from "../models/ModelRanking.js";
import { config } from "./config.js";

import type { ModelType } from "../models/BedrockModel.js";
export type { ModelType };

const REDIS_KEY_PREFIX = "bedrock:ranking";
const REDIS_TTL = 30; // 30s TTL — short so admin changes take effect quickly

const redis = new IORedis(config.redis.url, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: false,
  lazyConnect: true,
});
redis.on("error", (e) => console.warn("[ModelRegistry] Redis error:", e.message));

const cacheKey = (type: string) => `${REDIS_KEY_PREFIX}:${type}`;

// ── Get enabled models by type, in ranking order ─────────────────
export async function getEnabledModels(type: ModelType = "reasoning"): Promise<string[]> {
  // 1. Redis cache
  try {
    await redis.connect().catch(() => {});
    const cached = await redis.get(cacheKey(type));
    if (cached) {
      const ids = JSON.parse(cached) as string[];
      console.log(`[ModelRegistry] ${type}: cache hit → [${ids.map(id => id.substring(0, 35)).join(", ")}]`);
      return ids;
    }
  } catch { /* ignore */ }

  // 2. MongoDB: get ranking doc + filter by enabled models with this type
  try {
    await connectDB();

    // Get the ranked order for this type
    const ranking = await ModelRanking.findOne({ type }).lean() as { models: string[] } | null;
    const rankedOrder: string[] = ranking?.models ?? [];

    // Get all enabled models that support this type
    const enabledModels = await BedrockModel.find({ types: type, enabled: true }).lean() as unknown as { modelId: string }[];
    const enabledSet = new Set(enabledModels.map(m => m.modelId));

    // Build the final list: ranked models that are enabled, preserving ranking order
    const result: string[] = [];

    // First: ranked models that are enabled
    for (const modelId of rankedOrder) {
      if (enabledSet.has(modelId)) {
        result.push(modelId);
        enabledSet.delete(modelId); // remove so we don't double-add
      }
    }

    // Then: any enabled models not yet in the ranking (new models with no rank assigned)
    for (const modelId of enabledSet) {
      result.push(modelId);
      // Auto-append to ranking so it persists next time
      await ModelRanking.updateOne(
        { type },
        { $addToSet: { models: modelId } },
        { upsert: true }
      );
    }

    console.log(`[ModelRegistry] ${type}: ${result.length} models → [${result.map(id => id.substring(0, 35)).join(", ")}]`);

    if (result.length > 0) {
      try { await redis.setex(cacheKey(type), REDIS_TTL, JSON.stringify(result)); } catch { /* ignore */ }
    }

    return result;
  } catch (e) {
    console.warn("[ModelRegistry] DB read failed:", (e as Error).message);
  }

  // 3. Fallback to env
  if (type === "reasoning") {
    console.warn("[ModelRegistry] ⚠ Falling back to env model list");
    return config.bedrock.modelIds;
  }
  return [];
}

// ── Reorder a type's ranking ──────────────────────────────────────
export async function reorderModels(type: string, orderedIds: string[]): Promise<void> {
  await connectDB();
  console.log(`[ModelRegistry] Saving ranking for "${type}": [${orderedIds.map(id => id.substring(0, 30)).join(", ")}]`);

  await ModelRanking.updateOne(
    { type },
    { $set: { models: orderedIds } },
    { upsert: true }
  );

  console.log(`[ModelRegistry] ✓ Ranking saved for "${type}"`);
  await invalidateCache(type);
}

// ── Get ALL models (for admin UI) ────────────────────────────────
export async function getAllModels() {
  await connectDB();
  return BedrockModel.find().sort({ label: 1, modelId: 1 }).lean();
}

// ── Get ranking for a specific type ──────────────────────────────
export async function getRanking(type: string): Promise<string[]> {
  await connectDB();
  const ranking = await ModelRanking.findOne({ type }).lean() as { models: string[] } | null;
  return ranking?.models ?? [];
}

// ── Get all rankings (for admin UI) ──────────────────────────────
export async function getAllRankings(): Promise<{ type: string; models: string[] }[]> {
  await connectDB();
  const rankings = await ModelRanking.find().lean() as unknown as { type: string; models: string[] }[];
  return rankings;
}

// ── Add a new model ───────────────────────────────────────────────
export async function addModel(modelId: string, label?: string, types: ModelType[] = ["reasoning"]): Promise<void> {
  await connectDB();
  await BedrockModel.create({
    modelId: modelId.trim(),
    label: label?.trim() || deriveLabel(modelId),
    types,
    enabled: true,
  });

  // Append to the end of each type's ranking (lowest priority — user can drag up)
  for (const type of types) {
    await ModelRanking.updateOne(
      { type },
      { $addToSet: { models: modelId.trim() } },
      { upsert: true }
    );
    await invalidateCache(type);
  }
}

// ── Edit a model (label + types) ─────────────────────────────────
export async function editModel(modelId: string, label: string, types: ModelType[]): Promise<void> {
  await connectDB();
  const doc = await BedrockModel.findOne({ modelId });
  if (!doc) throw new Error("Model not found");

  const oldTypes = doc.types || [];

  // Add to rankings for newly assigned types
  const addedTypes = types.filter(t => !oldTypes.includes(t));
  for (const type of addedTypes) {
    await ModelRanking.updateOne(
      { type },
      { $addToSet: { models: modelId } },
      { upsert: true }
    );
    await invalidateCache(type);
  }

  // Remove from rankings for removed types
  const removedTypes = oldTypes.filter((t: string) => !types.includes(t as ModelType));
  for (const type of removedTypes) {
    await ModelRanking.updateOne(
      { type },
      { $pull: { models: modelId } }
    );
    await invalidateCache(type);
  }

  doc.label = label.trim();
  doc.types = types;
  await doc.save();
}

// ── Remove a model ────────────────────────────────────────────────
export async function removeModel(modelId: string): Promise<void> {
  await connectDB();
  await BedrockModel.deleteOne({ modelId });
  // Remove from ALL rankings
  await ModelRanking.updateMany({}, { $pull: { models: modelId } });
  await invalidateAllCaches();
}

// ── Toggle enabled ────────────────────────────────────────────────
export async function toggleModel(modelId: string, enabled: boolean): Promise<void> {
  await connectDB();
  await BedrockModel.updateOne({ modelId }, { enabled });
  await invalidateAllCaches();
}

// ── Clear all models and rankings ────────────────────────────────
export async function clearAllModels(): Promise<void> {
  await connectDB();
  await BedrockModel.deleteMany({});
  await ModelRanking.deleteMany({});
  await invalidateAllCaches();
}

// ── Seed from env on first run ────────────────────────────────────
export async function seedModelsFromEnv(): Promise<void> {
  await connectDB();
  const count = await BedrockModel.countDocuments();
  if (count > 0) return;

  const envModels = config.bedrock.modelIds;
  if (envModels.length === 0) return;

  console.log(`[ModelRegistry] Seeding ${envModels.length} models from env...`);
  const docs = envModels.map(modelId => ({
    modelId,
    label: deriveLabel(modelId),
    types: ["reasoning" as ModelType],
    enabled: true,
  }));

  await BedrockModel.insertMany(docs, { ordered: false }).catch(() => {});

  // Create a ranking doc for reasoning with env order
  await ModelRanking.updateOne(
    { type: "reasoning" },
    { $set: { models: envModels } },
    { upsert: true }
  );

  console.log("[ModelRegistry] ✓ Seed complete");
}

// ── Internal helpers ──────────────────────────────────────────────
async function invalidateCache(type: string) {
  try { await redis.del(cacheKey(type)); } catch { /* ignore */ }
}

async function invalidateAllCaches() {
  try {
    const keys = await redis.keys(`${REDIS_KEY_PREFIX}:*`);
    if (keys.length > 0) await redis.del(...keys);
  } catch { /* ignore */ }
}

function deriveLabel(modelId: string): string {
  return modelId.split(".").slice(1).join(".") || modelId;
}
