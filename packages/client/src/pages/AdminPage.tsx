import { useEffect, useState, useRef, useCallback } from "react";
import { api } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { Header } from "@/components/header";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { useNavigate } from "react-router-dom";
import {
  Users, BarChart3, TrendingUp, Search, ShieldAlert, Loader2,
  Terminal, RefreshCw, ExternalLink, Activity,
  ArrowUpRight, Mail, Phone, Calendar, Crown, X
} from "lucide-react";

interface Stats {
  totalUsers: number; totalScans: number; avgRisk: number;
  recentScans: { _id: string; shareId: string; skills: string[]; risk: number; riskLevel: string; createdAt: string; userId?: { name: string; email: string; mobile: string } }[];
  topSkills: { name: string; count: number }[];
}
interface UserRow {
  id: string; name: string; email: string; mobile: string; profilePic?: string;
  isAdmin: boolean; createdAt: string;
  latestResult: { shareId: string; risk: number; riskLevel: string; skills: string[]; createdAt: string } | null;
}
interface LogEvent { timestamp: number; message: string; }
type Tab = "overview" | "users" | "logs";

function riskBg(l: string) {
  return ({ critical: "bg-red-500", high: "bg-orange-500", medium: "bg-yellow-400", low: "bg-green-500" } as Record<string,string>)[l] ?? "bg-slate-400";
}

