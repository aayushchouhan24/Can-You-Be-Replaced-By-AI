"use client";

import Link from "next/link";
import { Bot } from "lucide-react";

export function Header() {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b-2 border-[var(--border)]">
      <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-[var(--fun-blue)] flex items-center justify-center shadow-[0_3px_0_0_#2D46B0] group-hover:translate-y-[1px] group-hover:shadow-[0_2px_0_0_#2D46B0] transition-all">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <span className="text-base font-extrabold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
            Can AI Replace You?
          </span>
          <span className="text-lg">🤖</span>
        </Link>
        <nav>
          <Link
            href="/analyze"
            className="text-sm font-bold text-white bg-[var(--fun-coral)] hover:bg-[#D93A5E] px-5 py-2.5 rounded-full shadow-[0_3px_0_0_#B82E4D] hover:shadow-[0_1px_0_0_#B82E4D] hover:translate-y-[2px] transition-all active:shadow-none active:translate-y-[3px]"
          >
            Try it Free! ✨
          </Link>
        </nav>
      </div>
    </header>
  );
}
