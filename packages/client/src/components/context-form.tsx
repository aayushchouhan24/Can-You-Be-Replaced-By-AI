"use client";

import { Slider } from "@/components/ui/slider";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { useState } from "react";

const INTERACTION_LABELS = ["None", "Rare", "Some", "Regular", "Frequent", "Heavy"];
const INTERACTION_EMOJI = ["🚫", "🙈", "👋", "🤝", "💬", "🗣️"];
const CREATIVITY_LABELS = ["", "Repetitive", "Mostly routine", "Balanced", "Creative", "Purely creative"];
const CREATIVITY_EMOJI = ["", "🔄", "📋", "⚖️", "🎨", "🎭"];

function RatingRow({
  label,
  value,
  onChange,
  labels,
  emoji,
  includeZero = false,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  labels: string[];
  emoji: string[];
  includeZero?: boolean;
}) {
  const options = includeZero ? [0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5];

  return (
    <div className="fun-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-bold text-[var(--foreground)]">{label}</p>
        <span className="text-xs font-bold text-[var(--fun-blue)] flex items-center gap-1">
          {emoji[value]} {labels[value]}
        </span>
      </div>
      <div className="flex gap-1.5 sm:gap-2">
        {options.map((n) => (
          <button
            key={n}
            onClick={() => onChange(n)}
            className={`flex-1 h-10 sm:h-11 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all border-2 ${
              value === n
                ? "bg-[var(--fun-blue)] text-white border-[var(--fun-blue)] shadow-[0_3px_0_0_#2D46B0] scale-105"
                : n <= value
                  ? "bg-[#C5D2F5] text-[var(--fun-blue)] border-[#C5D2F5]"
                  : "bg-white text-[var(--muted-foreground)] border-[var(--border)] hover:border-[var(--fun-blue)] hover:text-[var(--fun-blue)]"
            }`}
          >
            {emoji[n]}
          </button>
        ))}
      </div>
      <div className="flex justify-between mt-2 text-[10px] sm:text-xs text-[var(--muted-foreground)] font-medium">
        <span>{labels[includeZero ? 0 : 1]}</span><span>{labels[5]}</span>
      </div>
    </div>
  );
}

export function ContextForm() {
  const { context, setContext } = useAnalyzerStore();
  const [aboutLength, setAboutLength] = useState(context.about?.length || 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Work Environment */}
      <div className="fun-card p-4 sm:p-5">
        <p className="text-sm font-bold text-[var(--foreground)] mb-3">Work environment 🏢</p>
        <Tabs
          value={context.workType}
          onValueChange={(v) =>
            setContext({ workType: v as "not-working" | "solo" | "team" | "manager" })
          }
        >
          <TabsList className="w-full grid grid-cols-4">
            <TabsTrigger value="not-working" className="text-[10px] sm:text-xs">🏠 Not Working</TabsTrigger>
            <TabsTrigger value="solo" className="text-xs">🧑‍💻 Solo</TabsTrigger>
            <TabsTrigger value="team" className="text-xs">👥 Team</TabsTrigger>
            <TabsTrigger value="manager" className="text-xs">👔 Manager</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Enrollment / Learning Status */}
      <div className="fun-card p-4 sm:p-5">
        <p className="text-sm font-bold text-[var(--foreground)] mb-3">Currently learning? 📚</p>
        <Tabs
          value={context.enrollment}
          onValueChange={(v) =>
            setContext({ enrollment: v as "none" | "student" | "bootcamp" | "self-learning" })
          }
        >
          <TabsList className="w-full grid grid-cols-4">
            <TabsTrigger value="none" className="text-[10px] sm:text-xs">❌ No</TabsTrigger>
            <TabsTrigger value="student" className="text-[10px] sm:text-xs">🎓 Student</TabsTrigger>
            <TabsTrigger value="bootcamp" className="text-[10px] sm:text-xs">🏕️ Bootcamp</TabsTrigger>
            <TabsTrigger value="self-learning" className="text-[10px] sm:text-xs">📖 Self</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Skill Years */}
      <div className="fun-card p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-bold text-[var(--foreground)]">How long with your main skills? ⏰</p>
          <span className="text-sm font-extrabold text-[var(--fun-blue)] tabular-nums px-2 py-0.5 rounded-lg bg-[#EBF0FF]">
            {context.skillYears}y
          </span>
        </div>
        <Slider
          value={[context.skillYears]}
          onValueChange={([v]) => setContext({ skillYears: v })}
          min={0} max={30} step={1}
        />
        <div className="flex justify-between mt-2 text-xs text-[var(--muted-foreground)] font-medium">
          <span>🐣 Just started</span><span>🦉 Veteran</span>
        </div>
      </div>

      {/* Client Interaction — 0-5 (0 = None) */}
      <RatingRow
        label="Client interaction 🤝"
        value={context.clientInteraction}
        onChange={(v) => setContext({ clientInteraction: v })}
        labels={INTERACTION_LABELS}
        emoji={INTERACTION_EMOJI}
        includeZero={true}
      />

      {/* Creativity — 1-5 */}
      <RatingRow
        label="Creativity level 🎨"
        value={context.creativityLevel}
        onChange={(v) => setContext({ creativityLevel: v })}
        labels={CREATIVITY_LABELS}
        emoji={CREATIVITY_EMOJI}
      />

      {/* About — optional text */}
      <div className="fun-card p-4 sm:p-5 lg:col-span-2">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-bold text-[var(--foreground)]">Tell us about yourself ✍️ <span className="font-normal text-[var(--muted-foreground)]">(optional)</span></p>
          <span className="text-xs text-[var(--muted-foreground)]">{aboutLength}/300</span>
        </div>
        <textarea
          value={context.about || ""}
          onChange={(e) => {
            const val = e.target.value.slice(0, 300);
            setContext({ about: val });
            setAboutLength(val.length);
          }}
          placeholder="Briefly describe what you do with your skills. E.g. 'I build full-stack web apps for startups, my strongest skill is system architecture and I mostly work on complex backend logic.' This helps us give you a more accurate analysis."
          className="w-full h-24 p-3 text-sm rounded-xl border-2 border-[var(--border)] bg-white resize-none focus:outline-none focus:border-[var(--fun-blue)] transition-colors placeholder:text-[var(--muted-foreground)] placeholder:text-xs"
          maxLength={300}
        />
      </div>
    </div>
  );
}
