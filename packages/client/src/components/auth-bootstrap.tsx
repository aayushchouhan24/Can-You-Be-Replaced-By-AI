"use client";

import { useEffect } from "react";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { bootstrapAuthSession } from "@/lib/auth";

export function AuthBootstrap() {
  const setUser = useAnalyzerStore((state) => state.setUser);

  useEffect(() => {
    let mounted = true;

    const run = async () => {
      const session = await bootstrapAuthSession();
      if (!mounted || !session?.user) return;
      setUser(session.user);
    };

    void run();

    return () => {
      mounted = false;
    };
  }, [setUser]);

  return null;
}
