import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Context, AnalysisResult } from "@/types";

interface AnalyzerState {
  // ─── Input State ───
  skills: string[];
  proficiency: Record<string, number>; // 0 = unset, 1-7 = rating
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
  allSkillsRated: () => boolean;
}

const defaultContext: Context = {
  workType: "solo",
  clientInteraction: 2,
  creativityLevel: 3,
  yearsExperience: 3,
};

export const useAnalyzerStore = create<AnalyzerState>()(
  persist(
    (set, get) => ({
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
            proficiency: { ...proficiency, [skill]: 0 }, // 0 = unset, must pick 1-7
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

      allSkillsRated: () => {
        const { skills, proficiency } = get();
        if (skills.length === 0) return false;
        return skills.every((s) => (proficiency[s] ?? 0) >= 1);
      },

      analyze: async () => {
        const { skills, proficiency, context } = get();
        if (skills.length === 0) {
          set({ error: "Please select at least one skill" });
          return;
        }

        // Convert 1-5 proficiency to 0-100 for the API
        const profPercent: Record<string, number> = {};
        for (const [key, val] of Object.entries(proficiency)) {
          profPercent[key] = Math.round((val / 5) * 100);
        }

        // Convert 1-5 context to 0-1 for the API
        const apiContext = {
          workType: context.workType,
          clientInteraction: context.clientInteraction / 5,
          creativityLevel: context.creativityLevel / 5,
          yearsExperience: context.yearsExperience,
        };

        set({ isLoading: true, error: null });

        try {
          const response = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ skills, proficiency: profPercent, context: apiContext }),
          });

          if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || "Analysis failed");
          }

          const result = await response.json() as AnalysisResult;
          set({ result, step: 3 });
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
    }),
    {
      name: "ai-risk-analyzer-storage",
    }
  )
);
