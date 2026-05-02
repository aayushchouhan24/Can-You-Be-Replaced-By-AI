import { create } from "zustand";
import type { Context, AnalysisResult } from "@/types";

interface AnalyzerState {
  // ─── Input State ───
  skills: string[];
  proficiency: Record<string, number>;
  context: Context;
  step: number;

  // ─── Result State ───
  result: AnalysisResult | null;
  isLoading: boolean;
  error: string | null;

  // ─── Actions ───
  addSkill: (skill: string) => void;
  removeSkill: (skill: string) => void;
  setProficiency: (skill: string, value: number) => void;
  setContext: (context: Partial<Context>) => void;
  setStep: (step: number) => void;
  analyze: () => Promise<void>;
  reset: () => void;
  loadResult: (result: AnalysisResult) => void;
}

const defaultContext: Context = {
  workType: "solo",
  clientInteraction: 0.3,
  creativityLevel: 0.5,
  yearsExperience: 3,
};

export const useAnalyzerStore = create<AnalyzerState>((set, get) => ({
  skills: [],
  proficiency: {},
  context: defaultContext,
  step: 0,
  result: null,
  isLoading: false,
  error: null,

  addSkill: (skill: string) => {
    const { skills, proficiency } = get();
    if (!skills.includes(skill)) {
      set({
        skills: [...skills, skill],
        proficiency: { ...proficiency, [skill]: 25 },
      });
    }
  },

  removeSkill: (skill: string) => {
    const { skills, proficiency } = get();
    const newProf = { ...proficiency };
    delete newProf[skill];
    set({
      skills: skills.filter((s) => s !== skill),
      proficiency: newProf,
    });
  },

  setProficiency: (skill: string, value: number) => {
    const { proficiency } = get();
    set({ proficiency: { ...proficiency, [skill]: value } });
  },

  setContext: (partial: Partial<Context>) => {
    const { context } = get();
    set({ context: { ...context, ...partial } });
  },

  setStep: (step: number) => set({ step }),

  analyze: async () => {
    const { skills, proficiency, context } = get();
    if (skills.length === 0) {
      set({ error: "Please select at least one skill" });
      return;
    }

    set({ isLoading: true, error: null });

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills, proficiency, context }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Analysis failed");
      }

      const result = await response.json() as AnalysisResult;
      set({ result, step: 3 });

      // Save to localStorage
      try {
        localStorage.setItem("lastAnalysis", JSON.stringify(result));
      } catch { /* ignore storage errors */ }
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Analysis failed" });
    } finally {
      set({ isLoading: false });
    }
  },

  reset: () => {
    set({
      skills: [],
      proficiency: {},
      context: defaultContext,
      step: 0,
      result: null,
      isLoading: false,
      error: null,
    });
  },

  loadResult: (result: AnalysisResult) => {
    set({
      result,
      skills: result.skills,
      proficiency: result.proficiency,
      context: result.context,
      step: 3,
    });
  },
}));
