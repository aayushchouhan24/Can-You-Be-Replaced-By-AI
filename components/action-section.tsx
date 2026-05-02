"use client";

import { motion } from "framer-motion";
import type { AnalysisResult } from "@/types";

interface ActionSectionProps {
  result: AnalysisResult;
}

export function ActionSection({ result }: ActionSectionProps) {
  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-950 p-4">
      <p className="text-xs text-zinc-500 uppercase tracking-wider font-medium mb-3">Action plan</p>
      <ul className="space-y-2.5">
        {result.actions.map((action, i) => (
          <motion.li
            key={i}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 * i }}
            className="flex gap-3 text-sm text-zinc-300"
          >
            <span className="text-zinc-600 shrink-0 mt-px">→</span>
            <span className="leading-relaxed">{action}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
