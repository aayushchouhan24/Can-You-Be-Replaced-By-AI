"use client";

import { motion } from "framer-motion";
import type { AnalysisResult } from "@/types";

interface ActionSectionProps {
  result: AnalysisResult;
}

export function ActionSection({ result }: ActionSectionProps) {
  return (
    <div className="flex-1 h-full fun-card fun-card-green p-4 sm:p-6 flex flex-col">
      <p className="text-xs text-[#008060] font-black uppercase tracking-wider mb-4 flex items-center gap-2">
        <span className="text-xl">🚀</span> Action plan
      </p>
      <ul className="space-y-4">
        {result.actions.map((action, i) => (
          <motion.li
            key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 * i }}
            className="flex gap-3 sm:gap-4 items-start bg-white/60 p-3 rounded-xl border border-[#A3F5D8]"
          >
            <span className="w-8 h-8 rounded-full bg-[var(--fun-green)] text-white text-sm font-black flex items-center justify-center shrink-0 shadow-[0_2px_0_0_#008060] rotate-[-5deg]">
              {i + 1}
            </span>
            <span className="text-sm text-[var(--foreground)] leading-relaxed font-bold mt-1">{action}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
