import { useEffect, useState, useRef, useCallback } from "react";
import { api } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { Header } from "@/components/header";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { useNavigate } from "react-router-dom";
import {
  Users, BarChart3, TrendingUp, Search, ShieldAlert, Loader2,
  Terminal, RefreshCw, ExternalLink, ChevronRight, Activity,
  ArrowUpRight, Mail, Phone, Calendar, Crown
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────
interface Stats {
  totalUsers: number;
  totalScans: number;
  avgRisk: number;
  recentScans: {
    _id: string;
    shareId: string;
    skills: string[];
    risk: number;
    riskLevel: string;
    createdAt: string;
    userId?: { name: string; email: string; mobile: string; profilePic?: string };
  }[];
  topSkills: { name: string; count: number }[];
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  mobile: string;
  profilePic?: string;
  isAdmin: boolean;
  createdAt: string;
  latestResult: {
    shareId: string;
    risk: number;
    riskLevel: string;
    skills: string[];
    createdAt: string;
  } | null;
}

interface LogEvent {
  timestamp: number;
  message: string;
}

type Tab = "overview" | "users" | "logs";

const RISK_COLOR: Record<string, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#22c55e",
};

function riskBg(level: string) {
  return { critical: "bg-red-500", high: "bg-orange-500", medium: "bg-yellow-400", low: "bg-green-500" }[level] ?? "bg-slate-400";
}

