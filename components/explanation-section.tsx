"use client";

import { motion } from "framer-motion";
import type { AnalysisResult } from "@/types";

interface ExplanationSectionProps {
  result: AnalysisResult;
}

const REASON_EMOJI = ["🔍", "💡", "⚡", "🎯", "🧠", "📌", "🔬", "📊"];

export function ExplanationSection({ result }: ExplanationSectionProps) {
  return (
    <div className="space-y-4">
      {/* Summary — Speech Bubble */}
      <div className="speech-bubble">
        <p className="text-xs text-[var(--fun-blue)] font-bold uppercase tracking-wider mb-2">💬 Summary</p>
        <p className="text-sm text-[var(--foreground)] leading-relaxed font-medium">{result.summary}</p>
      </div>

      {/* Reasons */}
      <div className="fun-card fun-card-blue p-4">
        <p className="text-xs text-[var(--fun-blue)] font-bold uppercase tracking-wider mb-3">🤔 Why this risk level</p>
        <ul className="space-y-3">
          {result.reasons.map((reason, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 * i }}
              className="flex gap-3 text-sm text-[var(--foreground)]"
            >
              <span className="text-base shrink-0">{REASON_EMOJI[i % REASON_EMOJI.length]}</span>
              <span className="leading-relaxed font-medium">{reason}</span>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}
