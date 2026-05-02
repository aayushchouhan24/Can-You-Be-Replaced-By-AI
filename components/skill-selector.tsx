"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Search, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { skillsDatabase } from "@/data/skills";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import type { Skill } from "@/types";

export function SkillSelector() {
  const { skills, proficiency, addSkill, removeSkill, setProficiency } =
    useAnalyzerStore();
  const [search, setSearch] = useState("");
  const [customSkill, setCustomSkill] = useState("");

  // Flatten all skills including children
  const allFlat = useMemo(() => {
    const flat: Skill[] = [];
    for (const s of skillsDatabase) {
      flat.push(s);
      if (s.children) flat.push(...s.children);
    }
    return flat;
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return allFlat;
    const lower = search.toLowerCase();
    return allFlat.filter(
      (s) =>
        s.name.toLowerCase().includes(lower) ||
        s.category.toLowerCase().includes(lower)
    );
  }, [search, allFlat]);

  const groupedByCategory = useMemo(() => {
    const groups: Record<string, Skill[]> = {};
    for (const skill of filtered) {
      if (!groups[skill.category]) groups[skill.category] = [];
      groups[skill.category].push(skill);
    }
    return groups;
  }, [filtered]);

  const handleAddCustomSkill = () => {
    if (customSkill.trim() && !skills.includes(customSkill.trim())) {
      addSkill(customSkill.trim());
      setCustomSkill("");
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Selected skills — proficiency panel */}
      {skills.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-wider font-medium">
            Selected · {skills.length}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <AnimatePresence mode="popLayout">
              {skills.map((skill) => (
                <motion.div
                  key={skill}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="rounded-md border border-zinc-800 bg-zinc-950 p-3"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-zinc-100 truncate mr-2">{skill}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-zinc-500 tabular-nums w-7 text-right">
                        {proficiency[skill] || 25}%
                      </span>
                      <button
                        onClick={() => removeSkill(skill)}
                        className="text-zinc-600 hover:text-zinc-300 transition-colors cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <Slider
                    value={[proficiency[skill] || 25]}
                    onValueChange={([v]) => setProficiency(skill, v)}
                    min={0}
                    max={100}
                    step={1}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-600" />
        <Input
          placeholder="Search skills..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Custom skill */}
      <div className="flex gap-2">
        <Input
          placeholder="Add custom skill..."
          value={customSkill}
          onChange={(e) => setCustomSkill(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAddCustomSkill()}
          className="flex-1"
        />
        <Button
          variant="outline"
          size="icon"
          onClick={handleAddCustomSkill}
          disabled={!customSkill.trim()}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Tag rows by category */}
      <div className="space-y-4 sm:space-y-5">
        {Object.entries(groupedByCategory).map(([category, categorySkills]) => (
          <div key={category}>
            <p className="text-[10px] sm:text-xs text-zinc-500 uppercase tracking-wider font-medium mb-2">
              {category}
            </p>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {categorySkills.map((skill) => {
                const isSelected = skills.includes(skill.name);
                return (
                  <button
                    key={skill.id}
                    onClick={() => {
                      if (isSelected) removeSkill(skill.name);
                      else addSkill(skill.name);
                    }}
                    className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-md text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? "bg-zinc-100 text-zinc-900"
                        : "bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 border border-zinc-800"
                    }`}
                  >
                    {skill.name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
