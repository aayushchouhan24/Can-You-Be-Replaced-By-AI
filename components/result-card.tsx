"use client";

import { motion } from "framer-motion";
import { AnimatedNumber } from "@/components/animated-number";
import type { AnalysisResult } from "@/types";

interface ResultCardProps {
  result: AnalysisResult;
}

export function ResultCard({ result }: ResultCardProps) {
  const riskColor =
    result.riskLevel === "critical" ? "text-red-400"
    : result.riskLevel === "high" ? "text-orange-400"
    : result.riskLevel === "medium" ? "text-amber-400"
    : "text-emerald-400";

  const riskBg =
    result.riskLevel === "critical" ? "bg-red-500/10"
    : result.riskLevel === "high" ? "bg-orange-500/10"
    : result.riskLevel === "medium" ? "bg-amber-500/10"
    : "bg-emerald-500/10";

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-zinc-800 rounded-lg overflow-hidden border border-zinc-800">
      {/* Time to Impact */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="bg-zinc-950 p-4 sm:p-5"
      >
        <p className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-wider mb-2">Projected impact</p>
        <div className="flex items-baseline gap-1">
          <AnimatedNumber value={result.time} decimals={1} className={`text-2xl sm:text-3xl font-bold ${riskColor}`} />
          <span className="text-xs sm:text-sm text-zinc-500">yrs</span>
        </div>
        <p className="text-[10px] text-zinc-600 mt-1">±{result.uncertainty} yrs</p>
      </motion.div>

      {/* Risk % */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15 }}
        className="bg-zinc-950 p-4 sm:p-5"
      >
        <p className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-wider mb-2">Risk</p>
        <AnimatedNumber value={result.risk} suffix="%" className={`text-2xl sm:text-3xl font-bold ${riskColor}`} />
        <p className="text-[10px] text-zinc-600 mt-1">model estimate</p>
      </motion.div>

      {/* Risk Level */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="bg-zinc-950 p-4 sm:p-5"
      >
        <p className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-wider mb-2">Level</p>
        <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${riskBg} ${riskColor}`}>
          {result.riskLevel.toUpperCase()}
        </span>
        <div className="mt-2 sm:mt-3 flex items-center gap-2">
          <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${result.confidence}%` }}
              transition={{ delay: 0.4, duration: 0.8 }}
              className="h-full bg-zinc-500 rounded-full"
            />
          </div>
          <span className="text-[10px] text-zinc-600 tabular-nums">{result.confidence}%</span>
        </div>
      </motion.div>

      {/* Trend */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.25 }}
        className="bg-zinc-950 p-4 sm:p-5"
      >
        <p className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-wider mb-2">Trend</p>
        <p className={`text-sm font-medium capitalize ${
          result.trend === "increasing" ? "text-red-400"
          : result.trend === "decreasing" ? "text-emerald-400"
          : "text-zinc-400"
        }`}>
          {result.trend}
        </p>
        <p className="text-[10px] text-zinc-600 mt-1">
          {result.trend === "increasing" ? "Rapidly advancing"
          : result.trend === "decreasing" ? "Slowing"
          : "Steady"}
        </p>
      </motion.div>
    </div>
  );
}
