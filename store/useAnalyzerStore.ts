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
  clearSkills: () => void;

  // ─── User State ───
  user: { id: string; name: string; email: string; isAdmin: boolean; profilePic?: string; hasPassword?: boolean } | null;
  setUser: (user: { id: string; name: string; email: string; isAdmin: boolean; profilePic?: string; hasPassword?: boolean } | null) => void;

  // ─── Modal State ───
  isAuthModalOpen: boolean;
  setAuthModalOpen: (isOpen: boolean) => void;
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
      user: null,

      setUser: (user) => set({ user }),
      isAuthModalOpen: false,
      setAuthModalOpen: (isOpen) => set({ isAuthModalOpen: isOpen }),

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
          const { user } = get();
          const response = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
              skills, 
              proficiency: profPercent, 
              context: apiContext,
              userId: user?.id 
            }),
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
        // Reverse proficiency from API format (0-100) back to UI format (1-5)
        const uiProficiency: Record<string, number> = {};
        for (const [key, val] of Object.entries(result.proficiency)) {
          uiProficiency[key] = Math.max(1, Math.round((val / 100) * 5));
        }

        // Reverse context from API format back to UI format
        const uiContext: typeof defaultContext = {
          workType: result.context.workType,
          yearsExperience: result.context.yearsExperience,
          clientInteraction: Math.max(1, Math.round(result.context.clientInteraction * 5)),
          creativityLevel: Math.max(1, Math.round(result.context.creativityLevel * 5)),
        };

        set({
          result,
          skills: result.skills,
          proficiency: uiProficiency,
          context: uiContext,
          step: 3,
        });
      },

      clearSkills: () => {
        set({
          skills: [],
          proficiency: {},
        });
      },
    }),
    {
      name: "ai-risk-analyzer-session",
      partialize: (state) => ({ user: state.user }),
    }
  )
);
