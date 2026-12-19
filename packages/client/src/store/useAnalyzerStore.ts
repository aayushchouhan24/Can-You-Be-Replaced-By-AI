import { loadAiKey } from "@/lib/ai-key";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Context, AnalysisResult } from "@/types";
import { api } from "@/lib/api";

// ─── Pipeline Progress Types ───
export interface PipelineStep {
  id: string;
  label: string;
  status: "pending" | "active" | "done" | "failed";
  detail?: string;
}

export interface PipelineProgress {
  steps: PipelineStep[];
  searchesDone: number;
  searchesTotal: number;
  currentQuery: string;
  phase: "idle" | "connecting" | "searching" | "analyzing" | "done" | "error";
  startedAt: number;
}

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

  // ─── Pipeline Progress ───
  progress: PipelineProgress;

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

  // ─── Rate Limit State ───
  rateLimited: boolean;
  dismissRateLimit: () => void;

  // ─── User State ───
  user: { id: string; name: string; email: string; isAdmin: boolean; profilePic?: string; hasPassword?: boolean } | null;
  setUser: (user: { id: string; name: string; email: string; isAdmin: boolean; profilePic?: string; hasPassword?: boolean } | null) => void;

  // ─── Modal State ───
  isAuthModalOpen: boolean;
  setAuthModalOpen: (isOpen: boolean) => void;
  isAiKeyOpen: boolean;
  setAiKeyOpen: (isOpen: boolean) => void;
}

const defaultContext: Context = {
  workType: "not-working",
  enrollment: "none",
  clientInteraction: 0,
  creativityLevel: 3,
  skillYears: 0,
  about: "",
};

const defaultProgress: PipelineProgress = {
  steps: [],
  searchesDone: 0,
  searchesTotal: 0,
  currentQuery: "",
  phase: "idle",
  startedAt: 0,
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
      progress: { ...defaultProgress },

      setUser: (user) => set({ user }),
      isAuthModalOpen: false,
      setAuthModalOpen: (isOpen) => set({ isAuthModalOpen: isOpen }),
      isAiKeyOpen: false,
      setAiKeyOpen: (isOpen) => set({ isAiKeyOpen: isOpen }),
      rateLimited: false,
      dismissRateLimit: () => set({ rateLimited: false }),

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
          enrollment: context.enrollment,
          clientInteraction: context.clientInteraction / 5,
          creativityLevel: context.creativityLevel / 5,
          skillYears: context.skillYears,
          about: context.about || "",
        };

        set({
          isLoading: true,
          error: null,
          progress: {
            steps: [
              { id: "queries", label: "AI planning search strategy", status: "pending" },
              { id: "search", label: "Searching & reading articles", status: "pending" },
              { id: "evidence", label: "Extracting evidence claims", status: "pending" },
              { id: "analyze", label: "Computing risk score", status: "pending" },
              { id: "report", label: "Generating report", status: "pending" },
            ],
            searchesDone: 0,
            searchesTotal: 0,
            currentQuery: "",
            phase: "connecting",
            startedAt: Date.now(),
          },
        });

        try {
          const { user } = get();
          const response = await fetch(api("/api/analyze"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              skills,
              proficiency: profPercent,
              context: apiContext,
              userId: user?.id,
              llm: loadAiKey() ?? undefined,
            }),
          });

          if (response.status === 429) {
            const err = await response.json();
            set({ isLoading: false, rateLimited: err.error === "RATE_LIMIT_DAILY" });
            return;
          }

          if (!response.ok) {
            const err = await response.json();
            if (err.error === "NO_AI_KEY") {
              set({ isLoading: false, isAiKeyOpen: true });
              return;
            }
            throw new Error(err.error || "Analysis failed");
          }

          const { jobId } = await response.json();
          if (!jobId) throw new Error("No job ID returned");

          // ── Poll for job status ──
          const POLL_MS = 2000;
          const MAX_POLLS = 150; // 5 minutes max
          let polls = 0;

          while (polls < MAX_POLLS) {
            await new Promise((r) => setTimeout(r, POLL_MS));
            polls++;

            try {
              const statusRes = await fetch(api(`/api/jobs/${jobId}`));
              if (!statusRes.ok) continue;

              const job = await statusRes.json();

              // Update progress from job document
              if (job.progress) {
                set({
                  progress: {
                    steps: job.progress.steps || [],
                    searchesDone: job.progress.searchesDone || 0,
                    searchesTotal: job.progress.searchesTotal || 0,
                    currentQuery: job.progress.currentQuery || "",
                    phase: job.progress.phase || "pending",
                    startedAt: get().progress.startedAt,
                  },
                });
              }

              if (job.status === "completed" && job.result) {
                const result = job.result as AnalysisResult;
                const doneSteps = (job.progress?.steps || []).map((s: any) => ({ ...s, status: "done" }));
                set({
                  result,
                  step: 3,
                  progress: {
                    ...get().progress,
                    steps: doneSteps,
                    phase: "done",
                  },
                });
                break;
              }

              if (job.status === "failed") {
                throw new Error(job.error || "Analysis failed");
              }
            } catch (pollErr) {
              if (pollErr instanceof Error && pollErr.message !== "Analysis failed") {
                // Network error, keep polling
                continue;
              }
              throw pollErr;
            }
          }

          if (polls >= MAX_POLLS) {
            throw new Error("Analysis timed out. Please try again.");
          }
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
          progress: { ...defaultProgress },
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
          workType: result.context.workType || "not-working",
          enrollment: result.context.enrollment || "none",
          skillYears: result.context.skillYears || 0,
          clientInteraction: Math.round((result.context.clientInteraction || 0) * 5),
          creativityLevel: Math.max(1, Math.round((result.context.creativityLevel || 0.5) * 5)),
          about: result.context.about || "",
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
