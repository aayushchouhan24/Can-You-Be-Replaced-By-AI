"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { ArrowRight, Zap, Brain, Sliders, Sparkles } from "lucide-react";
import { RegistrationModal } from "@/components/registration-modal";
import { useRouter } from "next/navigation";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";

const MARQUEE_ITEMS = [
  "🤖 AI is watching", "💡 Check your skills", "🎯 Get your score",
  "🚀 Future-proof yourself", "🔥 Know your risk", "✨ Stay ahead",
  "🧠 Think different", "💪 Level up",
];

export default function LandingPage() {
  const router = useRouter();
  const { user, isAuthModalOpen, setAuthModalOpen } = useAnalyzerStore();

  const handleStart = () => {
    if (user) {
      router.push("/analyze");
    } else {
      setAuthModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen">
      <Header />
      
      <RegistrationModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setAuthModalOpen(false)} 
        onSuccess={() => router.push("/analyze")}
      />

      <main className="w-full pt-20 sm:pt-24">
        {/* Hero Section */}
        <section className="px-4 sm:px-6 lg:px-8 pb-8">
          <div className="max-w-6xl mx-auto flex flex-col lg:flex-row items-center gap-8 lg:gap-12">
            {/* Left — Text */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="flex-1 text-center lg:text-left"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EBF0FF] border-2 border-[#C5D2F5] text-[var(--fun-blue)] text-xs font-bold mb-5">
                <Sparkles className="w-3.5 h-3.5" />
                Free AI Career Risk Scanner
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[var(--foreground)] leading-[1.1]" style={{ fontFamily: 'var(--font-outfit)' }}>
                Will AI
                <br />
                <span className="relative">
                   <span className="relative z-10">steal your job?</span>
                  <motion.span
                    initial={{ width: 0 }}
                    animate={{ width: "100%" }}
                    transition={{ delay: 0.5, duration: 0.6 }}
                    className="absolute bottom-1 left-0 h-3 bg-[var(--fun-yellow)] rounded-sm -z-0"
                  />
                </span>
                <span className="inline-block ml-3 animate-wiggle">🤔</span>
              </h1>

              <p className="text-[var(--muted-foreground)] mt-5 text-base sm:text-lg max-w-lg leading-relaxed mx-auto lg:mx-0 font-medium">
                Find out how <span className="text-[var(--fun-coral)] font-bold">robot-proof</span> your skills really are.
                Get your risk score, timeline, and a plan to stay ahead! 
              </p>

              <div className="mt-7 flex flex-col sm:flex-row items-center gap-3 justify-center lg:justify-start">
                <Button size="lg" className="text-base px-8" onClick={handleStart}>
                  Check your risk 🚀
                  <ArrowRight className="h-5 w-5" />
                </Button>
                <span className="text-xs text-[var(--muted-foreground)] font-medium">
                  Takes 30 seconds • Totally free
                </span>
              </div>
            </motion.div>

            {/* Right — Robot Mascot */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8, rotate: -5 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ delay: 0.2, duration: 0.6, type: "spring" }}
              className="flex-shrink-0 w-64 h-64 sm:w-80 sm:h-80 lg:w-[400px] lg:h-[400px] relative"
            >
              <div className="animate-float">
                <Image
                  src="/mascots/robot-thinking.png"
                  alt="Cute robot mascot thinking about AI"
                  width={400}
                  height={400}
                  className="drop-shadow-2xl"
                  priority
                />
              </div>
              {/* Fun floating labels */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
                className="absolute top-4 right-0 sm:-right-2 fun-card px-3 py-2 text-xs font-bold text-[var(--fun-coral)] animate-wiggle"
              >
                Hmm... 🤖
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.0 }}
                className="absolute bottom-12 -left-2 sm:-left-4 fun-card px-3 py-2 text-xs font-bold text-[var(--fun-blue)]"
              >
                Am I safe? 😰
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* Marquee Strip */}
        <div className="bg-[var(--fun-blue)] py-3 border-y-2 border-[#2D46B0] overflow-hidden">
          <div className="marquee-strip">
            <div className="marquee-content">
              {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
                <span key={i} className="text-white font-bold text-sm whitespace-nowrap flex items-center gap-2">
                  {item}
                  <span className="text-white/40">•</span>
                </span>
              ))}
            </div>
            <div className="marquee-content" aria-hidden>
              {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
                <span key={`dup-${i}`} className="text-white font-bold text-sm whitespace-nowrap flex items-center gap-2">
                  {item}
                  <span className="text-white/40">•</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <section className="px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-4"
          >
            {[
              { value: "40+", label: "Skills to test", emoji: "🎯", color: "fun-card-blue" },
              { value: "55+", label: "Trend signals", emoji: "📊", color: "fun-card-purple" },
              { value: "<30s", label: "Quick analysis", emoji: "⚡", color: "fun-card-yellow" },
              { value: "7", label: "Risk factors", emoji: "🔍", color: "fun-card-green" },
            ].map((stat) => (
              <div key={stat.label} className={`fun-card ${stat.color} p-4 sm:p-5 text-center`}>
                <div className="text-2xl mb-1">{stat.emoji}</div>
                <div className="text-xl sm:text-2xl font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                  {stat.value}
                </div>
                <div className="text-xs text-[var(--muted-foreground)] mt-1 font-semibold">{stat.label}</div>
              </div>
            ))}
          </motion.div>
        </section>

        {/* Wave Divider */}
        <div className="wave-divider" />

        {/* Features */}
        <section className="bg-white px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.5 }}
              className="text-center mb-10"
            >
              <h2 className="text-2xl sm:text-3xl font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                How does it work? 🛠️
              </h2>
              <p className="text-[var(--muted-foreground)] mt-2 font-medium">
                Three simple steps to know your robot-proof score
              </p>
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {[
                {
                  icon: <Zap className="w-6 h-6" />,
                  title: "Pick your skills",
                  desc: "Select what you know and rate your level. We've got 40+ skills to choose from!",
                  color: "fun-card-yellow",
                  emoji: "1️⃣",
                },
                {
                  icon: <Brain className="w-6 h-6" />,
                  title: "AI crunches the data",
                  desc: "Our engine analyzes trends, automation potential, and market signals in seconds.",
                  color: "fun-card-blue",
                  emoji: "2️⃣",
                },
                {
                  icon: <Sliders className="w-6 h-6" />,
                  title: "Get your report",
                  desc: "See your risk score, timeline, and actionable tips. Play with the what-if simulator!",
                  color: "fun-card-green",
                  emoji: "3️⃣",
                },
              ].map((f) => (
                <motion.div
                  key={f.title}
                  whileHover={{ y: -4, rotate: -1 }}
                  className={`fun-card ${f.color} p-5 sm:p-6`}
                >
                  <div className="text-3xl mb-3">{f.emoji}</div>
                  <h3 className="text-base font-extrabold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                    {f.title}
                  </h3>
                  <p className="text-sm text-[var(--muted-foreground)] mt-2 leading-relaxed font-medium">
                    {f.desc}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Wave Back */}
        <div className="wave-divider-cream" style={{ transform: 'rotate(180deg)', marginTop: '-1px' }} />

        {/* Footer */}
        <div className="px-4 sm:px-6 lg:px-8 py-8 text-center">
          <p className="text-xs text-[var(--muted-foreground)] font-medium">
            ⚡ Results are estimates, not guarantees. But hey, knowledge is power! 💪
          </p>
          <p className="text-[10px] text-[var(--muted-foreground)]/60 mt-2">
            Made with 💛 and a lot of coffee ☕
          </p>
        </div>
      </main>
    </div>
  );
}
