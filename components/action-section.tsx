"use client";

import { motion } from "framer-motion";
import type { AnalysisResult } from "@/types";

interface ActionSectionProps {
  result: AnalysisResult;
}

export function ActionSection({ result }: ActionSectionProps) {
  return (
    <div className="fun-card fun-card-green p-4">
      <p className="text-xs text-[#008060] font-bold uppercase tracking-wider mb-3">🚀 Action plan</p>
      <ul className="space-y-3">
        {result.actions.map((action, i) => (
          <motion.li
            key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 * i }}
            className="flex gap-3 text-sm text-[var(--foreground)]"
          >
            <span className="w-6 h-6 rounded-full bg-[var(--fun-green)] text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-sm">
              {i + 1}
            </span>
            <span className="leading-relaxed font-medium">{action}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
