"use client";

import Link from "next/link";
import { Shield } from "lucide-react";

export function Header() {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-sm">
      <div className="w-full px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-zinc-100" />
          <span className="text-sm font-semibold text-zinc-100">Can You Be Replaced By AI</span>
        </Link>
        <nav>
          <Link
            href="/analyze"
            className="text-sm text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            Analyze
          </Link>
        </nav>
      </div>
    </header>
  );
}
