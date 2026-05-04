"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Search, Plus, Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { skillsDatabase } from "@/data/skills";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import type { Skill } from "@/types";

const LEVEL_LABELS = ["", "Noob", "Junior", "Mid", "Senior", "Wizard"];
const LEVEL_EMOJI = ["", "🌱", "🌿", "🌳", "🔥", "🧙‍♂️"];

const CATEGORY_COLORS: Record<string, string> = {
  "Frontend": "cat-frontend",
  "Backend": "cat-backend",
  "Data": "cat-data",
  "Design": "cat-design",
  "DevOps": "cat-devops",
  "Management": "cat-management",
  "Content": "cat-content",
  "Mobile": "cat-mobile",
  "Engineering": "cat-engineering",
  "Service": "cat-service",
  "Business": "cat-business",
  "Robotics & Hardware": "cat-robotics",
};

function getCategoryClass(category: string): string {
  return CATEGORY_COLORS[category] || "cat-frontend";
}

interface SkillSelectorProps {
  showErrors?: boolean;
}

export function SkillSelector({ showErrors = false }: SkillSelectorProps) {
  const { skills, proficiency, addSkill, removeSkill, setProficiency, clearSkills } =
    useAnalyzerStore();
  const [search, setSearch] = useState("");
  const [customSkill, setCustomSkill] = useState("");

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
    <div className="flex flex-col h-full">
      {/* ── Selected skills — colorful sticker cards ── */}
      {skills.length > 0 && (
        <div className="shrink-0 mb-3">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-[var(--fun-blue)] font-bold flex items-center gap-1">
              <Star className="w-3.5 h-3.5" /> Your skills · {skills.length}
            </p>
            <button 
              onClick={clearSkills}
              className="text-[10px] font-black text-slate-400 hover:text-[var(--fun-coral)] uppercase tracking-wider transition-colors"
            >
              Clear All 🗑️
            </button>
          </div>

          <div className="flex flex-wrap gap-3 p-3 -m-3 max-h-[35vh] overflow-y-auto custom-scrollbar">
            <AnimatePresence mode="popLayout">
              {skills.map((skill) => {
                const level = proficiency[skill] ?? 0;
                const isUnrated = level === 0;
                const showRedBorder = showErrors && isUnrated;
                const skillObj = allFlat.find(s => s.name === skill);
                const categoryClass = skillObj ? getCategoryClass(skillObj.category) : "cat-frontend";

                return (
                  <motion.div
                    key={skill}
                    initial={{ opacity: 0, scale: 0.8, rotate: -5 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.8, rotate: 5 }}
                    transition={{ duration: 0.2, type: "spring" }}
                    className={`flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 transition-all ${categoryClass} ${
                      showRedBorder
                        ? "border-[#DC2626] bg-[#FEF2F2] shadow-[0_0_12px_2px_rgba(220,38,38,0.6)] animate-pulse"
                        : "border-[var(--cat)] bg-[var(--cat-bg)] shadow-[0_2px_0_0_var(--cat)]"
                    }`}
                  >
                    <span className="text-xs font-bold whitespace-nowrap" style={{ color: showRedBorder ? '#DC2626' : 'var(--cat-text)' }}>{skill}</span>

                    <div className="flex gap-0.5 shrink-0 bg-white/60 rounded-lg p-0.5 ml-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          onClick={() => setProficiency(skill, n)}
                          title={LEVEL_LABELS[n]}
                          className={`w-[22px] h-[22px] text-[10px] font-bold rounded-md cursor-pointer transition-all flex items-center justify-center ${
                            level === n
                              ? "text-white shadow-sm scale-110"
                              : level > 0 && n <= level
                                ? "text-white/80"
                                : "opacity-50 hover:opacity-100"
                          }`}
                          style={
                            level >= n 
                              ? { background: 'var(--cat)' } 
                              : { background: 'transparent', color: 'var(--cat-text)' }
                          }
                        >
                          {n}
                        </button>
                      ))}
                    </div>

                    {level > 0 && (
                      <span className="text-xs ml-0.5" title={LEVEL_LABELS[level]}>{LEVEL_EMOJI[level]}</span>
                    )}

                    <button
                      onClick={() => removeSkill(skill)}
                      className="transition-colors cursor-pointer shrink-0 ml-1 hover:opacity-70"
                      style={{ color: 'var(--cat-text)' }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* ── Search + Custom ── */}
      <div className="shrink-0 flex gap-2 mb-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--muted-foreground)]" />
          <Input
            placeholder="🔍 Search skills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-10 text-sm"
          />
        </div>
        <div className="flex gap-1.5">
          <Input
            placeholder="✏️ Add custom..."
            value={customSkill}
            onChange={(e) => setCustomSkill(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddCustomSkill()}
            className="w-36 sm:w-44 h-10 text-sm"
          />
          <Button
            variant="secondary"
            size="icon"
            onClick={handleAddCustomSkill}
            disabled={!customSkill.trim()}
            className="h-10 w-10 shrink-0"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* ── Scrollable tag categories ── */}
      <div className="flex-1 overflow-y-auto min-h-0 space-y-4 pr-1 pb-5">
        {Object.entries(groupedByCategory).map(([category, categorySkills]) => {
          const catClass = getCategoryClass(category);
          return (
            <div key={category} className={catClass}>
              <p className="text-xs font-bold uppercase tracking-wider mb-2 sticky top-0 bg-[var(--background)] py-1 z-10 flex items-center gap-1.5"
                 style={{ color: 'var(--cat)' }}
              >
                <span className="w-2 h-2 rounded-full" style={{ background: 'var(--cat)' }} />
                {category}
              </p>
              <div className="flex flex-wrap gap-2.5 p-1">
                {categorySkills.map((skill) => {
                  const isSelected = skills.includes(skill.name);
                  return (
                    <button
                      key={skill.id}
                      onClick={() => {
                        if (isSelected) removeSkill(skill.name);
                        else addSkill(skill.name);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap border-2 ${
                        isSelected
                          ? "text-white scale-95 shadow-sm"
                          : "bg-[var(--cat-bg)] hover:shadow-sm hover:scale-105"
                      }`}
                      style={isSelected
                        ? { background: 'var(--cat)', borderColor: 'var(--cat)', color: 'white' }
                        : { color: 'var(--cat-text)', borderColor: 'var(--cat)', backgroundColor: 'var(--cat-bg)' }
                      }
                    >
                      {isSelected ? "✓ " : ""}{skill.name}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