export default function AdminPage() {
  const { user } = useAnalyzerStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [logs, setLogs] = useState<LogEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsLive, setLogsLive] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userRiskFilter, setUserRiskFilter] = useState("all");
  const [skillFilter, setSkillFilter] = useState("");
  const [skillSearch, setSkillSearch] = useState("");
  const [logSearch, setLogSearch] = useState("");
  const [logLevel, setLogLevel] = useState("all");
  const logsRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useEffect(() => {
    if (!user || !user.isAdmin || !user.hasPassword) { navigate("/"); return; }
    fetchStats();
  }, [user, navigate]);

  // Admin key from env — never hardcoded
  const adminKey = import.meta.env.VITE_ADMIN_KEY as string | undefined;
  const adminHeaders = { "X-Admin-Key": adminKey || "" };

  const fetchStats = async () => {
    setIsLoading(true);
    try { const res = await fetch(api("/api/admin/stats"), { headers: adminHeaders }); setStats(await res.json()); }
    catch (e) { console.error(e); } finally { setIsLoading(false); }
  };

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try { const res = await fetch(api("/api/admin/users"), { headers: adminHeaders }); setUsers(await res.json()); }
    catch (e) { console.error(e); } finally { setUsersLoading(false); }
  }, [adminKey]);

  const fetchLogs = useCallback(async (since?: number) => {
    setLogsLoading(true);
    try {
      const url = api(`/api/admin/logs${since ? `?since=${since}` : ""}`);
      const res = await fetch(url, { headers: adminHeaders });
      const data = await res.json();
      setLogs(prev => since ? [...prev, ...(data.events || [])].slice(-500) : (data.events || []));
    } catch (e) { console.error(e); } finally { setLogsLoading(false); }
  }, [adminKey]);

  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight;
  }, [logs]);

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

  useEffect(() => {
    if (tab === "users" && users.length === 0) fetchUsers();
    if (tab === "logs" && logs.length === 0) fetchLogs();
  }, [tab]);

  // All unique skills across users
  const allSkills = Array.from(new Set(users.flatMap(u => u.latestResult?.skills || []))).sort();
  const visibleSkills = allSkills.filter(s => !skillSearch || s.toLowerCase().includes(skillSearch.toLowerCase()));

  // Filtered users
  const filteredUsers = users.filter(u => {
    const matchSearch = !userSearch ||
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.mobile.includes(userSearch);
    const matchRisk = userRiskFilter === "all" || u.latestResult?.riskLevel === userRiskFilter || (!u.latestResult && userRiskFilter === "none");
    const matchSkill = !skillFilter || (u.latestResult?.skills || []).includes(skillFilter);
    return matchSearch && matchRisk && matchSkill;
  });

  // Filtered logs
  const filteredLogs = logs.filter(e => {
    const msg = e.message || "";
    const matchSearch = !logSearch || msg.toLowerCase().includes(logSearch.toLowerCase());
    const isError = /error|fail|exception|fatal/i.test(msg);
    const isWarn = /warn/i.test(msg);
    const isInfo = !isError && !isWarn;
    const matchLevel = logLevel === "all" || (logLevel === "error" && isError) || (logLevel === "warn" && isWarn) || (logLevel === "info" && isInfo);
    return matchSearch && matchLevel;
  });

  if (isLoading) return (
    <div className="h-screen flex items-center justify-center bg-[var(--background)]">
      <Loader2 className="w-8 h-8 animate-spin text-[var(--fun-blue)]" />
    </div>
  );
  if (!stats) return null;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "users",    label: "Users",    icon: <Users className="w-4 h-4" /> },
    { id: "logs",     label: "Live Logs",icon: <Terminal className="w-4 h-4" /> },
  ];

  return (
    // ── Full-screen, no page scroll ──
    <div className="h-screen flex flex-col overflow-hidden bg-[var(--background)]">
      <Header />

      {/* ── Scrollable-only-this area ── */}
      <div className="flex-1 flex flex-col overflow-hidden pt-20 px-4 sm:px-6 lg:px-8 pb-4">

        {/* Title + stat cards (fixed, not scrollable) */}
        <div className="shrink-0 mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black text-[var(--foreground)]" style={{ fontFamily: "var(--font-outfit)" }}>
              Admin Dashboard 🔐
            </h1>
            <p className="text-xs text-[var(--muted-foreground)] font-medium mt-0.5">
              {stats.totalUsers} users · {stats.totalScans} scans · {stats.avgRisk}% avg risk
            </p>
          </div>
          <button onClick={fetchStats} className="p-2 rounded-xl border-2 border-slate-200 hover:border-[var(--fun-blue)] transition-colors">
            <RefreshCw className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <StatCard title="Total Users"  value={stats.totalUsers}    icon={<Users className="w-5 h-5"/>}      color="fun-card-blue" />
          <StatCard title="Total Scans"  value={stats.totalScans}    icon={<Search className="w-5 h-5"/>}     color="fun-card-purple" />
          <StatCard title="Avg Risk"     value={`${stats.avgRisk}%`} icon={<ShieldAlert className="w-5 h-5"/>} color="fun-card-coral" />
          <StatCard title="Engagement"   value="Active 🔥"           icon={<TrendingUp className="w-5 h-5"/>} color="fun-card-yellow" />
        </div>

        {/* Tabs (fixed) */}
        <div className="shrink-0 flex gap-2 mb-4 p-1 bg-slate-100 rounded-2xl w-fit">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-bold transition-all ${
                tab === t.id ? "bg-white shadow-sm text-[var(--fun-blue)]" : "text-slate-500 hover:text-slate-700"
              }`}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* ── Tab content: fills remaining height, only data list scrolls ── */}
        <div className="flex-1 min-h-0">
          <AnimatePresence mode="wait">

            {/* OVERVIEW */}
            {tab === "overview" && (
              <motion.div key="overview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="h-full grid grid-cols-1 lg:grid-cols-3 gap-4">

                {/* Recent Scans — only this list scrolls */}
                <div className="lg:col-span-2 fun-card bg-white flex flex-col min-h-0">
                  <div className="shrink-0 flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-50">
                    <h3 className="font-black text-[var(--foreground)]" style={{ fontFamily: "var(--font-outfit)" }}>Recent Scans</h3>
                    <span className="text-xs text-slate-400 font-bold">{stats.recentScans.length} latest</span>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {stats.recentScans.map((scan, i) => (
                      <div key={i} className="group flex items-center gap-3 p-3 rounded-xl border-2 border-slate-50 hover:border-[var(--fun-blue)] hover:bg-slate-50/50 transition-all">
                        <div className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center font-black text-white text-sm ${riskBg(scan.riskLevel)}`}>
                          {scan.risk}%
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-sm font-black truncate max-w-[120px]">{scan.userId?.name || "Guest"}</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${scan.userId ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-500"}`}>
                              {scan.userId ? "Registered" : "Guest"}
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 truncate">
                            {scan.skills.slice(0, 4).join(", ")}{scan.skills.length > 4 ? ` +${scan.skills.length - 4}` : ""}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-[10px] font-black text-[var(--fun-blue)] uppercase">
                            {new Date(scan.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {new Date(scan.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                          </div>
                        </div>
                        {scan.shareId && (
                          <a href={`/results/${scan.shareId}`} target="_blank" rel="noreferrer"
                            className="shrink-0 p-1.5 rounded-lg hover:bg-blue-50 opacity-0 group-hover:opacity-100 transition-all">
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--fun-blue)]" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Hot Skills */}
                <div className="fun-card bg-white flex flex-col min-h-0">
                  <div className="shrink-0 px-5 pt-5 pb-3 border-b border-slate-50">
                    <h3 className="font-black text-[var(--foreground)]" style={{ fontFamily: "var(--font-outfit)" }}>Hot Skills 🔥</h3>
                  </div>
                  <div className="flex-1 overflow-y-auto p-5 space-y-3">
                    {stats.topSkills.map((skill, i) => (
                      <div key={i} className="space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold truncate max-w-[140px]">{skill.name}</span>
                          <span className="text-xs font-black text-[var(--fun-blue)] ml-2">{skill.count}</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <motion.div initial={{ width: 0 }}
                            animate={{ width: `${Math.max(5, (skill.count / (stats.topSkills[0]?.count || 1)) * 100)}%` }}
                            transition={{ delay: i * 0.05 }}
                            className="h-full bg-[var(--fun-blue)] rounded-full" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* USERS */}
            {tab === "users" && (
              <motion.div key="users" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="h-full fun-card bg-white flex flex-col min-h-0">

                {/* Toolbar row 1: title + search + refresh */}
                <div className="shrink-0 flex items-center gap-3 px-5 py-3 border-b border-slate-100">
                  <h3 className="font-black text-[var(--foreground)] shrink-0" style={{ fontFamily: "var(--font-outfit)" }}>
                    Users <span className="text-slate-400 font-bold text-sm">({filteredUsers.length})</span>
                  </h3>
                  <div className="flex items-center gap-2 flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input value={userSearch} onChange={e => setUserSearch(e.target.value)}
                      placeholder="Search name, email, phone…"
                      className="bg-transparent text-sm flex-1 outline-none placeholder:text-slate-400 font-medium" />
                    {userSearch && <button onClick={() => setUserSearch("")}><X className="w-3 h-3 text-slate-400" /></button>}
                  </div>
                  <button onClick={fetchUsers} disabled={usersLoading} className="shrink-0 p-2 rounded-xl hover:bg-slate-100">
                    <RefreshCw className={`w-4 h-4 text-slate-400 ${usersLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>

                {/* Toolbar row 2: risk chips + skill filter */}
                <div className="shrink-0 flex flex-wrap items-center gap-2 px-5 py-2 border-b border-slate-100 bg-slate-50/50">
                  {["all","low","medium","high","critical","none"].map(r => (
                    <button key={r} onClick={() => setUserRiskFilter(r)}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg capitalize transition-all ${
                        userRiskFilter === r ? "bg-[var(--fun-blue)] text-white" : "bg-white border border-slate-200 text-slate-500 hover:bg-slate-100"
                      }`}>
                      {r === "none" ? "No scan" : r}
                    </button>
                  ))}

                  {/* Skill filter */}
                  {allSkills.length > 0 && (
                    <div className="relative flex-1 min-w-[160px]">
                      <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1">
                        <span className="text-slate-400 text-[11px] font-bold shrink-0">🎯</span>
                        <input
                          value={skillSearch}
                          onChange={e => setSkillSearch(e.target.value)}
                          placeholder={skillFilter || "Filter by skill…"}
                          className="bg-transparent text-xs flex-1 outline-none placeholder:text-slate-400 font-medium"
                        />
                        {(skillFilter || skillSearch) && (
                          <button onClick={() => { setSkillFilter(""); setSkillSearch(""); }}>
                            <X className="w-3 h-3 text-slate-400" />
                          </button>
                        )}
                      </div>
                      {skillSearch && visibleSkills.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-20 max-h-40 overflow-y-auto">
                          {visibleSkills.map(s => (
                            <button key={s} onClick={() => { setSkillFilter(s); setSkillSearch(""); }}
                              className={`w-full text-left px-4 py-2 text-sm font-medium hover:bg-slate-50 transition-colors ${
                                skillFilter === s ? "text-[var(--fun-blue)] font-bold" : "text-slate-700"
                              }`}>
                              {s}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {skillFilter && (
                    <span className="flex items-center gap-1.5 text-xs font-bold bg-[var(--fun-blue)] text-white px-2.5 py-1 rounded-full">
                      {skillFilter}
                      <button onClick={() => setSkillFilter("")} className="hover:opacity-70"><X className="w-3 h-3" /></button>
                    </span>
                  )}
                </div>

                {/* Scrollable user list */}
                <div className="flex-1 overflow-y-auto divide-y divide-slate-50">
                  {usersLoading ? (
                    <div className="flex items-center justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-[var(--fun-blue)]" /></div>
                  ) : filteredUsers.length === 0 ? (
                    <div className="text-center py-16 text-slate-400 text-sm font-medium">No users match your filters</div>
                  ) : filteredUsers.map(u => (
                    <div key={u.id} className="group flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50/70 transition-colors">
                      <div className="shrink-0 w-9 h-9 rounded-xl overflow-hidden bg-slate-100 flex items-center justify-center">
                        {u.profilePic
                          ? <img src={u.profilePic} alt={u.name} className="w-full h-full object-cover" />
                          : <span className="text-base font-black text-slate-400">{u.name[0]?.toUpperCase()}</span>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="font-black text-sm truncate">{u.name}</span>
                          {u.isAdmin && <Crown className="w-3 h-3 text-amber-500 shrink-0" />}
                        </div>
                        <div className="flex flex-wrap gap-x-3">
                          <span className="flex items-center gap-1 text-[11px] text-slate-400"><Mail className="w-3 h-3" /><span className="truncate max-w-[150px]">{u.email}</span></span>
                          <span className="flex items-center gap-1 text-[11px] text-slate-400"><Phone className="w-3 h-3" />{u.mobile}</span>
                          <span className="flex items-center gap-1 text-[11px] text-slate-400"><Calendar className="w-3 h-3" />{new Date(u.createdAt).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})}</span>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        {u.latestResult ? (
                          <>
                            <div className={`inline-flex text-xs font-black text-white px-2 py-0.5 rounded-lg mb-1 ${riskBg(u.latestResult.riskLevel)}`}>{u.latestResult.risk}%</div>
                            <div className="text-[10px] text-slate-400 max-w-[110px] text-right truncate">
                              {u.latestResult.skills.slice(0,3).join(", ")}{u.latestResult.skills.length > 3 ? ` +${u.latestResult.skills.length-3}` : ""}
                            </div>
                          </>
                        ) : <span className="text-[11px] text-slate-300">No scan</span>}
                      </div>
                      {u.latestResult?.shareId && (
                        <a href={`/results/${u.latestResult.shareId}`} target="_blank" rel="noreferrer"
                          className="shrink-0 flex items-center gap-1 text-xs font-bold text-[var(--fun-blue)] opacity-0 group-hover:opacity-100 bg-blue-50 px-2.5 py-1.5 rounded-lg hover:bg-blue-100 transition-all">
                          View <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* LOGS */}
            {tab === "logs" && (
              <motion.div key="logs" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="h-full fun-card bg-[#0d1117] flex flex-col min-h-0 overflow-hidden">

                {/* Toolbar (fixed) */}
                <div className="shrink-0 flex flex-wrap items-center gap-3 px-4 py-3 border-b border-white/10">
                  <Terminal className="w-4 h-4 text-green-400 shrink-0" />
                  {/* Search */}
                  <div className="flex items-center gap-2 flex-1 min-w-[160px] bg-white/10 border border-white/20 rounded-xl px-3 py-1.5">
                    <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <input value={logSearch} onChange={e => setLogSearch(e.target.value)}
                      placeholder="Filter logs…"
                      className="bg-transparent text-xs font-mono flex-1 outline-none text-slate-300 placeholder:text-slate-600" />
                    {logSearch && <button onClick={() => setLogSearch("")}><X className="w-3 h-3 text-slate-500" /></button>}
                  </div>
                  {/* Level filter */}
                  <div className="flex gap-1">
                    {["all","error","warn","info"].map(l => (
                      <button key={l} onClick={() => setLogLevel(l)}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg capitalize transition-all ${
                          logLevel === l
                            ? l === "error" ? "bg-red-500/30 text-red-400 border border-red-500/40"
                            : l === "warn"  ? "bg-yellow-500/30 text-yellow-400 border border-yellow-500/40"
                            : l === "info"  ? "bg-blue-500/30 text-blue-400 border border-blue-500/40"
                            : "bg-white/20 text-white"
                            : "bg-white/5 text-slate-500 hover:bg-white/10"
                        }`}>
                        {l}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => fetchLogs()} disabled={logsLoading}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition-colors">
                    <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? "animate-spin" : ""}`} /> Refresh
                  </button>
                  <button onClick={() => setLogsLive(l => !l)}
                    className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition-all ${
                      logsLive ? "bg-green-500/20 text-green-400 border border-green-500/30" : "text-slate-500 hover:text-slate-300"
                    }`}>
                    <Activity className="w-3.5 h-3.5" />{logsLive ? "Live" : "Go Live"}
                  </button>
                </div>

                {/* Scrollable log output */}
                <div ref={logsRef} className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-0.5"
                  style={{ scrollbarWidth: "thin", scrollbarColor: "#333 transparent" }}>
                  {logsLoading && logs.length === 0 ? (
                    <div className="flex items-center justify-center h-full gap-2 text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading logs…
                    </div>
                  ) : filteredLogs.length === 0 ? (
                    <div className="text-slate-600 text-center pt-20">No logs match. Click Refresh.</div>
                  ) : filteredLogs.map((e, i) => {
                    const msg = e.message || "";
                    const isError = /error|fail|exception|fatal/i.test(msg);
                    const isWarn  = /warn/i.test(msg);
                    const isOk    = /✓|success|started|ready|connected/i.test(msg);
                    const color   = isError ? "text-red-400" : isWarn ? "text-yellow-400" : isOk ? "text-green-400" : "text-slate-400";
                    return (
                      <div key={i} className="flex gap-3 hover:bg-white/5 rounded px-2 py-0.5 -mx-2">
                        <span className="text-slate-600 shrink-0">
                          {new Date(e.timestamp || 0).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                        </span>
                        <span className={`${color} break-all`}>{msg}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Footer */}
                <div className="shrink-0 px-4 py-2 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[11px] text-slate-600 font-mono">{filteredLogs.length} / {logs.length} events</span>
                  {logsLive && <span className="flex items-center gap-1.5 text-[11px] text-green-400 font-bold"><span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />Polling every 5s</span>}
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, color }: { title: string; value: string | number; icon: React.ReactNode; color: string }) {
  return (
    <motion.div whileHover={{ y: -3 }} className={`fun-card ${color} p-4`}>
      <div className="flex items-center justify-between mb-2"><div className="p-1.5 bg-white/50 rounded-lg">{icon}</div></div>
      <div className="text-2xl font-black text-[var(--foreground)]" style={{ fontFamily: "var(--font-outfit)" }}>{value}</div>
      <div className="text-xs text-[var(--muted-foreground)] font-bold uppercase tracking-wider mt-1">{title}</div>
    </motion.div>
  );
}
