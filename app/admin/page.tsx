"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Header } from "@/components/header";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { useRouter } from "next/navigation";
import { 
  Users, 
  BarChart3, 
  TrendingUp, 
  Search, 
  ShieldAlert, 
  ChevronRight,
  ArrowUpRight,
  Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface Stats {
  totalUsers: number;
  totalScans: number;
  avgRisk: number;
  recentScans: {
    skills: string[];
    risk: number;
    riskLevel: string;
    createdAt: string;
    userId?: {
      name: string;
      email: string;
      mobile: string;
    };
  }[];
  topSkills: { name: string; count: number }[];
}

export default function AdminPage() {
  const { user } = useAnalyzerStore();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user || !user.isAdmin || !user.hasPassword) {
      router.push("/");
      return;
    }

    const fetchStats = async () => {
      try {
        const res = await fetch("/api/admin/stats");
        const data = await res.json();
        setStats(data);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, [user, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--fun-blue)]" />
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <Header />

      <main className="mx-auto pt-24 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="mb-10">
          <h1 className="text-3xl font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
            Admin Dashboard 🔐
          </h1>
          <p className="text-[var(--muted-foreground)] font-medium">Real-time usage statistics and insights</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
          <StatCard 
            title="Total Users" 
            value={stats.totalUsers} 
            icon={<Users className="w-5 h-5" />} 
            color="fun-card-blue" 
          />
          <StatCard 
            title="Total Scans" 
            value={stats.totalScans} 
            icon={<Search className="w-5 h-5" />} 
            color="fun-card-purple" 
          />
          <StatCard 
            title="Avg Risk Score" 
            value={`${stats.avgRisk}%`} 
            icon={<ShieldAlert className="w-5 h-5" />} 
            color="fun-card-coral" 
          />
          <StatCard 
            title="User Engagement" 
            value="High 🔥" 
            icon={<TrendingUp className="w-5 h-5" />} 
            color="fun-card-yellow" 
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Recent Activity */}
          <div className="lg:col-span-2 space-y-6">
            <div className="fun-card p-6 bg-white">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                  Recent Scans
                </h3>
                <BarChart3 className="w-5 h-5 text-slate-300" />
              </div>
              <div className="space-y-4">
                {stats.recentScans.map((scan, i) => (
                  <div key={i} className="group p-4 rounded-2xl border-2 border-slate-50 hover:border-[var(--fun-blue)] hover:bg-slate-50/50 transition-all">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center font-black text-white shadow-sm ${
                          scan.riskLevel === 'critical' ? 'bg-[var(--fun-coral)]' : 
                          scan.riskLevel === 'high' ? 'bg-[var(--fun-orange)]' :
                          scan.riskLevel === 'medium' ? 'bg-[var(--fun-yellow)]' : 'bg-[var(--fun-green)]'
                        }`}>
                          {scan.risk}%
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-black text-[var(--foreground)] truncate">
                              {scan.userId?.name || "Guest User"}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 font-bold">
                              {scan.userId ? "Registered" : "Guest"}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-slate-500 mb-2 truncate">
                            {scan.skills.join(", ")}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 items-center">
                            {scan.userId && (
                              <>
                                <div className="text-[10px] text-slate-400 flex items-center gap-1 font-bold">
                                  <Search className="w-3 h-3" /> {scan.userId.email}
                                </div>
                                <div className="text-[10px] text-slate-400 flex items-center gap-1 font-bold">
                                  <Users className="w-3 h-3" /> {scan.userId.mobile}
                                </div>
                              </>
                            )}
                            <div className="text-[10px] text-[var(--fun-blue)] font-black uppercase">
                              {new Date(scan.createdAt).toLocaleDateString()} at {new Date(scan.createdAt).toLocaleTimeString()}
                            </div>
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-[var(--fun-blue)] group-hover:translate-x-1 transition-all shrink-0 mt-1" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-8">
            {/* Top Skills */}
            <div className="fun-card p-6 bg-white">
              <h3 className="text-lg font-black text-[var(--foreground)] mb-6" style={{ fontFamily: 'var(--font-outfit)' }}>
                Hot Skills 🔥
              </h3>
              <div className="space-y-4">
                {stats.topSkills.map((skill, i) => (
                  <div key={i} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{skill.name}</span>
                      <span className="text-[var(--fun-blue)]">{skill.count} scans</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${(skill.count / stats.totalScans) * 100}%` }}
                        className="h-full bg-[var(--fun-blue)]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="fun-card fun-card-blue p-6">
              <h3 className="text-lg font-black text-[var(--foreground)] mb-2" style={{ fontFamily: 'var(--font-outfit)' }}>
                Growth Tips
              </h3>
              <p className="text-xs text-[var(--muted-foreground)] font-medium mb-6">Suggestions to improve engagement</p>
              <div className="space-y-3">
                <Button variant="outline" className="w-full justify-between text-xs font-bold py-5">
                  Export User Data <ArrowUpRight className="w-4 h-4" />
                </Button>
                <Button variant="outline" className="w-full justify-between text-xs font-bold py-5">
                  Manage API Keys <ShieldAlert className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({ title, value, icon, color }: { title: string; value: string | number; icon: React.ReactNode; color: string }) {
  return (
    <motion.div 
      whileHover={{ y: -4 }}
      className={`fun-card ${color} p-6`}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="p-2 bg-white/50 rounded-lg">
          {icon}
        </div>
      </div>
      <div className="text-2xl font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
        {value}
      </div>
      <div className="text-xs text-[var(--muted-foreground)] font-bold uppercase tracking-wider mt-1">
        {title}
      </div>
    </motion.div>
  );
}
