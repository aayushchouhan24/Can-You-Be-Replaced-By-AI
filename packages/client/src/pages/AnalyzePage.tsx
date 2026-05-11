"use client";

import { lazy, Suspense, useState, useEffect } from "react";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { SkillSelector } from "@/components/skill-selector";
import { ContextForm } from "@/components/context-form";
import { ResultCard } from "@/components/result-card";
import { ExplanationSection } from "@/components/explanation-section";
import { ActionSection } from "@/components/action-section";
import { NewsSection } from "@/components/news-section";
import { ProfileInsights } from "@/components/profile-insights";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { RegistrationModal } from "@/components/registration-modal";
import { AnalyzingScreen } from "@/components/analyzing-screen";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AnimatePresence, motion as m } from "framer-motion";
import {
  ArrowLeft, ArrowRight, Loader2, Share2, RotateCcw, Clock, X,
} from "lucide-react";

const RiskCharts = lazy(() =>
  import("@/components/risk-charts").then((mod) => ({ default: mod.RiskCharts }))
);

const STEPS = [
  { num: 1, label: "Skills", emoji: "🎯" },
  { num: 2, label: "Context", emoji: "💼" },
  { num: 3, label: "Results", emoji: "📊" },
];

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-1.5">
      {STEPS.map((s, i) => (
        <div key={s.num} className="flex items-center gap-1.5">
          <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all ${
            current >= s.num
              ? "bg-[var(--fun-blue)] text-white shadow-sm"
              : "bg-[var(--muted)] text-[var(--muted-foreground)] border-2 border-[var(--border)]"
          }`}>
            <span>{s.emoji}</span>
            <span className="hidden sm:inline">{s.label}</span>
          </div>
          {i < STEPS.length - 1 && (
            <div className={`w-4 h-0.5 rounded-full transition-colors ${
              current > s.num ? "bg-[var(--fun-blue)]" : "bg-[var(--border)]"
            }`} />
          )}
        </div>
      ))}
    </div>
  );
}

export default function AnalyzePage() {
  const { 
    step, setStep, skills, isLoading, error, result, analyze, reset, allSkillsRated, user, isAuthModalOpen, setAuthModalOpen,
    rateLimited, dismissRateLimit
  } = useAnalyzerStore();
  const [validationError, setValidationError] = useState("");
  const [showValidation, setShowValidation] = useState(false);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    useAnalyzerStore.persist.rehydrate();
    setHasHydrated(true);
  }, []);

  // Skip welcome screen — redirect step 0 → 1
  useEffect(() => {
    if (hasHydrated && step === 0) setStep(1);
  }, [step, setStep, hasHydrated]);

  const navigate = useNavigate();
  const { loadResult } = useAnalyzerStore();

  // Fetch latest result on load if logged in
  useEffect(() => {
    if (user && !result) {
      const fetchLatest = async () => {
        try {
          const res = await fetch(api(`/api/user/latest-result?userId=${user.id}`));
          const data = await res.json();
          if (data.latestResult) {
            loadResult(data.latestResult);
            toast.success("Loaded your previous analysis! ✨");
          }
        } catch (err) {
          console.error("Failed to fetch latest result:", err);
        }
      };
      fetchLatest();
    }
  }, [user, result, loadResult]);

  // Auth protection
  useEffect(() => {
    if (hasHydrated && !user) {
      navigate("/", { replace: true });
      setAuthModalOpen(true);
    }
  }, [user, hasHydrated, setAuthModalOpen, navigate]);

  const handleContinue = () => {
    if (skills.length === 0) {
      setValidationError("Hey! Pick at least one skill first 😅");
      toast.error("Hey! Pick at least one skill first 😅");
      return;
    }
    if (!allSkillsRated()) {
      setValidationError("Rate all your skills before we continue! ⭐");
      toast.error("Please rate all your selected skills! Missing skills are highlighted in red.", { duration: 4000 });
      setShowValidation(true);
      return;
    }
    setValidationError("");
    setShowValidation(false);
    setStep(2);
  };

  const handleShare = async () => {
    const shareId = result?.id || result?.shareId;
    if (!shareId) return;
    const url = `${window.location.origin}/results/${shareId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied! 🎉 Share it with your friends!");
    } catch {
      prompt("Copy this link:", url);
    }
  };

  return (
    <>
      <Header />
      
      {isLoading && <AnalyzingScreen />}

      <RegistrationModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setAuthModalOpen(false)} 
        onSuccess={() => setAuthModalOpen(false)}
      />

      {/* ── Step 1: Skills ── */}
      {step === 1 && (
        <div className="h-screen overflow-hidden flex flex-col pt-16">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="flex-1 flex flex-col min-h-0 px-4 sm:px-6 lg:px-8"
          >
            {/* Top bar */}
            <div className="shrink-0 flex items-center justify-between py-4">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                  Pick your superpowers 🦸
                </h2>
                <p className="text-xs sm:text-sm text-[var(--muted-foreground)] font-medium">
                  What skills do you have? Rate your level for each one!
                </p>
              </div>
              <StepIndicator current={1} />
            </div>

            {/* Skill selector */}
            <div className="flex-1 min-h-0">
              <SkillSelector showErrors={showValidation} />
            </div>

            {/* Bottom bar */}
            <div className="shrink-0 py-3 border-t-2 border-[var(--border)] flex items-center justify-between bg-[var(--background)]">
              {validationError ? (
                <p className="text-xs text-[var(--fun-coral)] font-bold">{validationError}</p>
              ) : (
                <p className="text-xs text-[var(--muted-foreground)] font-semibold">
                  {skills.length === 0 ? "No skills selected yet 👆" : `${skills.length} skill${skills.length > 1 ? "s" : ""} selected ✅`}
                </p>
              )}
              <Button onClick={handleContinue} disabled={skills.length === 0}>
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </motion.div>
        </div>
      )}

      {/* ── Step 2: Context ── */}
      {step === 2 && (
        <div className="min-h-screen flex flex-col pt-16">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="w-full flex-1 px-4 sm:px-6 lg:px-8 py-4"
          >
            {/* Top bar */}
            <div className="flex items-center justify-between mb-5">
              <button
                onClick={() => setStep(1)}
                className="flex items-center gap-1.5 text-sm text-[var(--fun-blue)] hover:text-[#3651D4] font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" /> Back to skills
              </button>
              <StepIndicator current={2} />
            </div>

            <div className="mb-6">
              <h2 className="text-lg sm:text-xl font-extrabold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                Tell us about your work 💼
              </h2>
              <p className="text-xs sm:text-sm text-[var(--muted-foreground)] font-medium">
                This helps us give you a more accurate risk score!
              </p>
            </div>

            <ContextForm />

            {error && (
              <div className="mt-4 p-4 rounded-xl border-2 border-[var(--fun-coral)] bg-[#FFF0F3] text-sm text-[var(--fun-coral)] font-bold">
                😵 {error}
              </div>
            )}

            <div className="mt-8 flex justify-end">
              <Button onClick={analyze} disabled={isLoading} size="lg">
                {isLoading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Crunching numbers... 🤖</>
                ) : (
                  <>Analyze my risk! 🔮 <ArrowRight className="h-4 w-4" /></>
                )}
              </Button>
            </div>
          </motion.div>
        </div>
      )}

      {/* ── Step 3: Results ── */}
      {step === 3 && result && (
        <div className="min-h-screen flex flex-col pt-16">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full flex-1 px-4 sm:px-6 lg:px-8 py-4 pb-12 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                  Your AI Risk Report 📋
                </h2>
                <p className="text-xs text-[var(--muted-foreground)] font-medium">
                  Analyzed on {new Date(result.analyzedAt || result.createdAt || new Date()).toLocaleString()}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleShare}>
                  <Share2 className="h-3.5 w-3.5" /> Share 🔗
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                  <RotateCcw className="h-3.5 w-3.5" /> Try again
                </Button>
              </div>
            </div>

            <div className="fun-card fun-card-yellow p-3 text-xs font-bold text-[#8B7300] flex items-center gap-2">
              <span>💡</span> These are estimates based on current AI trends — not guarantees! Use them to plan ahead.
            </div>

            {/* Stats + Collapsible Skill Map */}
            <ResultCard result={result} />

            {/* Summary · Why this risk · Latest news */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <ExplanationSection result={result} />
              <NewsSection result={result} />
            </div>

            {/* Desktop 2-col: Left = Credibility + Charts | Right = Action Plan */}
            <div className="flex flex-col lg:flex-row gap-5 items-stretch">
              {/* Left column */}
              <div className="flex flex-col gap-5 lg:w-[55%]">
                <ProfileInsights result={result} />
                <Suspense fallback={
                  <div className="h-[200px] flex items-center justify-center fun-card">
                    <Loader2 className="h-6 w-6 animate-spin text-[var(--fun-blue)]" />
                  </div>
                }>
                  <RiskCharts result={result} />
                </Suspense>
              </div>

              {/* Right column: Action Plan */}
              <div className="lg:w-[45%] flex">
                <ActionSection result={result} />
              </div>
            </div>


          </motion.div>
        </div>
      )}

      {/* Rate Limit Modal */}
      <AnimatePresence>
        {rateLimited && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={dismissRateLimit}
          >
            <m.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: "spring", damping: 20 }}
              onClick={e => e.stopPropagation()}
              className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl text-center relative"
            >
              <button
                onClick={dismissRateLimit}
                className="absolute top-4 right-4 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4 text-slate-400" />
              </button>
              <div className="text-5xl mb-4">⏳</div>
              <h2 className="text-xl font-black text-[var(--foreground)] mb-2" style={{ fontFamily: "var(--font-outfit)" }}>
                Daily Limit Reached
              </h2>
              <p className="text-sm text-[var(--muted-foreground)] font-medium mb-6">
                You've used all <strong>3 free analyses</strong> for today.<br />
                Come back tomorrow for more!
              </p>
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-400 bg-slate-50 rounded-2xl px-4 py-3 mb-6">
                <Clock className="w-4 h-4" />
                Resets at midnight (your local time)
              </div>
              <Button
                onClick={dismissRateLimit}
                className="w-full rounded-2xl font-black"
              >
                Got it!
              </Button>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
