"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useMemo } from "react";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import type { PipelineStep } from "@/store/useAnalyzerStore";
import {
  Search, Brain, FileText, Wifi, Check, X, Loader2, Clock, Globe, Zap,
} from "lucide-react";

const STEP_ICONS: Record<string, React.ReactNode> = {
  queries: <Zap className="w-4 h-4" />,
  connect: <Wifi className="w-4 h-4" />,
  search: <Search className="w-4 h-4" />,
  analyze: <Brain className="w-4 h-4" />,
  report: <FileText className="w-4 h-4" />,
};

const PHASE_COLORS: Record<string, string> = {
  idle: "var(--fun-blue)",
  connecting: "var(--fun-purple)",
  searching: "var(--fun-blue)",
  analyzing: "var(--fun-coral)",
  done: "var(--fun-green)",
  error: "var(--fun-coral)",
};

const TIPS = [
  "AI can write code, but it can't understand your client's vague requirements 😅",
  "The most AI-resistant skill? Explaining to your boss why the deadline slipped 🤷",
  "70% of developers say AI helps them code faster, not replace them 🚀",
  "The best prompt engineers? People who already know how to Google well 🔎",
  "AI hallucinates more than your colleague after a Friday happy hour 🍻",
  "Three.js developers sleep well — AI can barely draw a cube in WebGL 🧊",
  "AI can generate 1000 lines of code... and 1000 bugs with it 🐛",
  "The real AI risk? Not knowing what AI can't do 🤔",
];

function StatusIcon({ status }: { status: PipelineStep["status"] }) {
  switch (status) {
    case "done":
      return (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="w-5 h-5 rounded-full bg-[var(--fun-green)] flex items-center justify-center"
        >
          <Check className="w-3 h-3 text-white" strokeWidth={3} />
        </motion.div>
      );
    case "active":
      return (
        <div className="w-5 h-5 rounded-full border-2 border-[var(--fun-blue)] flex items-center justify-center">
          <Loader2 className="w-3 h-3 text-[var(--fun-blue)] animate-spin" />
        </div>
      );
    case "failed":
      return (
        <div className="w-5 h-5 rounded-full bg-[var(--fun-coral)] flex items-center justify-center">
          <X className="w-3 h-3 text-white" strokeWidth={3} />
        </div>
      );
    default:
      return (
        <div className="w-5 h-5 rounded-full border-2 border-[var(--border)] bg-[var(--muted)]" />
      );
  }
}

function ElapsedTime({ startedAt }: { startedAt: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!startedAt) return;
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  return (
    <div className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] font-bold">
      <Clock className="w-3.5 h-3.5" />
      {mins > 0 ? mins + "m " : ""}{secs}s
    </div>
  );
}

