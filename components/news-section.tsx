"use client";
import { motion } from "framer-motion";
import { Newspaper, ExternalLink } from "lucide-react";
import type { AnalysisResult } from "@/types";

interface NewsSectionProps {
  result: AnalysisResult;
}

export function NewsSection({ result }: NewsSectionProps) {
  if (!result.news || result.news.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="fun-card fun-card-blue p-4 sm:p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs text-[var(--fun-blue)] font-black uppercase tracking-wider flex items-center gap-2">
          <Newspaper className="w-4 h-4" /> Latest Industry News
        </p>
        <span className="text-[10px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full font-bold animate-pulse">
          LIVE UPDATES
        </span>
      </div>

      <div className="space-y-3">
        {result.news.map((item, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 * i }}
            className="group flex gap-3 p-3 bg-white/60 hover:bg-white rounded-xl border border-blue-100 transition-all cursor-pointer shadow-sm"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-500 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
              <ExternalLink className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-[var(--foreground)] leading-snug group-hover:text-[var(--fun-blue)] transition-colors">
                {item}
              </p>
              <p className="text-[10px] text-[var(--muted-foreground)] mt-1 font-medium">
                Reported {new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}
