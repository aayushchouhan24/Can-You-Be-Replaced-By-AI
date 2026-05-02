"use client";

import { useEffect, useState, use } from "react";
import { Header } from "@/components/header";
import { ResultCard } from "@/components/result-card";
import { ExplanationSection } from "@/components/explanation-section";
import { ActionSection } from "@/components/action-section";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { AnalysisResult } from "@/types";

export default function SharedResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchResult() {
      try {
        const res = await fetch(`/api/results/${id}`);
        if (!res.ok) throw new Error("Result not found");
        const data = await res.json();
        setResult(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    }
    fetchResult();
  }, [id]);

  return (
    <div className="min-h-screen">
      <Header />
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 pb-12 sm:pb-16">
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-500 mb-3" />
            <p className="text-sm text-zinc-600">Loading...</p>
          </div>
        )}
        {error && (
          <div className="text-center py-20">
            <p className="text-sm text-zinc-400 mb-4">{error}</p>
            <Link href="/analyze">
              <Button>Run your own analysis <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </div>
        )}
        {result && (
          <div className="space-y-4">
            <div className="mb-4 sm:mb-6">
              <p className="text-xs text-zinc-600 mb-1">Shared result</p>
              <h1 className="text-base sm:text-lg font-semibold text-zinc-100">AI Risk Assessment</h1>
              <p className="text-sm text-zinc-500 mt-1">{result.skills.join(", ")}</p>
            </div>
            <ResultCard result={result} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ExplanationSection result={result} />
              <ActionSection result={result} />
            </div>
            <div className="text-center pt-4 sm:pt-6">
              <Link href="/analyze">
                <Button>Run your own <ArrowRight className="h-4 w-4" /></Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