export function AnalyzingScreen() {
  const { progress, skills } = useAnalyzerStore();
  const [tipIdx, setTipIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setTipIdx((i) => (i + 1) % TIPS.length), 6000);
    return () => clearInterval(timer);
  }, []);

  const phaseColor = PHASE_COLORS[progress.phase] || "var(--fun-blue)";

  const progressPercent = useMemo(() => {
    const doneCount = progress.steps.filter((s) => s.status === "done").length;
    const activeCount = progress.steps.filter((s) => s.status === "active").length;
    const total = progress.steps.length || 4;
    // Each done step = full weight, active step = half weight
    const searchProgress = progress.searchesTotal > 0
      ? (progress.searchesDone / progress.searchesTotal) * 0.4
      : 0;
    const stepProgress = ((doneCount + activeCount * 0.5) / total) * 0.6;
    return Math.min(95, Math.round((stepProgress + searchProgress) * 100));
  }, [progress]);

  const phaseEmoji = progress.phase === "connecting" ? "🔌" : progress.phase === "searching" ? "🔍" : progress.phase === "analyzing" ? "🧠" : progress.phase === "done" ? "✅" : "⚡";
  const phaseLabel = progress.phase === "connecting" ? "Connecting to browser..." : progress.phase === "searching" ? "Researching your skills..." : progress.phase === "analyzing" ? "AI is analyzing..." : progress.phase === "done" ? "Almost done!" : "Starting...";

  return (
    <div className="fixed inset-0 z-[90] bg-[var(--background)]">
      <div className="h-full flex flex-col items-center justify-center px-6 max-w-lg mx-auto">

        {/* ── Phase indicator + Orb ── */}
        <div className="relative w-32 h-32 mb-8">
          {/* Outer pulse ring */}
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{ border: "3px solid " + phaseColor, opacity: 0.2 }}
            animate={{ scale: [1, 1.3, 1], opacity: [0.2, 0, 0.2] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          />
          {/* Spinning ring */}
          <motion.div
            className="absolute inset-0 rounded-full border-[3px] border-dashed"
            style={{ borderColor: phaseColor }}
            animate={{ rotate: 360 }}
            transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
          />
          {/* Inner glow */}
          <motion.div
            className="absolute inset-4 rounded-full flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, " + phaseColor + "10, " + phaseColor + "25)" }}
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <AnimatePresence mode="wait">
              <motion.span
                key={progress.phase}
                initial={{ scale: 0, rotate: -15 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0, rotate: 15 }}
                transition={{ duration: 0.25 }}
                className="text-4xl"
              >
                {phaseEmoji}
              </motion.span>
            </AnimatePresence>
          </motion.div>
        </div>

        {/* ── Phase label ── */}
        <AnimatePresence mode="wait">
          <motion.p
            key={progress.phase}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="text-lg font-black mb-1"
            style={{ color: phaseColor, fontFamily: "var(--font-outfit)" }}
          >
            {phaseLabel}
          </motion.p>
        </AnimatePresence>

        {/* Search counter */}
        {progress.searchesTotal > 0 && (
          <p className="text-xs font-bold text-[var(--muted-foreground)] mb-5">
            <Globe className="w-3.5 h-3.5 inline mr-1" />
            Searched {progress.searchesDone} of {progress.searchesTotal} sources
          </p>
        )}

        {/* ── Progress bar ── */}
        <div className="w-full mb-8">
          <div className="h-2.5 bg-[var(--muted)] rounded-full overflow-hidden border border-[var(--border)]">
            <motion.div
              className="h-full rounded-full"
              style={{ background: `linear-gradient(90deg, ${phaseColor}, color-mix(in srgb, ${phaseColor} 80%, transparent))` }} animate={{ width: progressPercent + "%" }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[10px] font-bold text-[var(--muted-foreground)] uppercase tracking-wider">
              {progressPercent}% complete
            </span>
            <ElapsedTime startedAt={progress.startedAt} />
          </div>
        </div>

        {/* ── Pipeline Steps ── */}
        <div className="w-full fun-card p-4 mb-6">
          <div className="space-y-3">
            {progress.steps.map((step, i) => (
              <motion.div
                key={step.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1, duration: 0.2 }}
                className="flex items-start gap-3"
              >
                <StatusIcon status={step.status} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[var(--muted-foreground)]">
                      {STEP_ICONS[step.id]}
                    </span>
                    <p className={`text-sm font-bold truncate ${step.status === "done" ? "text-[var(--fun-green)]" :
                      step.status === "active" ? "text-[var(--foreground)]" :
                        step.status === "failed" ? "text-[var(--fun-coral)]" :
                          "text-[var(--muted-foreground)]"
                      }`}>
                      {step.label}
                    </p>
                  </div>
                  {step.detail && step.status !== "pending" && (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-[10px] text-[var(--muted-foreground)] font-semibold mt-0.5 ml-6 truncate"
                    >
                      {step.detail}
                    </motion.p>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>


        {/* ── Skills being analyzed ── */}
        <div className="flex flex-wrap gap-1.5 justify-center mb-6 max-w-md">
          {skills.slice(0, 12).map((skill, i) => (
            <motion.span
              key={skill}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.5 + i * 0.05 }}
              className="px-2 py-0.5 rounded-full text-[10px] font-bold border"
              style={{
                borderColor: phaseColor + "40",
                background: phaseColor + "08",
                color: phaseColor,
              }}
            >
              {skill}
            </motion.span>
          ))}
          {skills.length > 12 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold text-[var(--muted-foreground)] bg-[var(--muted)]">
              +{skills.length - 12} more
            </span>
          )}
        </div>

        {/* ── Fun tip ── */}
        <div className="max-w-sm">
          <AnimatePresence mode="wait">
            <motion.div
              key={tipIdx}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3 }}
              className="fun-card bg-white p-3.5 text-center border-2 border-slate-100"
            >
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">
                💡 Did you know?
              </p>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                {TIPS[tipIdx]}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
