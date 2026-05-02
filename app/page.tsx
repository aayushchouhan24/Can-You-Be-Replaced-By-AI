"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { ArrowRight } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <Header />

      <main className="w-full px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 pb-16">
        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-2xl"
        >
          <p className="text-sm text-zinc-500 mb-3">AI workforce impact analysis</p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-zinc-100 leading-[1.15]">
            Will AI replace
            <br />
            your skills?
          </h1>
          <p className="text-zinc-400 mt-4 text-sm sm:text-base max-w-lg leading-relaxed">
            Get your risk probability, time-to-impact estimate, and a concrete
            action plan. Deterministic scoring — no guesswork.
          </p>

          <div className="mt-6 sm:mt-8">
            <Link href="/analyze">
              <Button>
                Check your risk
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </motion.div>

        {/* Stats grid */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="mt-16 sm:mt-20 grid grid-cols-2 sm:grid-cols-4 gap-px bg-zinc-800 rounded-lg overflow-hidden border border-zinc-800"
        >
          {[
            { value: "40+", label: "Skills" },
            { value: "55+", label: "Trend signals" },
            { value: "<30s", label: "Analysis" },
            { value: "7", label: "Risk factors" },
          ].map((stat) => (
            <div key={stat.label} className="bg-zinc-950 p-4 sm:p-5 text-center">
              <div className="text-lg sm:text-xl font-semibold text-zinc-100">{stat.value}</div>
              <div className="text-[11px] sm:text-xs text-zinc-500 mt-1">{stat.label}</div>
            </div>
          ))}
        </motion.div>

        {/* Features */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="mt-12 sm:mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          {[
            {
              title: "Deterministic scoring",
              desc: "Every number is computed from a fixed formula. Same inputs always produce the same outputs.",
            },
            {
              title: "AI-powered explanations",
              desc: "Gemini generates contextual reasons and action plans — but never touches the scores.",
            },
            {
              title: "What-if simulator",
              desc: "Adjust your proficiency levels and see how your risk profile changes instantly.",
            },
          ].map((f) => (
            <div key={f.title} className="p-4 rounded-lg border border-zinc-800 bg-zinc-950">
              <h3 className="text-sm font-medium text-zinc-100">{f.title}</h3>
              <p className="text-sm text-zinc-500 mt-1 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </motion.div>

        {/* Footer */}
        <div className="mt-16 sm:mt-20 pt-6 border-t border-zinc-800 text-xs text-zinc-600">
          <span>Results are estimates, not guarantees.</span>
        </div>
      </main>
    </div>
  );
}
