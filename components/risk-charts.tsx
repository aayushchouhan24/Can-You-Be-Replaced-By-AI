"use client";

import { useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend,
  Tooltip as RechartsTooltip,
} from "recharts";
import type { AnalysisResult } from "@/types";

interface RiskChartsProps {
  result: AnalysisResult;
}

export function RiskCharts({ result }: RiskChartsProps) {
  const barData = useMemo(() => [
    { name: "Automation", value: Math.round(result.components.automationWeight * 100), color: "#EF476F" },
    { name: "Market", value: Math.round(result.components.marketTrend * 100), color: "#FF9F43" },
    { name: "AI Growth", value: Math.round(result.components.aiGrowth * 100), color: "#FFD166" },
    { name: "Repeat.", value: Math.round(result.components.repeatability * 100), color: "#7B61FF" },
  ], [result.components]);

  const radarData = useMemo(() => [
    { subject: "Human", protection: Math.round(result.components.humanDependency * 100), exposure: Math.round((1 - result.components.humanDependency) * 100) },
    { subject: "Complex.", protection: Math.round(result.components.complexity * 100), exposure: Math.round((1 - result.components.complexity) * 100) },
    { subject: "Unique", protection: Math.round(result.components.uniquenessFactor * 100), exposure: Math.round((1 - result.components.uniquenessFactor) * 100) },
    { subject: "Creative", protection: Math.round((1 - result.components.repeatability) * 100), exposure: Math.round(result.components.repeatability * 100) },
    { subject: "Low Auto", protection: Math.round((1 - result.components.automationWeight) * 100), exposure: Math.round(result.components.automationWeight * 100) },
  ], [result.components]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Bar */}
      <div className="fun-card fun-card-coral p-4 sm:p-5">
        <p className="text-xs text-[var(--fun-coral)] font-bold uppercase tracking-wider mb-3">📊 Risk composition</p>
        <ResponsiveContainer width="100%" height={170}>
          <BarChart data={barData} layout="vertical" margin={{ left: 0, right: 10 }}>
            <XAxis type="number" domain={[0, 100]} tick={{ fill: "#6B7280", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" tick={{ fill: "#2B2D42", fontSize: 11, fontWeight: 600 }} width={70} axisLine={false} tickLine={false} />
            <RechartsTooltip
              contentStyle={{ backgroundColor: "#ffffff", border: "2px solid #E5DDD0", borderRadius: "12px", color: "#2B2D42", fontSize: "12px", fontWeight: 600, boxShadow: "0 4px 0 0 #E5DDD0" }}
              formatter={(value: number) => [`${value}%`, "Score"]}
            />
            <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={16}>
              {barData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.85} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Radar */}
      <div className="fun-card fun-card-purple p-4 sm:p-5">
        <p className="text-xs text-[var(--fun-purple)] font-bold uppercase tracking-wider mb-3">🛡️ Protection vs exposure</p>
        <ResponsiveContainer width="100%" height={170}>
          <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="60%">
            <PolarGrid stroke="#D5C5F5" />
            <PolarAngleAxis dataKey="subject" tick={{ fill: "#2B2D42", fontSize: 10, fontWeight: 600 }} />
            <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
            <Radar name="Protection" dataKey="protection" stroke="#06D6A0" fill="#06D6A0" fillOpacity={0.2} strokeWidth={2} />
            <Radar name="Exposure" dataKey="exposure" stroke="#EF476F" fill="#EF476F" fillOpacity={0.15} strokeWidth={2} />
            <Legend wrapperStyle={{ fontSize: "11px", color: "#2B2D42", fontWeight: 600 }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
