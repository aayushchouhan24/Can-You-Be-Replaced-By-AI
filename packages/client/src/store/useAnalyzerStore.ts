import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Context, AnalysisResult } from "@/types";
import { apiFetch } from "@/lib/api";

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

  // ─── User State ───
  user: { id: string; name: string; email: string; isAdmin: boolean; profilePic?: string; hasPassword?: boolean } | null;
  setUser: (user: { id: string; name: string; email: string; isAdmin: boolean; profilePic?: string; hasPassword?: boolean } | null) => void;

  // ─── Modal State ───
  isAuthModalOpen: boolean;
  setAuthModalOpen: (isOpen: boolean) => void;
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
              { id: "queries", label: "AI generating search strategy", status: "pending" },
              { id: "connect", label: "Connecting to browser", status: "pending" },
              { id: "search", label: "Researching your skills", status: "pending" },
              { id: "analyze", label: "AI analyzing your profile", status: "pending" },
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
          const response = await apiFetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              skills,
              proficiency: profPercent,
              context: apiContext,
            }),
          });

          if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || "Analysis failed");
          }

          // ── Read SSE stream ──
          const reader = response.body?.getReader();
          if (!reader) throw new Error("No stream available");

          const decoder = new TextDecoder();
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            // Parse SSE events from buffer
            const lines = buffer.split("\n");
            buffer = lines.pop() || ""; // Keep incomplete line in buffer

            for (const line of lines) {
              if (!line.startsWith("data: ")) continue;
              const jsonStr = line.substring(6).trim();
              if (!jsonStr) continue;

              try {
                const event = JSON.parse(jsonStr);
                const { progress } = get();

                switch (event.type) {
                  case "ai_queries": {
                    const newSteps = [...progress.steps];
                    const qIdx = newSteps.findIndex((s) => s.id === "queries");
                    if (qIdx >= 0) {
                      newSteps[qIdx] = {
                        ...newSteps[qIdx],
                        status: "done",
                        label: "Generated " + (event.queries?.length || 0) + " smart searches",
                        detail: "AI crafted targeted queries",
                      };
                    }
                    set({ progress: { ...progress, steps: newSteps, phase: "connecting" } });
                    break;
                  }

                  case "queued": {
                    const newSteps = [...progress.steps];
                    const connectIdx = newSteps.findIndex((s) => s.id === "connect");
                    if (connectIdx >= 0) {
                      newSteps[connectIdx] = {
                        ...newSteps[connectIdx],
                        status: "active",
                        detail: "Queued on Redis for worker pickup",
                      };
                    }
                    set({ progress: { ...progress, steps: newSteps, phase: "connecting" } });
                    break;
                  }

                  case "connect": {
                    const newSteps = [...progress.steps];
                    // Mark queries step done if not already
                    const qsIdx = newSteps.findIndex((s) => s.id === "queries");
                    if (qsIdx >= 0 && newSteps[qsIdx].status === "pending") {
                      newSteps[qsIdx] = { ...newSteps[qsIdx], status: "active", detail: "Claude is thinking..." };
                    }
                    const idx = newSteps.findIndex((s) => s.id === "connect");
                    if (idx >= 0) {
                      newSteps[idx] = {
                        ...newSteps[idx],
                        status: event.status === "connected" ? "done" : event.status === "failed" ? "failed" : "active",
                        detail: event.status === "connected" ? "Obscura connected via CDP" : event.status === "failed" ? "Browser not available" : "Connecting...",
                      };
                    }
                    set({ progress: { ...progress, steps: newSteps, phase: "connecting" } });
                    break;
                  }

                  case "search": {
                    const newSteps = [...progress.steps];
                    const searchIdx = newSteps.findIndex((s) => s.id === "search");
                    if (searchIdx >= 0) {
                      newSteps[searchIdx] = {
                        ...newSteps[searchIdx],
                        status: "active",
                        label: "Researching your skills (" + (event.status === "done" ? (progress.searchesDone + 1) : progress.searchesDone) + "/" + event.total + ")",
                        detail: "Running parallel searches...",
                      };
                    }
                    set({
                      progress: {
                        ...progress,
                        steps: newSteps,
                        searchesDone: event.status === "done" ? progress.searchesDone + 1 : progress.searchesDone,
                        searchesTotal: event.total,
                        currentQuery: event.query || "",
                        phase: "searching",
                      },
                    });
                    break;
                  }

                  case "research_done": {
                    const newSteps = [...progress.steps];
                    const sIdx = newSteps.findIndex((s) => s.id === "search");
                    if (sIdx >= 0) {
                      newSteps[sIdx] = {
                        ...newSteps[sIdx],
                        status: "done",
                        label: "Research complete (" + event.totalSearches + " searches)",
                        detail: event.totalChars + " chars from " + event.sections + " sources",
                      };
                    }
                    set({ progress: { ...progress, steps: newSteps, phase: "analyzing" } });
                    break;
                  }

                  case "ai_start": {
                    const newSteps = [...progress.steps];
                    const aiIdx = newSteps.findIndex((s) => s.id === "analyze");
                    if (aiIdx >= 0) {
                      newSteps[aiIdx] = { ...newSteps[aiIdx], status: "active", detail: "Claude is thinking..." };
                    }
                    set({ progress: { ...progress, steps: newSteps, phase: "analyzing" } });
                    break;
                  }

                  case "ai_done": {
                    const newSteps = [...progress.steps];
                    const aiIdx = newSteps.findIndex((s) => s.id === "analyze");
                    const repIdx = newSteps.findIndex((s) => s.id === "report");
                    if (aiIdx >= 0) {
                      newSteps[aiIdx] = { ...newSteps[aiIdx], status: "done", detail: "Risk: " + event.risk + "%" };
                    }
                    if (repIdx >= 0) {
                      newSteps[repIdx] = { ...newSteps[repIdx], status: "active", detail: "Saving results..." };
                    }
                    set({ progress: { ...progress, steps: newSteps, phase: "done" } });
                    break;
                  }

                  case "cached": {
                    // Skip — result coming next
                    break;
                  }

                  case "result": {
                    const result = event.data as AnalysisResult;
                    const newSteps = progress.steps.map((s) => ({ ...s, status: "done" as const }));
                    set({
                      result,
                      step: 3,
                      progress: { ...progress, steps: newSteps, phase: "done" },
                    });
                    break;
                  }

                  case "error": {
                    throw new Error(event.data || event.message || "Analysis failed");
                  }
                }
              } catch (parseErr) {
                // If it's a thrown error from the switch, rethrow
                if (parseErr instanceof Error && parseErr.message !== "Unexpected end of JSON input") {
                  throw parseErr;
                }
              }
            }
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
