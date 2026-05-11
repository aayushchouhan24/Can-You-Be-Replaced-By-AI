import mongoose, { Schema, type Document } from "mongoose";

// ── BedrockModel — just model metadata, NO priorities ──────────────
// Priority/ordering is managed separately in ModelRanking collection
export type ModelType =
  | "reasoning"
  | "deep reasoning"
  | "embedding"
  | "reranking"
  | "utility"
  | "extraction"
  | "classification";

export interface IBedrockModel extends Document {
  modelId: string;
  label: string;
  types: ModelType[];   // renamed from "type" → "types" for clarity
  enabled: boolean;
  addedAt: Date;
}

const BedrockModelSchema = new Schema<IBedrockModel>(
  {
    modelId: { type: String, required: true, unique: true, index: true },
    label:   { type: String, default: "" },
    types:   {
      type: [String],
      enum: ["reasoning", "deep reasoning", "embedding", "reranking", "utility", "extraction", "classification"],
      default: ["reasoning"],
    },
    enabled: { type: Boolean, default: true, index: true },
  },
  { timestamps: { createdAt: "addedAt", updatedAt: false } }
);

export const BedrockModel =
  mongoose.models.BedrockModel ||
  mongoose.model<IBedrockModel>("BedrockModel", BedrockModelSchema);