// ── Main Component ─────────────────────────────────────────────
export default function AdminPage() {
  const { user } = useAnalyzerStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [logs, setLogs] = useState<LogEvent[]>([]);
  const [logGroup, setLogGroup] = useState("/ecs/cybrba-api");
  const [isLoading, setIsLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsLive, setLogsLive] = useState(false);
  const logsRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useEffect(() => {
    if (!user || !user.isAdmin || !user.hasPassword) { navigate("/"); return; }
    fetchStats();
  }, [user, navigate]);

  const fetchStats = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(api("/api/admin/stats"));
      setStats(await res.json());
    } catch (e) { console.error(e); }
    finally { setIsLoading(false); }
  };

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await fetch(api("/api/admin/users"));
      setUsers(await res.json());
    } catch (e) { console.error(e); }
    finally { setUsersLoading(false); }
  }, []);

  const fetchLogs = useCallback(async (since?: number) => {
    setLogsLoading(true);
    try {
      const url = api(`/api/admin/logs?group=${encodeURIComponent(logGroup)}${since ? `&since=${since}` : ""}`);
      const res = await fetch(url);
      const data = await res.json();
      setLogs(prev => since ? [...prev, ...(data.events || [])].slice(-500) : (data.events || []));
    } catch (e) { console.error(e); }
    finally { setLogsLoading(false); }
  }, [logGroup]);

  // Auto-scroll logs to bottom
  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight;
  }, [logs]);

  // Live polling
  useEffect(() => {
    clearInterval(pollRef.current);
    if (logsLive && tab === "logs") {
      pollRef.current = setInterval(() => {
        const since = logs.length > 0 ? logs[logs.length - 1].timestamp + 1 : undefined;
        fetchLogs(since);
      }, 5000);
    }
    return () => clearInterval(pollRef.current);
  }, [logsLive, tab, logs, fetchLogs]);

  // Load data when tab changes
  useEffect(() => {
    if (tab === "users" && users.length === 0) fetchUsers();
    if (tab === "logs" && logs.length === 0) fetchLogs();
  }, [tab]);

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
      <Loader2 className="w-8 h-8 animate-spin text-[var(--fun-blue)]" />
    </div>
  );
  if (!stats) return null;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "users", label: "Users", icon: <Users className="w-4 h-4" /> },
    { id: "logs", label: "Live Logs", icon: <Terminal className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <Header />
      <main className="mx-auto max-w-7xl pt-24 pb-12 px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black text-[var(--foreground)]" style={{ fontFamily: "var(--font-outfit)" }}>
              Admin Dashboard 🔐
            </h1>
            <p className="text-[var(--muted-foreground)] font-medium text-sm mt-1">
              {stats.totalUsers} users · {stats.totalScans} scans · {stats.avgRisk}% avg risk
            </p>
          </div>
          <button onClick={fetchStats} className="p-2 rounded-xl border-2 border-slate-200 hover:border-[var(--fun-blue)] transition-colors">
            <RefreshCw className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard title="Total Users" value={stats.totalUsers} icon={<Users className="w-5 h-5" />} color="fun-card-blue" />
          <StatCard title="Total Scans" value={stats.totalScans} icon={<Search className="w-5 h-5" />} color="fun-card-purple" />
          <StatCard title="Avg Risk" value={`${stats.avgRisk}%`} icon={<ShieldAlert className="w-5 h-5" />} color="fun-card-coral" />
          <StatCard title="Engagement" value="Active 🔥" icon={<TrendingUp className="w-5 h-5" />} color="fun-card-yellow" />
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 p-1 bg-slate-100 rounded-2xl w-fit">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                tab === t.id ? "bg-white shadow-sm text-[var(--fun-blue)]" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {/* ── OVERVIEW TAB ── */}
          {tab === "overview" && (
            <motion.div key="overview" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Recent Scans */}
              <div className="lg:col-span-2 fun-card p-6 bg-white">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-lg font-black text-[var(--foreground)]" style={{ fontFamily: "var(--font-outfit)" }}>Recent Scans</h3>
                  <span className="text-xs text-slate-400 font-bold">{stats.recentScans.length} latest</span>
                </div>
                <div className="space-y-3">
                  {stats.recentScans.map((scan, i) => (
                    <div key={i} className="group flex items-center gap-3 p-3 rounded-xl border-2 border-slate-50 hover:border-[var(--fun-blue)] hover:bg-slate-50/50 transition-all">
                      {/* Risk badge */}
                      <div className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center font-black text-white text-sm ${riskBg(scan.riskLevel)}`}>
                        {scan.risk}%
                      </div>
                      {/* User info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-sm font-black text-[var(--foreground)] truncate max-w-[120px]">
                            {scan.userId?.name || "Guest"}
                          </span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${scan.userId ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-500"}`}>
                            {scan.userId ? "Registered" : "Guest"}
                          </span>
                        </div>
                        {/* Skills — truncated with ellipsis */}
                        <div className="text-xs text-slate-400 font-medium truncate max-w-xs">
                          {scan.skills.slice(0, 5).join(", ")}{scan.skills.length > 5 ? ` +${scan.skills.length - 5}` : ""}
                        </div>
                      </div>
                      {/* Meta */}
                      <div className="shrink-0 text-right">
                        <div className="text-[10px] font-black text-[var(--fun-blue)] uppercase">
                          {new Date(scan.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                        </div>
                        <div className="text-[10px] text-slate-400 font-medium">
                          {new Date(scan.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                      {/* View link */}
                      {scan.shareId && (
                        <a href={`/result/${scan.shareId}`} target="_blank" rel="noreferrer"
                          className="shrink-0 p-1.5 rounded-lg hover:bg-blue-50 transition-colors opacity-0 group-hover:opacity-100">
                          <ExternalLink className="w-3.5 h-3.5 text-[var(--fun-blue)]" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Hot Skills */}
              <div className="fun-card p-6 bg-white">
                <h3 className="text-lg font-black text-[var(--foreground)] mb-5" style={{ fontFamily: "var(--font-outfit)" }}>Hot Skills 🔥</h3>
                <div className="space-y-3">
                  {stats.topSkills.map((skill, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-[var(--foreground)] truncate max-w-[140px]">{skill.name}</span>
                        <span className="text-xs font-black text-[var(--fun-blue)] shrink-0 ml-2">{skill.count}</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(5, (skill.count / (stats.topSkills[0]?.count || 1)) * 100)}%` }}
                          transition={{ delay: i * 0.05 }}
                          className="h-full bg-[var(--fun-blue)] rounded-full"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* ── USERS TAB ── */}
          {tab === "users" && (
            <motion.div key="users" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="fun-card bg-white overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                  <h3 className="font-black text-[var(--foreground)]" style={{ fontFamily: "var(--font-outfit)" }}>
                    All Users <span className="text-slate-400 font-bold text-sm">({users.length})</span>
                  </h3>
                  <button onClick={fetchUsers} disabled={usersLoading} className="p-2 rounded-xl hover:bg-slate-100 transition-colors">
                    <RefreshCw className={`w-4 h-4 text-slate-400 ${usersLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>
                {usersLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <Loader2 className="w-6 h-6 animate-spin text-[var(--fun-blue)]" />
                  </div>
                ) : (
                  <div className="divide-y divide-slate-50">
                    {users.map((u) => (
                      <div key={u.id} className="group flex items-center gap-4 px-6 py-4 hover:bg-slate-50/70 transition-colors">
                        {/* Avatar */}
                        <div className="shrink-0 w-10 h-10 rounded-xl overflow-hidden bg-slate-100 flex items-center justify-center">
                          {u.profilePic
                            ? <img src={u.profilePic} alt={u.name} className="w-full h-full object-cover" />
                            : <span className="text-lg font-black text-slate-400">{u.name[0]?.toUpperCase()}</span>
                          }
                        </div>
                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-black text-sm text-[var(--foreground)] truncate">{u.name}</span>
                            {u.isAdmin && <Crown className="w-3 h-3 text-amber-500 shrink-0" />}
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                            <span className="flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                              <Mail className="w-3 h-3" /><span className="truncate max-w-[160px]">{u.email}</span>
                            </span>
                            <span className="flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                              <Phone className="w-3 h-3" />{u.mobile}
                            </span>
                            <span className="flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                              <Calendar className="w-3 h-3" />
                              {new Date(u.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                            </span>
                          </div>
                        </div>
                        {/* Latest result */}
                        <div className="shrink-0 text-right">
                          {u.latestResult ? (
                            <>
                              <div className={`inline-flex items-center gap-1 text-xs font-black text-white px-2 py-0.5 rounded-lg mb-1 ${riskBg(u.latestResult.riskLevel)}`}>
                                {u.latestResult.risk}%
                              </div>
                              <div className="text-[10px] text-slate-400 font-medium max-w-[120px] text-right truncate">
                                {u.latestResult.skills.slice(0, 3).join(", ")}
                                {u.latestResult.skills.length > 3 && ` +${u.latestResult.skills.length - 3}`}
                              </div>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-300 font-medium">No scan yet</span>
                          )}
                        </div>
                        {/* View Result */}
                        {u.latestResult?.shareId && (
                          <a href={`/result/${u.latestResult.shareId}`} target="_blank" rel="noreferrer"
                            className="shrink-0 flex items-center gap-1.5 text-xs font-bold text-[var(--fun-blue)] opacity-0 group-hover:opacity-100 transition-opacity bg-blue-50 px-3 py-1.5 rounded-lg hover:bg-blue-100">
                            View <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                    {users.length === 0 && (
                      <div className="py-16 text-center text-slate-400 font-medium">No users yet</div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ── LOGS TAB ── */}
          {tab === "logs" && (
            <motion.div key="logs" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="fun-card bg-[#0d1117] overflow-hidden">
                {/* Toolbar */}
                <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
                  <Terminal className="w-4 h-4 text-green-400 shrink-0" />
                  <select
                    value={logGroup}
                    onChange={e => { setLogGroup(e.target.value); setLogs([]); }}
                    className="bg-white/10 text-white text-xs font-mono px-3 py-1.5 rounded-lg border border-white/20 focus:outline-none"
                  >
                    <option value="/ecs/cybrba-api">/ecs/cybrba-api</option>
                    <option value="/ecs/cybrba-worker">/ecs/cybrba-worker</option>
                  </select>
                  <div className="flex-1" />
                  <button
                    onClick={() => fetchLogs()}
                    disabled={logsLoading}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? "animate-spin" : ""}`} /> Refresh
                  </button>
                  <button
                    onClick={() => setLogsLive(l => !l)}
                    className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all ${
                      logsLive ? "bg-green-500/20 text-green-400 border border-green-500/30" : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    {logsLive ? "Live" : "Go Live"}
                  </button>
                </div>
                {/* Log output */}
                <div
                  ref={logsRef}
                  className="h-[520px] overflow-y-auto p-4 font-mono text-xs space-y-1"
                  style={{ scrollbarWidth: "thin", scrollbarColor: "#333 transparent" }}
                >
                  {logsLoading && logs.length === 0 ? (
                    <div className="flex items-center justify-center h-full gap-2 text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading logs...
                    </div>
                  ) : logs.length === 0 ? (
                    <div className="text-slate-500 text-center pt-20">No logs available. Click Refresh.</div>
                  ) : (
                    logs.map((e, i) => {
                      const isError = /error|fail|exception|fatal/i.test(e.message || "");
                      const isWarn = /warn|warning/i.test(e.message || "");
                      const isSuccess = /✓|success|started|ready|connected/i.test(e.message || "");
                      const color = isError ? "text-red-400" : isWarn ? "text-yellow-400" : isSuccess ? "text-green-400" : "text-slate-400";
                      return (
                        <div key={i} className="flex gap-3 group hover:bg-white/5 rounded px-2 py-0.5 -mx-2">
                          <span className="text-slate-600 shrink-0">
                            {new Date(e.timestamp || 0).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                          </span>
                          <span className={`${color} break-all`}>{e.message}</span>
                        </div>
                      );
                    })
                  )}
                </div>
                {/* Footer */}
                <div className="px-4 py-2 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[11px] text-slate-600 font-mono">{logs.length} events</span>
                  {logsLive && <span className="flex items-center gap-1.5 text-[11px] text-green-400 font-bold"><span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />Polling every 5s</span>}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function StatCard({ title, value, icon, color }: { title: string; value: string | number; icon: React.ReactNode; color: string }) {
  return (
    <motion.div whileHover={{ y: -3 }} className={`fun-card ${color} p-5`}>
      <div className="flex items-center justify-between mb-3">
        <div className="p-2 bg-white/50 rounded-lg">{icon}</div>
      </div>
      <div className="text-2xl font-black text-[var(--foreground)]" style={{ fontFamily: "var(--font-outfit)" }}>{value}</div>
      <div className="text-xs text-[var(--muted-foreground)] font-bold uppercase tracking-wider mt-1">{title}</div>
    </motion.div>
  );
}
