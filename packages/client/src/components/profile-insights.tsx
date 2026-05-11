"use client";

import { motion } from "framer-motion";
import { AlertTriangle, Shield, Search, Scale, Brain, Eye } from "lucide-react";
import type { AnalysisResult } from "@/types";

interface ProfileInsightsProps {
  result: AnalysisResult;
}

function MetricBar({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  const pct = Math.round(value * 100);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--foreground)]">
          {icon}
          {label}
        </div>
        <span className={`text-xs font-black tabular-nums ${color}`}>{pct}%</span>
      </div>
      <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-[var(--border)]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ delay: 0.3, duration: 0.6 }}
          className={`h-full rounded-r-full ${
            pct >= 70 ? "bg-[var(--fun-green)]"
            : pct >= 40 ? "bg-[#F59E0B]"
            : "bg-[var(--fun-coral)]"
          }`}
        />
      </div>
    </div>
  );
}

export function ProfileInsights({ result }: ProfileInsightsProps) {
  const pr = result.profileRealism;
  const eq = result.evidenceQuality;
  const ct = result.contradictions;

  if (!pr && !eq) return null;

  return (
    <div className="space-y-4">
      {/* Profile Credibility Card */}
      {pr && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className={`fun-card p-4 sm:p-5 ${
            pr.credibilityScore >= 0.7 ? "fun-card-green"
            : pr.credibilityScore >= 0.45 ? "fun-card-yellow"
            : "fun-card-coral"
          }`}
        >
          <div className="flex items-center gap-2 mb-4">
            <Eye className="w-4 h-4" />
            <p className="text-xs font-black uppercase tracking-wider">
              🔎 Profile Credibility Assessment
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <MetricBar
              label="Credibility"
              value={pr.credibilityScore}
              icon={<Shield className="w-3 h-3" />}
              color={pr.credibilityScore >= 0.7 ? "text-[#008060]" : pr.credibilityScore >= 0.45 ? "text-[#8B7300]" : "text-[var(--fun-coral)]"}
            />
            <MetricBar
              label="Specialization"
              value={pr.specializationDepth}
              icon={<Brain className="w-3 h-3" />}
              color={pr.specializationDepth >= 0.6 ? "text-[#008060]" : "text-[#8B7300]"}
            />
            <MetricBar
              label="Domain Consistency"
              value={pr.domainConsistency}
              icon={<Scale className="w-3 h-3" />}
              color={pr.domainConsistency >= 0.6 ? "text-[#008060]" : "text-[#8B7300]"}
            />
            <MetricBar
              label="Inflation Risk"
              value={pr.inflationRisk}
              icon={<AlertTriangle className="w-3 h-3" />}
              color={pr.inflationRisk <= 0.3 ? "text-[#008060]" : pr.inflationRisk <= 0.5 ? "text-[#8B7300]" : "text-[var(--fun-coral)]"}
            />
          </div>

          {/* Domain pills */}
          {pr.primaryDomains.length > 0 && (
            <div className="mb-3">
              <p className="text-[10px] uppercase font-bold text-[var(--muted-foreground)] tracking-wider mb-1.5">
                Primary Domains ({pr.domainCount} total)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {pr.primaryDomains.map(d => (
                  <span key={d} className="px-2 py-0.5 rounded-lg bg-white/60 border border-[var(--border)] text-[10px] font-bold text-[var(--foreground)] capitalize">
                    {d.replace("_", " ")}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          {pr.notes.length > 0 && (
            <div className="space-y-1.5">
              {pr.notes.map((note, i) => (
                <p key={i} className="text-xs text-[var(--foreground)] leading-relaxed font-medium flex gap-2">
                  <span className="shrink-0">{pr.inflationRisk > 0.3 ? "⚠️" : "ℹ️"}</span>
                  {note}
                </p>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Evidence Quality Card */}
      {eq && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="fun-card fun-card-purple p-4 sm:p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4" />
              <p className="text-xs font-black uppercase tracking-wider">
                🔬 Evidence Quality
              </p>
            </div>
            <span className={`text-sm font-black tabular-nums ${
              eq.strength >= 0.7 ? "text-[#008060]"
              : eq.strength >= 0.4 ? "text-[#7E22CE]"
              : "text-[var(--fun-coral)]"
            }`}>
              {Math.round(eq.strength * 100)}%
            </span>
          </div>

          <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-[var(--border)] mb-3">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${eq.strength * 100}%` }}
              transition={{ delay: 0.4, duration: 0.6 }}
              className={`h-full rounded-r-full ${
                eq.strength >= 0.7 ? "bg-[var(--fun-green)]"
                : eq.strength >= 0.4 ? "bg-[#7E22CE]"
                : "bg-[var(--fun-coral)]"
              }`}
            />
          </div>

          <div className="space-y-1">
            {eq.weaknesses.map((w, i) => (
              <p key={i} className="text-xs text-[var(--foreground)] leading-relaxed font-medium flex gap-2">
                <span className="shrink-0">📝</span>
                {w}
              </p>
            ))}
          </div>
        </motion.div>
      )}

      {/* Contradictions Card */}
      {ct && ct.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="fun-card fun-card-yellow p-4 sm:p-5"
        >
          <p className="text-xs font-black uppercase tracking-wider text-[#8B7300] mb-3 flex items-center gap-2">
            <span>⚡</span> Conflicting Evidence ({ct.length})
          </p>

          <div className="space-y-3">
            {ct.slice(0, 4).map((c, i) => (
              <div key={i} className="bg-white/60 rounded-xl border border-[#F59E0B]/30 p-3">
                <p className="text-[10px] uppercase font-bold text-[#8B7300] tracking-wider mb-1.5">
                  {c.topic}
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  <p className="text-xs text-[var(--foreground)] font-medium flex gap-1.5">
                    <span className="text-[var(--fun-green)] shrink-0">✓</span>
                    <span>"{c.claimA}" <span className="text-[var(--muted-foreground)]">— {c.sourceA}</span></span>
                  </p>
                  <p className="text-xs text-[var(--foreground)] font-medium flex gap-1.5">
                    <span className="text-[var(--fun-coral)] shrink-0">✗</span>
                    <span>"{c.claimB}" <span className="text-[var(--muted-foreground)]">— {c.sourceB}</span></span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
