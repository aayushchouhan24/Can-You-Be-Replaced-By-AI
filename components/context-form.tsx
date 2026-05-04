"use client";

import { Slider } from "@/components/ui/slider";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";

const INTERACTION_LABELS = ["", "None", "Some", "Regular", "Frequent", "Heavy"];
const INTERACTION_EMOJI = ["", "🙈", "👋", "🤝", "💬", "🗣️"];
const CREATIVITY_LABELS = ["", "Repetitive", "Mostly routine", "Balanced", "Creative", "Purely creative"];
const CREATIVITY_EMOJI = ["", "🔄", "📋", "⚖️", "🎨", "🎭"];

function RatingRow({
  label,
  value,
  onChange,
  labels,
  emoji,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  labels: string[];
  emoji: string[];
}) {
  return (
    <div className="fun-card p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-bold text-[var(--foreground)]">{label}</p>
        {value > 0 && (
          <span className="text-xs font-bold text-[var(--fun-blue)] flex items-center gap-1">
            {emoji[value]} {labels[value]}
          </span>
        )}
      </div>
      <div className="flex gap-1.5 sm:gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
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
        <span>{labels[1]}</span><span>{labels[5]}</span>
      </div>
    </div>
  );
}

export function ContextForm() {
  const { context, setContext } = useAnalyzerStore();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Work Type */}
      <div className="fun-card p-4 sm:p-5">
        <p className="text-sm font-bold text-[var(--foreground)] mb-3">Work environment 🏢</p>
        <Tabs
          value={context.workType}
          onValueChange={(v) =>
            setContext({ workType: v as "solo" | "team" | "manager" })
          }
        >
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="solo" className="text-xs">🧑‍💻 Solo</TabsTrigger>
            <TabsTrigger value="team" className="text-xs">👥 Team</TabsTrigger>
            <TabsTrigger value="manager" className="text-xs">👔 Manager</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Experience */}
      <div className="fun-card p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-bold text-[var(--foreground)]">Years of experience 📅</p>
          <span className="text-sm font-extrabold text-[var(--fun-blue)] tabular-nums px-2 py-0.5 rounded-lg bg-[#EBF0FF]">
            {context.yearsExperience}y
          </span>
        </div>
        <Slider
          value={[context.yearsExperience]}
          onValueChange={([v]) => setContext({ yearsExperience: v })}
          min={0} max={30} step={1}
        />
        <div className="flex justify-between mt-2 text-xs text-[var(--muted-foreground)] font-medium">
          <span>🐣 Fresh</span><span>🦉 Veteran</span>
        </div>
      </div>

      {/* Client Interaction — 1-5 */}
      <RatingRow
        label="Client interaction 🤝"
        value={context.clientInteraction}
        onChange={(v) => setContext({ clientInteraction: v })}
        labels={INTERACTION_LABELS}
        emoji={INTERACTION_EMOJI}
      />

      {/* Creativity — 1-5 */}
      <RatingRow
        label="Creativity level 🎨"
        value={context.creativityLevel}
        onChange={(v) => setContext({ creativityLevel: v })}
        labels={CREATIVITY_LABELS}
        emoji={CREATIVITY_EMOJI}
      />
    </div>
  );
}
