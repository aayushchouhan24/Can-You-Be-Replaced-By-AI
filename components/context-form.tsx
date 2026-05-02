"use client";

import { Slider } from "@/components/ui/slider";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";

export function ContextForm() {
  const { context, setContext } = useAnalyzerStore();

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Work Type */}
      <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3 sm:p-4">
        <p className="text-sm text-zinc-300 mb-2 sm:mb-3">Work environment</p>
        <Tabs
          value={context.workType}
          onValueChange={(v) =>
            setContext({ workType: v as "solo" | "team" | "manager" })
          }
        >
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="solo" className="text-xs">Solo</TabsTrigger>
            <TabsTrigger value="team" className="text-xs">Team</TabsTrigger>
            <TabsTrigger value="manager" className="text-xs">Manager</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Client Interaction */}
      <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3 sm:p-4">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <p className="text-sm text-zinc-300">Client interaction</p>
          <span className="text-xs text-zinc-500 tabular-nums">{Math.round(context.clientInteraction * 100)}%</span>
        </div>
        <Slider
          value={[context.clientInteraction * 100]}
          onValueChange={([v]) => setContext({ clientInteraction: v / 100 })}
          min={0} max={100} step={5}
        />
        <div className="flex justify-between mt-1.5 text-[10px] text-zinc-600">
          <span>None</span><span>Heavy</span>
        </div>
      </div>

      {/* Creativity */}
      <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3 sm:p-4">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <p className="text-sm text-zinc-300">Creativity level</p>
          <span className="text-xs text-zinc-500 tabular-nums">{Math.round(context.creativityLevel * 100)}%</span>
        </div>
        <Slider
          value={[context.creativityLevel * 100]}
          onValueChange={([v]) => setContext({ creativityLevel: v / 100 })}
          min={0} max={100} step={5}
        />
        <div className="flex justify-between mt-1.5 text-[10px] text-zinc-600">
          <span>Routine</span><span>Highly creative</span>
        </div>
      </div>

      {/* Experience */}
      <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3 sm:p-4">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <p className="text-sm text-zinc-300">Years of experience</p>
          <span className="text-xs text-zinc-500 tabular-nums">{context.yearsExperience}y</span>
        </div>
        <Slider
          value={[context.yearsExperience]}
          onValueChange={([v]) => setContext({ yearsExperience: v })}
          min={0} max={30} step={1}
        />
        <div className="flex justify-between mt-1.5 text-[10px] text-zinc-600">
          <span>0</span><span>30+</span>
        </div>
      </div>
    </div>
  );
}
