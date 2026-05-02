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
    { name: "Automation", value: Math.round(result.components.automationWeight * 100), color: "#ef4444" },
    { name: "Market", value: Math.round(result.components.marketTrend * 100), color: "#f97316" },
    { name: "AI Growth", value: Math.round(result.components.aiGrowth * 100), color: "#eab308" },
    { name: "Repeat.", value: Math.round(result.components.repeatability * 100), color: "#a855f7" },
  ], [result.components]);

  const radarData = useMemo(() => [
    { subject: "Human", protection: Math.round(result.components.humanDependency * 100), exposure: Math.round((1 - result.components.humanDependency) * 100) },
    { subject: "Complex.", protection: Math.round(result.components.complexity * 100), exposure: Math.round((1 - result.components.complexity) * 100) },
    { subject: "Unique", protection: Math.round(result.components.uniquenessFactor * 100), exposure: Math.round((1 - result.components.uniquenessFactor) * 100) },
    { subject: "Creative", protection: Math.round((1 - result.components.repeatability) * 100), exposure: Math.round(result.components.repeatability * 100) },
    { subject: "Low Auto", protection: Math.round((1 - result.components.automationWeight) * 100), exposure: Math.round(result.components.automationWeight * 100) },
  ], [result.components]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
      {/* Bar */}
      <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3 sm:p-4">
        <p className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-wider font-medium mb-3">Risk composition</p>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={barData} layout="vertical" margin={{ left: 0, right: 10 }}>
            <XAxis type="number" domain={[0, 100]} tick={{ fill: "#52525b", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" tick={{ fill: "#71717a", fontSize: 10 }} width={55} axisLine={false} tickLine={false} />
            <RechartsTooltip
              contentStyle={{ backgroundColor: "#18181b", border: "1px solid #27272a", borderRadius: "6px", color: "#fff", fontSize: "11px" }}
              formatter={(value: number) => [`${value}%`, "Score"]}
            />
            <Bar dataKey="value" radius={[0, 3, 3, 0]} barSize={12}>
              {barData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.7} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Radar */}
      <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3 sm:p-4">
        <p className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-wider font-medium mb-3">Protection vs exposure</p>
        <ResponsiveContainer width="100%" height={160}>
          <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="60%">
            <PolarGrid stroke="#27272a" />
            <PolarAngleAxis dataKey="subject" tick={{ fill: "#71717a", fontSize: 9 }} />
            <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
            <Radar name="Protection" dataKey="protection" stroke="#71717a" fill="#71717a" fillOpacity={0.15} strokeWidth={1.5} />
            <Radar name="Exposure" dataKey="exposure" stroke="#ef4444" fill="#ef4444" fillOpacity={0.1} strokeWidth={1.5} />
            <Legend wrapperStyle={{ fontSize: "10px", color: "#71717a" }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
