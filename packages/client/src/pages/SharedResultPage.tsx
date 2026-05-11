import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Header } from "@/components/header";
import { ResultCard } from "@/components/result-card";
import { ExplanationSection } from "@/components/explanation-section";
import { ActionSection } from "@/components/action-section";
import { NewsSection } from "@/components/news-section";
import { ProfileInsights } from "@/components/profile-insights";
import { Button } from "@/components/ui/button";
import { Loader2, ArrowRight, Share2, User as UserIcon } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import type { AnalysisResult } from "@/types";
import { toast } from "sonner";

type SharedResult = AnalysisResult & {
  user?: { name: string; profilePic?: string } | null;
};

export default function SharedResultPage() {
  const { id } = useParams<{ id: string }>();
  const [result, setResult] = useState<SharedResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleShare = async () => {
    const shareId = result?.id || result?.shareId;
    if (!shareId) return;
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied! 🎉 Share it with your friends!");
    } catch {
      prompt("Copy this link:", url);
    }
  };

  useEffect(() => {
    async function fetchResult() {
      try {
        const res = await fetch(api(`/api/results/${id}`));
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
    <div className="min-h-screen bg-[var(--background)]">
      <Header />
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 pb-12 sm:pb-16">
        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--fun-blue)] mb-3" />
            <p className="text-sm font-bold text-slate-500">Retrieving scan data...</p>
          </div>
        )}
        {error && (
          <div className="text-center py-20 fun-card max-w-md mx-auto bg-white">
            <p className="text-sm font-bold text-[var(--fun-coral)] mb-4">{error}</p>
            <Link to="/analyze">
              <Button>Run your own analysis <ArrowRight className="h-4 w-4 ml-2" /></Button>
            </Link>
          </div>
        )}
        {result && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
              <div>
                <div className="flex items-center gap-2 mb-1">
                   <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--fun-blue)] text-white font-black uppercase tracking-tighter">Public Report</span>
                   <span className="text-[10px] text-slate-400 font-bold uppercase">{new Date(result.analyzedAt || result.createdAt || new Date()).toLocaleDateString()}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                  AI Risk Report 🤖
                </h1>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleShare} className="font-bold">
                  <Share2 className="h-3.5 w-3.5 mr-2" /> Share Result
                </Button>
                <Link to="/analyze">
                  <Button size="sm" className="font-bold">Check Mine! ✨</Button>
                </Link>
              </div>
            </div>

            {result.user && (
              <div className="fun-card bg-white p-4 flex items-center gap-4 border-2 border-slate-200">
                <div className="w-12 h-12 rounded-2xl overflow-hidden bg-slate-100 border-2 border-slate-200 shrink-0">
                  {result.user.profilePic ? (
                    <img src={result.user.profilePic} alt={result.user.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <UserIcon className="w-6 h-6 text-slate-400" />
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Report by</p>
                  <p className="text-sm font-black text-[var(--foreground)]">{result.user.name}</p>
                </div>
              </div>
            )}

            <ResultCard result={result} />
            <ProfileInsights result={result} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ExplanationSection result={result} />
              <NewsSection result={result} />
            </div>
            <ActionSection result={result} />
            <div className="text-center pt-4 sm:pt-6">
              <Link to="/analyze">
                <Button>Run your own <ArrowRight className="h-4 w-4" /></Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
