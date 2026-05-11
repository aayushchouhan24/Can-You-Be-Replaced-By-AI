/**
 * One-time migration: 
 * 1. Copy BedrockModel.type → BedrockModel.types
 * 2. Create ModelRanking docs from existing enabled models
 * 
 * Run: npx tsx src/scripts/migrate-rankings.ts
 */
import mongoose from "mongoose";
import { config } from "../lib/config.js";

const MODEL_TYPES = ["reasoning", "deep reasoning", "embedding", "reranking", "utility", "extraction", "classification"];

async function migrate() {
  await mongoose.connect(config.mongo.uri);
  console.log("✓ Connected to MongoDB");

  const db = mongoose.connection.db!;
  const col = db.collection("bedrockmodels");
  const rankCol = db.collection("modelrankings");

  // 1. Migrate type → types for all models that still have old 'type' array
  const models = await col.find({}).toArray();
  console.log(`Found ${models.length} models`);

  for (const m of models) {
    if (!m.types && m.type) {
      // Old schema: type is array
      const types = Array.isArray(m.type) ? m.type : [m.type];
      await col.updateOne({ _id: m._id }, { $set: { types }, $unset: { priorities: "" } });
      console.log(`  ✓ Migrated ${m.modelId}: type → types [${types.join(", ")}]`);
    } else if (m.types) {
      // Already migrated, just remove old priorities
      await col.updateOne({ _id: m._id }, { $unset: { priorities: "", type: "" } });
      console.log(`  ✓ Cleaned ${m.modelId} (already has types)`);
    }
  }

  // 2. Build ModelRanking docs — one per type, with all enabled models for that type
  const migratedModels = await col.find({}).toArray();
  
  for (const modelType of MODEL_TYPES) {
    const matching = migratedModels
      .filter(m => (m.types || []).includes(modelType))
      .map(m => m.modelId);
    
    if (matching.length > 0) {
      await rankCol.updateOne(
        { type: modelType },
        { $setOnInsert: { type: modelType, models: matching } },
        { upsert: true }
      );
      console.log(`  ✓ Ranking for "${modelType}": [${matching.join(", ")}]`);
    }
  }

  console.log("\n✅ Migration complete!");
  await mongoose.disconnect();
}

migrate().catch(e => { console.error(e); process.exit(1); });
