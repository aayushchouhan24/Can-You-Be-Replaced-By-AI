"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { AnimatedNumber } from "@/components/animated-number";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { AnalysisResult } from "@/types";

interface ResultCardProps {
  result: AnalysisResult;
}

export function ResultCard({ result }: ResultCardProps) {
  const [skillsExpanded, setSkillsExpanded] = useState(false);

  const riskColor =
    result.riskLevel === "critical" ? "text-[var(--fun-coral)]"
    : result.riskLevel === "high" ? "text-[var(--fun-orange)]"
    : result.riskLevel === "medium" ? "text-[#F59E0B]"
    : "text-[var(--fun-green)]";

  const riskBg =
    result.riskLevel === "critical" ? "fun-card-coral"
    : result.riskLevel === "high" ? "bg-[#FFF5E6] border-[var(--fun-orange)] shadow-[0_4px_0_0_var(--fun-orange)]"
    : result.riskLevel === "medium" ? "fun-card-yellow"
    : "fun-card-green";

  const riskEmoji =
    result.riskLevel === "critical" ? "🚨"
    : result.riskLevel === "high" ? "😰"
    : result.riskLevel === "medium" ? "🤔"
    : "😎";

  const mascotSrc =
    result.risk <= 40 ? "/mascots/robot-happy.png" : "/mascots/robot-worried.png";

  return (
    <div className="space-y-4">
      {/* Robot reaction */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", duration: 0.6 }}
        className={`fun-card ${riskBg} p-5 flex items-center gap-5`}
      >
        <div className="w-20 h-20 sm:w-24 sm:h-24 shrink-0">
          <img
            src={mascotSrc}
            alt="Robot reaction"
            width={96}
            height={96}
            className="drop-shadow-lg animate-float"
          />
        </div>
        <div>
          <p className="text-sm font-bold text-[var(--muted-foreground)]">The robot says...</p>
          <p className="text-lg sm:text-xl font-extrabold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
            {result.risk <= 30 ? "You're pretty safe! Nice job 🎉"
            : result.risk <= 50 ? "Hmm, keep an eye on things 👀"
            : result.risk <= 70 ? "Getting a bit risky... time to upskill! 💪"
            : "Yikes! You should definitely take action 🚀"}
          </p>
        </div>
      </motion.div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="fun-card fun-card-blue p-4 sm:p-5"
        >
          <p className="text-xs text-[var(--muted-foreground)] font-bold uppercase tracking-wider mb-2">⏰ Time Until Automated</p>
          <div className="flex items-baseline gap-1">
            <AnimatedNumber value={result.time} decimals={1} className={`text-2xl sm:text-3xl font-black ${riskColor}`} />
            <span className="text-sm text-[var(--muted-foreground)] font-bold">yrs</span>
          </div>
          <p className="text-xs text-[var(--muted-foreground)] mt-1 font-medium">±{result.uncertainty} yrs</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className={`fun-card ${riskBg} p-4 sm:p-5`}
        >
          <p className="text-xs text-[var(--muted-foreground)] font-bold uppercase tracking-wider mb-2">{riskEmoji} AI Replacement Risk</p>
          <AnimatedNumber value={result.risk} suffix="%" className={`text-2xl sm:text-3xl font-black ${riskColor}`} />
          <p className="text-xs text-[var(--muted-foreground)] mt-1 font-medium">model estimate</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="fun-card p-4 sm:p-5"
        >
          <p className="text-xs text-[var(--muted-foreground)] font-bold uppercase tracking-wider mb-2">📊 Threat Level</p>
          <span className={`inline-flex px-3 py-1 rounded-full text-xs font-bold border-2 ${
            result.riskLevel === "critical" ? "bg-[#FFF0F3] border-[var(--fun-coral)] text-[var(--fun-coral)]"
            : result.riskLevel === "high" ? "bg-[#FFF5E6] border-[var(--fun-orange)] text-[var(--fun-orange)]"
            : result.riskLevel === "medium" ? "bg-[#FFF8E0] border-[#F59E0B] text-[#8B7300]"
            : "bg-[#E0FFF5] border-[var(--fun-green)] text-[#008060]"
          }`}>
            {result.riskLevel.toUpperCase()}
          </span>
          <div className="mt-3">
            <div className="flex justify-between items-center mb-1">
              <span className="text-[10px] uppercase font-bold text-[var(--muted-foreground)] tracking-wide">AI Confidence</span>
              <span className="text-xs text-[var(--muted-foreground)] font-bold tabular-nums">{result.confidence}%</span>
            </div>
            <div className="w-full h-3 bg-white rounded-full overflow-hidden border-2 border-[var(--border)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${result.confidence}%` }}
                transition={{ delay: 0.4, duration: 0.8 }}
                className={`h-full rounded-r-full ${
                  result.riskLevel === "critical" ? "bg-[var(--fun-coral)]"
                  : result.riskLevel === "high" ? "bg-[var(--fun-orange)]"
                  : result.riskLevel === "medium" ? "bg-[#F59E0B]"
                  : "bg-[var(--fun-green)]"
                }`}
              />
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="fun-card fun-card-purple p-4 sm:p-5"
        >
          <p className="text-xs text-[var(--muted-foreground)] font-bold uppercase tracking-wider mb-2">📈 AI Capability Trend</p>
          <p className={`text-sm font-extrabold capitalize ${
            result.trend === "increasing" ? "text-[var(--fun-coral)]"
            : result.trend === "decreasing" ? "text-[var(--fun-green)]"
            : "text-[var(--muted-foreground)]"
          }`}>
            {result.trend === "increasing" ? "📈 " : result.trend === "decreasing" ? "📉 " : "➡️ "}
            {result.trend}
          </p>
          <p className="text-xs text-[var(--muted-foreground)] mt-1 font-medium">
            {result.trend === "increasing" ? "AI is advancing fast here!"
            : result.trend === "decreasing" ? "Things are calming down"
            : "Steady pace for now"}
          </p>
        </motion.div>
      </div>

      {/* Skills Map Section — collapsible */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="fun-card bg-white p-5 sm:p-6"
      >
        {/* Header row with collapse toggle */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
              Skill Map 🗺️
            </h3>
            <p className="text-xs text-[var(--muted-foreground)] font-medium">How your expertise stacks up</p>
          </div>
          <button
            onClick={() => setSkillsExpanded(v => !v)}
            className="flex items-center gap-1.5 text-xs font-bold text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors px-3 py-1.5 rounded-xl bg-slate-50 border border-[var(--border)] hover:bg-slate-100"
          >
            {skillsExpanded ? (
              <><ChevronUp className="w-3.5 h-3.5" /> Collapse</>
            ) : (
              <><ChevronDown className="w-3.5 h-3.5" /> Expand</>
            )}
          </button>
        </div>

        {skillsExpanded ? (
          /* Expanded: full pill grid */
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-wrap gap-2"
          >
            {Object.entries(result.proficiency).map(([skill, value]) => {
              const levelColor =
                value > 85 ? "bg-[#FFF0F3] text-[var(--fun-coral)] border-[var(--fun-coral)]" :
                value > 65 ? "bg-[#F3E8FF] text-[#7E22CE] border-[#7E22CE]" :
                value > 40 ? "bg-[#DBEAFE] text-[#1D4ED8] border-[#1D4ED8]" :
                "bg-slate-100 text-slate-600 border-slate-300";

              const levelLabel =
                value > 85 ? "Master" :
                value > 65 ? "Expert" :
                value > 40 ? "Pro" :
                "Beginner";

              return (
                <div
                  key={skill}
                  className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black flex items-center gap-2 transition-transform hover:scale-105 ${levelColor}`}
                >
                  <span>{skill}</span>
                  <span className="opacity-50 text-[10px]">{value}%</span>
                  <span className="px-1.5 py-0.5 rounded-lg bg-white/50 text-[9px] uppercase tracking-tighter">
                    {levelLabel}
                  </span>
                </div>
              );
            })}
          </motion.div>
        ) : (
          /* Collapsed: single scrollable line */
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex gap-2 overflow-x-auto pb-1 no-scrollbar"
            style={{ scrollbarWidth: "none" }}
          >
            {Object.entries(result.proficiency).map(([skill, value]) => {
              const levelColor =
                value > 85 ? "bg-[#FFF0F3] text-[var(--fun-coral)] border-[var(--fun-coral)]" :
                value > 65 ? "bg-[#F3E8FF] text-[#7E22CE] border-[#7E22CE]" :
                value > 40 ? "bg-[#DBEAFE] text-[#1D4ED8] border-[#1D4ED8]" :
                "bg-slate-100 text-slate-600 border-slate-300";

              return (
                <div
                  key={skill}
                  className={`px-2.5 py-1 rounded-lg border-2 text-xs font-bold whitespace-nowrap flex-shrink-0 ${levelColor}`}
                >
                  {skill}
                </div>
              );
            })}
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
