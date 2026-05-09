import type { ProgressEvent } from "../lib/browser-search.js";

export const ANALYZE_QUEUE_NAME = "analyze" as const;

export interface AnalyzeJobInput {
  skills: string[];
  proficiency: Record<string, number>;
  context: {
    workType: string;
    enrollment: string;
    clientInteraction: number;
    creativityLevel: number;
    skillYears: number;
    about: string;
  };
  userId?: string;
  cacheKey: string;
}

export type AnalyzeJobResult = {
  result: Record<string, unknown>;
};

export type AnalyzeProgressEvent =
  | ProgressEvent
  | { type: "queued"; jobId: string }
  | { type: "cached" }
  | { type: "result"; data: Record<string, unknown> }
  | { type: "error"; message: string };
