import mongoose, { Schema, type Document } from "mongoose";

export interface IAnalysisResult extends Document {
  skills: string[];
  proficiency: Record<string, number>;
  context: {
    workType: "solo" | "team" | "manager";
    clientInteraction: number;
    creativityLevel: number;
    yearsExperience: number;
  };
  risk: number;
  time: number;
  uncertainty: number;
  confidence: number;
  trend: "increasing" | "stable" | "decreasing";
  riskLevel: "low" | "medium" | "high" | "critical";
  components: {
    automationWeight: number;
    marketTrend: number;
    aiGrowth: number;
    uniquenessFactor: number;
    humanDependency: number;
    complexity: number;
    repeatability: number;
  };
  summary: string;
  reasons: string[];
  actions: string[];
  news?: string[];
  shareId: string;
  userId?: string;
  createdAt: Date;
}

const AnalysisResultSchema = new Schema<IAnalysisResult>(
  {
    skills: { type: [String], required: true },
    proficiency: { type: Schema.Types.Mixed, required: true },
    context: {
      workType: { type: String, enum: ["solo", "team", "manager"], required: true },
      clientInteraction: { type: Number, required: true },
      creativityLevel: { type: Number, required: true },
      yearsExperience: { type: Number, required: true },
    },
    risk: { type: Number, required: true },
    time: { type: Number, required: true },
    uncertainty: { type: Number, required: true },
    confidence: { type: Number, required: true },
    trend: { type: String, enum: ["increasing", "stable", "decreasing"], required: true },
    riskLevel: { type: String, enum: ["low", "medium", "high", "critical"], required: true },
    components: {
      automationWeight: Number,
      marketTrend: Number,
      aiGrowth: Number,
      uniquenessFactor: Number,
      humanDependency: Number,
      complexity: Number,
      repeatability: Number,
    },
    summary: { type: String, required: true },
    reasons: { type: [String], required: true },
    actions: { type: [String], required: true },
    news: { type: [String], default: [] },
    shareId: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
  },
  { timestamps: true }
);

export const AnalysisResult =
  mongoose.models.AnalysisResult ||
  mongoose.model<IAnalysisResult>("AnalysisResult", AnalysisResultSchema);
