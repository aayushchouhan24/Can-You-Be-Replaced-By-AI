"use client";

import { lazy, Suspense } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { SkillSelector } from "@/components/skill-selector";
import { ContextForm } from "@/components/context-form";
import { ResultCard } from "@/components/result-card";
import { ExplanationSection } from "@/components/explanation-section";
import { ActionSection } from "@/components/action-section";
import { WhatIfSimulator } from "@/components/what-if-simulator";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import {
  ArrowLeft, ArrowRight, Loader2, Share2, RotateCcw,
} from "lucide-react";

const RiskCharts = lazy(() =>
  import("@/components/risk-charts").then((mod) => ({ default: mod.RiskCharts }))
);

export default function AnalyzePage() {
  const {
    step, setStep, skills, isLoading, error, result, analyze, reset,
  } = useAnalyzerStore();

  const handleShare = async () => {
    if (!result?.id) return;
    const url = `${window.location.origin}/results/${result.id}`;
    try {
      await navigator.clipboard.writeText(url);
      alert("Link copied!");
    } catch {
      prompt("Copy this link:", url);
    }
  };

  return (
    <div className="min-h-screen">
      <Header />

      <div className="w-full px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 pb-12 sm:pb-16">
        {/* Step indicator */}
        {step > 0 && step < 3 && (
          <div className="flex items-center gap-2 mb-6 sm:mb-8">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex-1 sm:flex-none sm:w-10">
                <div className={`h-1 sm:h-1.5 rounded-full transition-colors ${
                  step >= s ? "bg-zinc-100" : "bg-zinc-800"
                }`} />
              </div>
            ))}
            <span className="text-xs text-zinc-600 ml-2 shrink-0">
              {step}/3
            </span>
          </div>
        )}

        <AnimatePresence mode="wait">
          {/* Step 0: Welcome */}
          {step === 0 && (
            <motion.div
              key="welcome"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-100 mb-2">Analyze your AI risk</h1>
              <p className="text-sm text-zinc-500 mb-6 sm:mb-8">
                Select skills, provide context, get a precise risk assessment.
              </p>
              <Button onClick={() => setStep(1)}>
                Get started <ArrowRight className="h-4 w-4" />
              </Button>
            </motion.div>
          )}

          {/* Step 1: Skills */}
          {step === 1 && (
            <motion.div
              key="skills"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <h2 className="text-base sm:text-lg font-semibold text-zinc-100 mb-1">Select your skills</h2>
              <p className="text-sm text-zinc-500 mb-4 sm:mb-6">Choose the skills you use professionally.</p>

              <SkillSelector />

              <div className="flex justify-between mt-6 sm:mt-8 sticky bottom-0 py-3 bg-[#09090b]/90 backdrop-blur-sm -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 border-t border-zinc-800/50">
                <Button variant="ghost" onClick={() => setStep(0)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={() => setStep(2)} disabled={skills.length === 0}>
                  Continue <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 2: Context */}
          {step === 2 && (
            <motion.div
              key="context"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <h2 className="text-base sm:text-lg font-semibold text-zinc-100 mb-1">Work context</h2>
              <p className="text-sm text-zinc-500 mb-4 sm:mb-6">Helps improve accuracy.</p>

              <div className="max-w-xl">
                <ContextForm />
              </div>

              {error && (
                <div className="mt-4 p-3 rounded-md border border-red-500/20 bg-red-500/5 text-sm text-red-400">
                  {error}
                </div>
              )}

              <div className="flex justify-between mt-6 sm:mt-8">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button onClick={analyze} disabled={isLoading}>
                  {isLoading ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Analyzing...</>
                  ) : (
                    <>Analyze</>
                  )}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Results */}
          {step === 3 && result && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                <div>
                  <h2 className="text-base sm:text-lg font-semibold text-zinc-100">Results</h2>
                  <p className="text-xs text-zinc-600">
                    {new Date(result.analyzedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleShare}>
                    <Share2 className="h-3.5 w-3.5" /> Share
                  </Button>
                  <Button variant="ghost" size="sm" onClick={reset}>
                    <RotateCcw className="h-3.5 w-3.5" /> New
                  </Button>
                </div>
              </div>

              <p className="text-[10px] text-zinc-600 rounded border border-zinc-800 px-3 py-2">
                ⚠ Estimates, not guaranteed outcomes. AI advancement is unpredictable.
              </p>

              <ResultCard result={result} />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <ExplanationSection result={result} />
                <ActionSection result={result} />
              </div>

              <Suspense fallback={
                <div className="h-[200px] flex items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-600" />
                </div>
              }>
                <RiskCharts result={result} />
              </Suspense>

              <WhatIfSimulator />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
