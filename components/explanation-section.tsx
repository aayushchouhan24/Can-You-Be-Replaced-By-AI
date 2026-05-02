"use client";

import { motion } from "framer-motion";
import type { AnalysisResult } from "@/types";

interface ExplanationSectionProps {
  result: AnalysisResult;
}

export function ExplanationSection({ result }: ExplanationSectionProps) {
  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="rounded-md border border-zinc-800 bg-zinc-950 p-4">
        <p className="text-xs text-zinc-500 uppercase tracking-wider font-medium mb-2">Summary</p>
        <p className="text-sm text-zinc-300 leading-relaxed">{result.summary}</p>
      </div>

      {/* Reasons */}
      <div className="rounded-md border border-zinc-800 bg-zinc-950 p-4">
        <p className="text-xs text-zinc-500 uppercase tracking-wider font-medium mb-3">Why this risk level</p>
        <ul className="space-y-2.5">
          {result.reasons.map((reason, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 * i }}
              className="flex gap-3 text-sm text-zinc-400"
            >
              <span className="text-zinc-600 tabular-nums text-xs mt-0.5 shrink-0">{i + 1}.</span>
              <span className="leading-relaxed">{reason}</span>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}
