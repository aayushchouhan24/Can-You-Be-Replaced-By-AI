"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";

const PHASES = [
  { emoji: "🔍", text: "Scanning your skill set...", color: "var(--fun-blue)" },
  { emoji: "🧠", text: "Cross-referencing AI capabilities...", color: "var(--fun-purple)" },
  { emoji: "📊", text: "Analyzing market trends...", color: "var(--fun-coral)" },
  { emoji: "🤖", text: "Consulting Claude AI...", color: "var(--fun-blue)" },
  { emoji: "⚡", text: "Calculating risk vectors...", color: "var(--fun-yellow)" },
  { emoji: "📰", text: "Fetching latest industry news...", color: "var(--fun-green)" },
  { emoji: "🎯", text: "Generating your report...", color: "var(--fun-coral)" },
];

const FACTS = [
  "AI can write code, but it can't understand your client's vague requirements 😅",
  "The most AI-resistant skill? Explaining to your boss why the deadline slipped 🤷",
  "Fun fact: AI still can't fix a printer jam 🖨️",
  "70% of developers say AI helps them code faster, not replace them 🚀",
  "The best prompt engineers? People who already know how to Google well 🔎",
  "AI hallucinates more than your colleague after a Friday happy hour 🍻",
];

export function AnalyzingScreen() {
  const [phase, setPhase] = useState(0);
  const [fact, setFact] = useState(0);
  const [dots, setDots] = useState("");

  useEffect(() => {
    const phaseTimer = setInterval(() => {
      setPhase((p) => (p + 1) % PHASES.length);
    }, 2800);
    return () => clearInterval(phaseTimer);
  }, []);

  useEffect(() => {
    const factTimer = setInterval(() => {
      setFact((f) => (f + 1) % FACTS.length);
    }, 5000);
    return () => clearInterval(factTimer);
  }, []);

  useEffect(() => {
    const dotTimer = setInterval(() => {
      setDots((d) => (d.length >= 3 ? "" : d + "."));
    }, 400);
    return () => clearInterval(dotTimer);
  }, []);

  const currentPhase = PHASES[phase];

  return (
    <div className="fixed inset-0 z-[90] bg-[var(--background)]">
      <div className="h-full flex flex-col items-center justify-center px-6">
        {/* Main orb animation */}
        <div className="relative w-40 h-40 mb-10">
          {/* Outer ring */}
          <motion.div
            className="absolute inset-0 rounded-full border-[3px] border-dashed"
            style={{ borderColor: currentPhase.color }}
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
          />
          {/* Middle ring */}
          <motion.div
            className="absolute inset-3 rounded-full border-2 border-dashed opacity-40"
            style={{ borderColor: currentPhase.color }}
            animate={{ rotate: -360 }}
            transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
          />
          {/* Inner glow */}
          <motion.div
            className="absolute inset-6 rounded-full flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${currentPhase.color}15, ${currentPhase.color}30)` }}
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          >
            <AnimatePresence mode="wait">
              <motion.span
                key={phase}
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0, rotate: 20 }}
                transition={{ duration: 0.3 }}
                className="text-5xl"
              >
                {currentPhase.emoji}
              </motion.span>
            </AnimatePresence>
          </motion.div>

          {/* Orbiting dots */}
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <motion.div
              key={i}
              className="absolute w-2.5 h-2.5 rounded-full"
              style={{
                background: currentPhase.color,
                top: "50%",
                left: "50%",
                opacity: 0.6,
              }}
              animate={{
                x: [
                  Math.cos((i * Math.PI) / 3) * 75,
                  Math.cos((i * Math.PI) / 3 + Math.PI * 2) * 75,
                ],
                y: [
                  Math.sin((i * Math.PI) / 3) * 75,
                  Math.sin((i * Math.PI) / 3 + Math.PI * 2) * 75,
                ],
              }}
              transition={{
                duration: 6,
                repeat: Infinity,
                ease: "linear",
                delay: i * 0.3,
              }}
            />
          ))}
        </div>

        {/* Phase text */}
        <AnimatePresence mode="wait">
          <motion.div
            key={phase}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="text-center mb-8"
          >
            <p
              className="text-lg sm:text-xl font-black"
              style={{ color: currentPhase.color, fontFamily: "var(--font-outfit)" }}
            >
              {currentPhase.text}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Progress bar */}
        <div className="w-full max-w-xs mb-10">
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            <motion.div
              className="h-full rounded-full"
              style={{ background: currentPhase.color }}
              animate={{ width: ["0%", "100%"] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            />
          </div>
          <p className="text-[10px] text-slate-400 font-bold text-center mt-2 uppercase tracking-wider">
            Analyzing{dots}
          </p>
        </div>

        {/* Fun fact */}
        <div className="max-w-sm">
          <AnimatePresence mode="wait">
            <motion.div
              key={fact}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.4 }}
              className="fun-card bg-white p-4 text-center border-2 border-slate-100"
            >
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5">
                💡 Did you know?
              </p>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                {FACTS[fact]}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
