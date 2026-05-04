"use client";

import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { computeScores } from "@/lib/scoring";
import { ArrowRight, RotateCcw, TrendingDown, TrendingUp } from "lucide-react";

const LEVELS = [
  { n: 1, label: "Noob", emoji: "🌱" },
  { n: 2, label: "Junior", emoji: "🌿" },
  { n: 3, label: "Mid", emoji: "🌳" },
  { n: 4, label: "Senior", emoji: "🔥" },
  { n: 5, label: "Wizard", emoji: "🧙‍♂️" },
];

export function WhatIfSimulator() {
  const { skills, proficiency, context, result } = useAnalyzerStore();
  const [simProficiency, setSimProficiency] = useState<Record<string, number>>(
    { ...proficiency }
  );
  const [simResult, setSimResult] = useState<ReturnType<typeof computeScores> | null>(null);

  const simulate = useCallback(() => {
    if (skills.length === 0) return;
    const profPercent: Record<string, number> = {};
    for (const [key, val] of Object.entries(simProficiency)) {
      profPercent[key] = Math.round((val / 5) * 100);
    }
    const apiContext = {
      workType: context.workType,
      clientInteraction: context.clientInteraction / 5,
      creativityLevel: context.creativityLevel / 5,
      yearsExperience: context.yearsExperience,
    };
    const newScores = computeScores(skills, profPercent, apiContext);
    setSimResult(newScores);
  }, [skills, simProficiency, context]);

  const resetSim = () => {
    setSimProficiency({ ...proficiency });
    setSimResult(null);
  };

  if (!result || skills.length === 0) return null;

  const riskDelta = simResult ? simResult.risk - result.risk : 0;
  const timeDelta = simResult ? simResult.time - result.time : 0;
  const hasChanges = skills.some((s) => (simProficiency[s] ?? 0) !== (proficiency[s] ?? 0));

  return (
    <div className="fun-card fun-card-yellow overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b-2 border-[#F5E6A3] flex items-center justify-between">
        <div>
          <p className="text-sm font-extrabold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
            🔮 What if you improved?
          </p>
          <p className="text-xs text-[var(--muted-foreground)] font-medium">Level up your skills and see what changes!</p>
        </div>
        {hasChanges && (
          <button
            onClick={resetSim}
            className="text-xs text-[var(--fun-blue)] hover:text-[#3651D4] flex items-center gap-1 cursor-pointer transition-colors font-bold"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        )}
      </div>

      {/* Skills grid */}
      <div className="p-4 sm:p-5 space-y-3 max-h-[280px] overflow-y-auto">
        {skills.map((skill) => {
          const current = proficiency[skill] || 1;
          const simVal = simProficiency[skill] || current;
          const changed = simVal !== current;
          return (
            <div key={skill} className={`rounded-xl p-3 transition-all ${changed ? "bg-white border-2 border-[var(--fun-green)]/30 shadow-sm" : ""}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-[var(--foreground)] font-bold">{skill}</span>
                {changed && (
                  <span className="text-[10px] text-[var(--muted-foreground)] font-bold">
                    {LEVELS[current - 1]?.emoji} → <span className="text-[var(--fun-green)]">{LEVELS[simVal - 1]?.emoji} {LEVELS[simVal - 1]?.label}</span>
                  </span>
                )}
              </div>
              <div className="flex gap-1 rounded-xl overflow-hidden">
                {LEVELS.map(({ n, label, emoji }) => (
                  <button
                    key={n}
                    onClick={() => setSimProficiency((prev) => ({ ...prev, [skill]: n }))}
                    className={`flex-1 py-1.5 text-[10px] font-bold cursor-pointer transition-all rounded-lg border-2 ${
                      simVal === n
                        ? changed && n > current
                          ? "bg-[var(--fun-green)] text-white border-[var(--fun-green)] shadow-sm"
                          : "bg-[var(--fun-blue)] text-white border-[var(--fun-blue)] shadow-sm"
                        : n <= simVal
                          ? changed && n > current
                            ? "bg-[#E0FFF5] text-[var(--fun-green)] border-[#A3F5D8]"
                            : "bg-[#C5D2F5] text-[var(--fun-blue)] border-[#C5D2F5]"
                          : "bg-white text-[var(--muted-foreground)] border-[var(--border)] hover:border-[var(--fun-blue)] hover:text-[var(--fun-blue)]"
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Action + Results */}
      <div className="px-5 py-4 border-t-2 border-[#F5E6A3]">
        {!simResult ? (
          <Button onClick={simulate} disabled={!hasChanges} className="w-full" variant="default">
            Simulate changes ✨ <ArrowRight className="h-4 w-4" />
          </Button>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="fun-card p-3 text-center">
                <p className="text-[10px] text-[var(--muted-foreground)] font-bold uppercase tracking-wider mb-1">Risk change</p>
                <div className="flex items-center justify-center gap-1.5">
                  {riskDelta < 0 ? (
                    <TrendingDown className="h-4 w-4 text-[var(--fun-green)]" />
                  ) : riskDelta > 0 ? (
                    <TrendingUp className="h-4 w-4 text-[var(--fun-coral)]" />
                  ) : null}
                  <span className="text-lg font-black text-[var(--foreground)]">{simResult.risk}%</span>
                  {riskDelta !== 0 && (
                    <Badge variant={riskDelta < 0 ? "success" : "danger"} className="text-[10px]">
                      {riskDelta > 0 ? "+" : ""}{riskDelta}%
                    </Badge>
                  )}
                </div>
              </div>
              <div className="fun-card p-3 text-center">
                <p className="text-[10px] text-[var(--muted-foreground)] font-bold uppercase tracking-wider mb-1">Time change</p>
                <div className="flex items-center justify-center gap-1.5">
                  {timeDelta > 0 ? (
                    <TrendingUp className="h-4 w-4 text-[var(--fun-green)]" />
                  ) : timeDelta < 0 ? (
                    <TrendingDown className="h-4 w-4 text-[var(--fun-coral)]" />
                  ) : null}
                  <span className="text-lg font-black text-[var(--foreground)]">{simResult.time}y</span>
                  {timeDelta !== 0 && (
                    <Badge variant={timeDelta > 0 ? "success" : "danger"} className="text-[10px]">
                      {timeDelta > 0 ? "+" : ""}{timeDelta.toFixed(1)}y
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <Button onClick={resetSim} variant="ghost" size="sm" className="w-full">
              <RotateCcw className="h-3.5 w-3.5" /> Try different levels 🎮
            </Button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
