"use client";

import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { computeScores } from "@/lib/scoring";

export function WhatIfSimulator() {
  const { skills, proficiency, context, result } = useAnalyzerStore();
  const [simProficiency, setSimProficiency] = useState<Record<string, number>>(
    { ...proficiency }
  );
  const [simResult, setSimResult] = useState<ReturnType<typeof computeScores> | null>(null);

  const simulate = useCallback(() => {
    if (skills.length === 0) return;
    const newScores = computeScores(skills, simProficiency, context);
    setSimResult(newScores);
  }, [skills, simProficiency, context]);

  const resetSim = () => {
    setSimProficiency({ ...proficiency });
    setSimResult(null);
  };

  if (!result || skills.length === 0) return null;

  const riskDelta = simResult ? simResult.risk - result.risk : 0;
  const timeDelta = simResult ? simResult.time - result.time : 0;

  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-950 p-4">
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs text-zinc-500 uppercase tracking-wider font-medium">What-if simulator</p>
        <span className="text-[10px] text-zinc-600">Adjust proficiency</span>
      </div>

      <div className="space-y-3 max-h-[200px] overflow-y-auto pr-1 custom-scrollbar">
        {skills.map((skill) => (
          <div key={skill} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400">{skill}</span>
              <div className="flex items-center gap-1 text-[10px] tabular-nums">
                <span className="text-zinc-600">{proficiency[skill] || 25}</span>
                <span className="text-zinc-700">→</span>
                <span className="text-zinc-300">{simProficiency[skill] || 50}</span>
              </div>
            </div>
            <Slider
              value={[simProficiency[skill] || 50]}
              onValueChange={([v]) => setSimProficiency((prev) => ({ ...prev, [skill]: v }))}
              min={0} max={100} step={1}
            />
          </div>
        ))}
      </div>

      <div className="flex gap-2 mt-4">
        <Button onClick={simulate} size="sm" className="flex-1">Simulate</Button>
        <Button onClick={resetSim} size="sm" variant="outline">Reset</Button>
      </div>

      {simResult && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="pt-3 mt-3 border-t border-zinc-800 grid grid-cols-2 gap-3"
        >
          <div className="text-center">
            <p className="text-[10px] text-zinc-600 uppercase tracking-wider mb-1">Risk</p>
            <div className="flex items-center justify-center gap-1">
              <span className="text-sm font-medium text-zinc-100">{simResult.risk}%</span>
              {riskDelta !== 0 && (
                <Badge variant={riskDelta < 0 ? "success" : "danger"} className="text-[10px]">
                  {riskDelta > 0 ? "+" : ""}{riskDelta}%
                </Badge>
              )}
            </div>
          </div>
          <div className="text-center">
            <p className="text-[10px] text-zinc-600 uppercase tracking-wider mb-1">Time</p>
            <div className="flex items-center justify-center gap-1">
              <span className="text-sm font-medium text-zinc-100">{simResult.time}y</span>
              {timeDelta !== 0 && (
                <Badge variant={timeDelta > 0 ? "success" : "danger"} className="text-[10px]">
                  {timeDelta > 0 ? "+" : ""}{timeDelta.toFixed(1)}y
                </Badge>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
