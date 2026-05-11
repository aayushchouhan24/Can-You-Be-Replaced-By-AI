import mongoose, { Schema, type Document } from "mongoose";
import type { ModelType } from "./BedrockModel.js";

// ── ModelRanking — one doc per type, stores ordered model list ────
// models[0] = highest priority (tried first)
// models[N] = last fallback
export interface IModelRanking extends Document {
  type: ModelType;
  models: string[]; // ordered array of modelIds, top = best
}

const ModelRankingSchema = new Schema<IModelRanking>({
  type:   { type: String, required: true, unique: true, index: true },
  models: { type: [String], default: [] },
});

export const ModelRanking =
  mongoose.models.ModelRanking ||
  mongoose.model<IModelRanking>("ModelRanking", ModelRankingSchema);
