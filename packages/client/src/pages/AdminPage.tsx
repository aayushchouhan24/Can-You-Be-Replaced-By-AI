import { useEffect, useState, useRef, useCallback } from "react";
import { api } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { Header } from "@/components/header";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { useNavigate } from "react-router-dom";
import {
  Users, BarChart3, TrendingUp, Search, ShieldAlert, Loader2,
  Terminal, RefreshCw, ExternalLink, Activity,
  ArrowUpRight, Mail, Phone, Calendar, Crown, X,
  Bot, Send, Zap, CheckCircle2, XCircle, ChevronDown,
  GripVertical, Trash2, AlertTriangle, Plus, Edit2,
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
interface LogEvent { timestamp: number; level: string; source: string; message: string; }
type Tab = "overview" | "users" | "logs" | "ai";

interface UserDetail {
  user: {
    _id: string; name: string; email: string; mobile: string; profilePic?: string;
    isAdmin: boolean; createdAt: string;
    clientIntel?: Record<string, any>;
  };
  results: {
    shareId: string; risk: number; riskLevel: string; skills: string[];
    context?: any; createdAt: string;
  }[];
}

interface BedrockModelDoc {
  modelId: string;
  label?: string;
  types: string[];  // renamed from 'type' in the new schema
  enabled: boolean;
  addedAt?: string;
}
interface ModelStatus { modelId: string; status: "idle" | "testing" | "ok" | "error"; latencyMs?: number; error?: string; }
interface ChatMessage { role: "user" | "assistant"; content: string; modelId?: string; latencyMs?: number; tokens?: { in: number; out: number } | null; }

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
  const [logLevel, setLogLevel] = useState("info");
  const logsRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // AI model tester state
  const [models, setModels] = useState<BedrockModelDoc[]>([]);
  const [modelStatuses, setModelStatuses] = useState<Record<string, ModelStatus>>({});
  const [selectedModel, setSelectedModel] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("You are a helpful AI assistant.");
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [newModelId, setNewModelId] = useState("");
  const [newModelType, setNewModelType] = useState<string[]>(["reasoning"]);
  const [filterType, setFilterType] = useState("all");
  const [addingModel, setAddingModel] = useState(false);
  const [addError, setAddError] = useState("");
  const [editModal, setEditModal] = useState<{ show: boolean; doc?: BedrockModelDoc }>({ show: false });
  const [editData, setEditData] = useState<{ label: string; types: string[] }>({ label: "", types: [] });
  const [rankings, setRankings] = useState<Record<string, string[]>>({});  // type → ordered modelId[]
  const [confirmModal, setConfirmModal] = useState<{ show: boolean; title: string; message: string; onConfirm: () => void; type: "danger" | "warning" }>({
    show: false, title: "", message: "", onConfirm: () => {}, type: "warning"
  });
  const [userDetailModal, setUserDetailModal] = useState<{ show: boolean; data: UserDetail | null; loading: boolean }>({
    show: false, data: null, loading: false,
  });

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

  const fetchModels = useCallback(async () => {
    try {
      const [modelsRes, rankingsRes] = await Promise.all([
        fetch(api("/api/admin/models"), { headers: adminHeaders, cache: "no-cache" }),
        fetch(api("/api/admin/rankings"), { headers: adminHeaders, cache: "no-cache" }),
      ]);
      const modelsData = await modelsRes.json();
      const rankingsData = await rankingsRes.json();

      // Normalise models — handle old 'type' field or new 'types' field
      const docs: BedrockModelDoc[] = (modelsData.models || []).map((m: any) => ({
        ...m,
        types: m.types ?? (Array.isArray(m.type) ? m.type : m.type ? [m.type] : ["reasoning"]),
      }));
      setModels(docs);
      setSelectedModel(prev => prev || (docs[0]?.modelId ?? ""));
      setModelStatuses(prev => docs.reduce((acc, d) => ({
        ...acc,
        [d.modelId]: prev[d.modelId] || { modelId: d.modelId, status: "idle" }
      }), {}));

      // Build rankings map: type → [modelId in order]
      const rankMap: Record<string, string[]> = {};
      for (const r of (rankingsData.rankings || [])) {
        rankMap[r.type] = r.models;
      }
      setRankings(rankMap);
    } catch (e) { console.error(e); }
  }, [adminKey]);

  const addNewModel = async () => {
    if (!newModelId.trim() || addingModel) return;
    const modelToAdd = newModelId.trim();
    setAddingModel(true); setAddError("");
    try {
      const res = await fetch(api("/api/admin/models"), {
        method: "POST",
        headers: { ...adminHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ modelId: modelToAdd, types: newModelType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      
      setNewModelId("");
      await fetchModels();

      // Auto-validate the new model
      const success = await pingModel(modelToAdd);
      if (!success) {
        setAddError(`Model ${modelToAdd} failed validation and was removed.`);
        await deleteModel(modelToAdd);
      }
    } catch (e) { setAddError((e as Error).message); }
    finally { setAddingModel(false); }
  };

  const deleteModel = async (modelId: string) => {
    try {
      await fetch(api(`/api/admin/models/${encodeURIComponent(modelId)}`), {
        method: "DELETE", headers: adminHeaders,
      });
      if (selectedModel === modelId) setSelectedModel("");
      await fetchModels();
    } catch (e) { console.error(e); }
  };

  const saveModelEdit = async () => {
    if (!editModal.doc) return;
    try {
      const res = await fetch(api(`/api/admin/models/${encodeURIComponent(editModal.doc.modelId)}`), {
        method: "PUT",
        headers: { ...adminHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ label: editData.label, types: editData.types }),
      });
      if (res.ok) {
        setEditModal({ show: false });
        await fetchModels();
      }
    } catch (e) { console.error(e); }
  };

  const toggleModelEnabled = async (modelId: string, enabled: boolean) => {
    try {
      await fetch(api(`/api/admin/models/${encodeURIComponent(modelId)}`), {
        method: "PATCH",
        headers: { ...adminHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      setModels(prev => prev.map(m => m.modelId === modelId ? { ...m, enabled } : m));
    } catch (e) { console.error(e); }
  };

  const removeAllModels = async () => {
    try {
      const res = await fetch(api("/api/admin/models"), { method: "DELETE", headers: adminHeaders });
      if (res.ok) {
        setModels([]);
        setSelectedModel("");
      }
    } catch (e) { console.error(e); }
  };

  const handleReorder = async (draggedId: string, targetId: string) => {
    if (filterType === "all") return;

    // Get the current ordered list for this type from rankings
    const currentRanked = rankings[filterType] ?? [];
    // Also include any models not yet in rankings (at end)
    const typeModels = models.filter(m => m.types.includes(filterType));
    const ranked = [
      ...currentRanked.filter(id => typeModels.some(m => m.modelId === id)),
      ...typeModels.filter(m => !currentRanked.includes(m.modelId)).map(m => m.modelId),
    ];

    const dIdx = ranked.indexOf(draggedId);
    const tIdx = ranked.indexOf(targetId);
    if (dIdx === -1 || tIdx === -1) return;

    const newOrder = [...ranked];
    const [removed] = newOrder.splice(dIdx, 1);
    newOrder.splice(tIdx, 0, removed);

    // Optimistic update
    setRankings(prev => ({ ...prev, [filterType]: newOrder }));

    try {
      const res = await fetch(api("/api/admin/models/reorder"), {
        method: "PUT",
        headers: { ...adminHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: newOrder, type: filterType }),
      });
      if (!res.ok) throw new Error("Save failed");
      await fetchModels(); // refresh both models + rankings
    } catch (e) { console.error(e); await fetchModels(); }
  };

  const pingModel = async (modelId: string) => {
    setModelStatuses(prev => ({ ...prev, [modelId]: { modelId, status: "testing" } }));
    try {
      const res = await fetch(api("/api/admin/models/ping"), {
        method: "POST",
        headers: { ...adminHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ modelId }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Failed");
      setModelStatuses(prev => ({ ...prev, [modelId]: { modelId, status: "ok", latencyMs: data.latencyMs } }));
      return true;
    } catch (e) {
      setModelStatuses(prev => ({ ...prev, [modelId]: { modelId, status: "error", error: (e as Error).message } }));
      return false;
    }
  };

  const sendChat = async () => {
    if (!chatInput.trim() || chatLoading || !selectedModel) return;
    const userMsg: ChatMessage = { role: "user", content: chatInput };
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput("");
    setChatLoading(true);
    try {
      const res = await fetch(api("/api/admin/models/chat"), {
        method: "POST",
        headers: { ...adminHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ modelId: selectedModel, system: systemPrompt, message: chatInput }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Request failed");
      const aiMsg: ChatMessage = {
        role: "assistant",
        content: data.response,
        modelId: data.modelId,
        latencyMs: data.latencyMs,
        tokens: (data.inputTokens != null) ? { in: data.inputTokens, out: data.outputTokens } : null,
      };
      setChatMessages(prev => [...prev, aiMsg]);
    } catch (e) {
      setChatMessages(prev => [...prev, { role: "assistant", content: `❌ Error: ${(e as Error).message}`, modelId: selectedModel }]);
    } finally {
      setChatLoading(false);
    }
  };

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try { const res = await fetch(api("/api/admin/users"), { headers: adminHeaders }); setUsers(await res.json()); }
    catch (e) { console.error(e); } finally { setUsersLoading(false); }
  }, [adminKey]);

  const openUserDetail = async (userId: string) => {
    setUserDetailModal({ show: true, data: null, loading: true });
    try {
      const res = await fetch(api(`/api/admin/users/${userId}`), { headers: adminHeaders });
      const data = await res.json();
      setUserDetailModal({ show: true, data, loading: false });
    } catch (e) {
      console.error(e);
      setUserDetailModal({ show: false, data: null, loading: false });
    }
  };

  // ── Log system: SSE streaming + REST fallback ──────────────────
  const sseRef = useRef<EventSource | null>(null);
  const autoScrollRef = useRef(true);

  const connectSSE = useCallback(() => {
    if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }
    const url = api(`/api/admin/logs/stream?key=${adminKey}`);
    const es = new EventSource(url);
    sseRef.current = es;
    setLogsLive(true);

    es.onmessage = (event) => {
      try {
        const entry = JSON.parse(event.data) as LogEvent;
        setLogs(prev => {
          const next = [...prev, entry];
          return next.length > 300 ? next.slice(-300) : next;
        });
      } catch { /* ignore parse errors */ }
    };

    es.onerror = () => {
      // Auto-reconnect after 3s
      es.close();
      sseRef.current = null;
      setLogsLive(false);
      setTimeout(() => {
        if (tab === "logs") connectSSE();
      }, 3000);
    };
  }, [adminKey, tab]);

  const disconnectSSE = useCallback(() => {
    if (sseRef.current) { sseRef.current.close(); sseRef.current = null; }
    setLogsLive(false);
  }, []);

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await fetch(api("/api/admin/logs"), { headers: adminHeaders });
      const data = await res.json();
      setLogs(data.events || []);
    } catch (e) { console.error(e); } finally { setLogsLoading(false); }
  }, [adminKey]);

  const clearLogs = useCallback(async () => {
    try {
      await fetch(api("/api/admin/logs"), { method: "DELETE", headers: adminHeaders });
      setLogs([]);
    } catch (e) { console.error(e); }
  }, [adminKey]);

  // Auto-scroll when new logs arrive
  useEffect(() => {
    if (autoScrollRef.current && logsRef.current) {
      logsRef.current.scrollTop = logsRef.current.scrollHeight;
    }
  }, [logs]);

  // Handle scroll — disable auto-scroll if user scrolled up
  const handleLogScroll = useCallback(() => {
    if (!logsRef.current) return;
    const el = logsRef.current;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    autoScrollRef.current = atBottom;
  }, []);

  // Connect SSE when entering logs tab, disconnect when leaving
  useEffect(() => {
    if (tab === "logs") {
      connectSSE();
    } else {
      disconnectSSE();
    }
    return () => disconnectSSE();
  }, [tab]);

  useEffect(() => {
    if (tab === "users" && users.length === 0) fetchUsers();
    if (tab === "ai" && models.length === 0) fetchModels();
  }, [tab]);

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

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

  // Filtered logs — use structured level field
  const filteredLogs = logs.filter(e => {
    const msg = e.message || "";
    const matchSearch = !logSearch || msg.toLowerCase().includes(logSearch.toLowerCase());
    const level = e.level || "info";
    const matchLevel = logLevel === "all" 
      || (logLevel === "error" && level === "error") 
      || (logLevel === "warn" && (level === "warn" || level === "error"))
      || (logLevel === "info" && level !== "debug");
    return matchSearch && matchLevel;
  });

  if (isLoading) return (
    <div className="h-screen flex items-center justify-center bg-[var(--background)]">
      <Loader2 className="w-8 h-8 animate-spin text-[var(--fun-blue)]" />
    </div>
  );
  if (!stats) return null;

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview",  icon: <BarChart3 className="w-4 h-4" /> },
    { id: "users",    label: "Users",     icon: <Users className="w-4 h-4" /> },
    { id: "logs",     label: "Live Logs", icon: <Terminal className="w-4 h-4" /> },
    { id: "ai",       label: "AI Models", icon: <Bot className="w-4 h-4" /> },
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

        {/* Stat cards — hidden on AI tab to maximise space */}
        {tab !== "ai" && (
          <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <StatCard title="Total Users"  value={stats.totalUsers}    icon={<Users className="w-5 h-5"/>}      color="fun-card-blue" />
            <StatCard title="Total Scans"  value={stats.totalScans}    icon={<Search className="w-5 h-5"/>}     color="fun-card-purple" />
            <StatCard title="Avg Risk"     value={`${stats.avgRisk}%`} icon={<ShieldAlert className="w-5 h-5"/>} color="fun-card-coral" />
            <StatCard title="Engagement"   value="Active 🔥"           icon={<TrendingUp className="w-5 h-5"/>} color="fun-card-yellow" />
          </div>
        )}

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
                    <div key={u.id}
                      onClick={() => openUserDetail(u.id)}
                      className="group flex items-center gap-4 px-5 py-3.5 hover:bg-slate-50/70 transition-colors cursor-pointer">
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
                  <button onClick={() => clearLogs()}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-red-400 transition-colors">
                    <X className="w-3.5 h-3.5" /> Clear
                  </button>
                  <button onClick={() => fetchLogs()} disabled={logsLoading}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition-colors">
                    <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? "animate-spin" : ""}`} /> Refresh
                  </button>
                  <span className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg ${
                    logsLive ? "bg-green-500/20 text-green-400 border border-green-500/30" : "bg-red-500/20 text-red-400 border border-red-500/30"
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${logsLive ? "bg-green-400 animate-pulse" : "bg-red-400"}`} />
                    {logsLive ? "SSE Connected" : "Disconnected"}
                  </span>
                </div>

                {/* Scrollable log output */}
                <div ref={logsRef} onScroll={handleLogScroll}
                  className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-0.5"
                  style={{ scrollbarWidth: "thin", scrollbarColor: "#333 transparent" }}>
                  {logsLoading && logs.length === 0 ? (
                    <div className="flex items-center justify-center h-full gap-2 text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin" /> Loading logs…
                    </div>
                  ) : filteredLogs.length === 0 ? (
                    <div className="text-slate-600 text-center pt-20">No logs match filters.</div>
                  ) : filteredLogs.map((e, i) => {
                    const msg = e.message || "";
                    const level = e.level || "info";
                    const color = level === "error" ? "text-red-400" 
                      : level === "warn" ? "text-yellow-400" 
                      : /✓|✅|complete|connected|done/i.test(msg) ? "text-green-400" 
                      : "text-slate-400";
                    const sourceBadge = e.source?.startsWith("worker") 
                      ? "text-purple-400" : "text-cyan-400";
                    return (
                      <div key={i} className="flex gap-2 hover:bg-white/5 rounded px-2 py-0.5 -mx-2">
                        <span className="text-slate-600 shrink-0 tabular-nums">
                          {new Date(e.timestamp || 0).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                        </span>
                        <span className={`${sourceBadge} shrink-0 w-16 text-right truncate opacity-60`}>
                          {e.source || "sys"}
                        </span>
                        <span className={`${color} break-all`}>{msg}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Footer */}
                <div className="shrink-0 px-4 py-2 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[11px] text-slate-600 font-mono">{filteredLogs.length} / {logs.length} events (max 300)</span>
                  {logsLive && <span className="flex items-center gap-1.5 text-[11px] text-green-400 font-bold"><span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />Real-time SSE stream</span>}
                </div>
              </motion.div>
            )}

            {tab === "ai" && (
              <motion.div key="ai" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="h-full flex gap-4 min-h-0">

                {/* ── Left: Model list ── */}
                <div className="w-100 shrink-0 fun-card bg-white flex flex-col overflow-hidden" style={{ minHeight: 0 }}>
                  <div className="shrink-0 px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-black text-[var(--foreground)] uppercase tracking-wider flex items-center gap-2">
                      <Bot className="w-3.5 h-3.5 text-[var(--fun-blue)]" /> Models
                      <select 
                        value={filterType} 
                        onChange={(e) => setFilterType(e.target.value)}
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 outline-none cursor-pointer transition-colors border-none"
                      >
                        <option value="all">All</option>
                        <option value="reasoning">Reasoning</option>
                        <option value="deep reasoning">Deep Reasoning</option>
                        <option value="embedding">Embedding</option>
                        <option value="reranking">Reranking</option>
                        <option value="utility">Utility</option>
                        <option value="extraction">Extraction</option>
                        <option value="classification">Classification</option>
                      </select>
                    </span>
                    <div className="flex items-center gap-1">
                      <button onClick={fetchModels} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
                        <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      </button>
                      <button 
                        onClick={() => setConfirmModal({
                          show: true,
                          title: "Remove All Models?",
                          message: "This will clear the entire model registry. You will need to re-add models or restart the server to seed from .env.",
                          type: "danger",
                          onConfirm: removeAllModels
                        })}
                        className="p-1.5 hover:bg-red-50 rounded-lg transition-colors group"
                        title="Remove All"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-slate-400 group-hover:text-red-500" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar" style={{ minHeight: 0 }}>
                    {(() => {
                      const filteredModels = filterType === "all" 
                        ? [...models].sort((a, b) => (a.label || a.modelId).localeCompare(b.label || b.modelId))
                        : (() => {
                            // Sort by ranking position (index in rankings[filterType])
                            const rank = rankings[filterType] ?? [];
                            const inRank = models
                              .filter(m => m.types.includes(filterType))
                              .sort((a, b) => {
                                const iA = rank.indexOf(a.modelId);
                                const iB = rank.indexOf(b.modelId);
                                // Ranked models first, unranked go to end
                                const posA = iA === -1 ? 9999 : iA;
                                const posB = iB === -1 ? 9999 : iB;
                                return posA - posB || (a.label || a.modelId).localeCompare(b.label || b.modelId);
                              });
                            return inRank;
                          })();
                      return filteredModels.length === 0 ? (
                        <div className="text-slate-400 text-xs text-center pt-10 font-medium">No models found</div>
                      ) : (
                        <AnimatePresence initial={false}>
                          {filteredModels.map((doc, index) => {
                            const st = modelStatuses[doc.modelId];
                          const isSelected = selectedModel === doc.modelId;
                          const shortName = doc.label || doc.modelId;
                          return (
                            <motion.div 
                              key={doc.modelId}
                              layout
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              draggable={filterType !== "all"}
                              onDragStart={((e: React.DragEvent<HTMLDivElement>) => {
                                e.dataTransfer.setData("modelId", doc.modelId);
                                e.currentTarget.classList.add("dragging");
                              }) as any}
                              onDragEnd={((e: React.DragEvent<HTMLDivElement>) => {
                                e.currentTarget.classList.remove("dragging");
                              }) as any}
                              onDragOver={(e: React.DragEvent<HTMLDivElement>) => {
                                e.preventDefault();
                                e.currentTarget.classList.add("drag-over");
                              }}
                              onDragLeave={(e: React.DragEvent<HTMLDivElement>) => {
                                e.currentTarget.classList.remove("drag-over");
                              }}
                              onDrop={(e: React.DragEvent<HTMLDivElement>) => {
                                e.preventDefault();
                                e.currentTarget.classList.remove("drag-over");
                                if (filterType === "all") return;
                                const draggedId = e.dataTransfer.getData("modelId");
                                if (draggedId !== doc.modelId) {
                                  handleReorder(draggedId, doc.modelId);
                                }
                              }}
                              onClick={() => doc.enabled && setSelectedModel(doc.modelId)}
                              className={`px-2 py-2 rounded-xl transition-all border-2 group/item relative ${
                                !doc.enabled ? "opacity-40 border-transparent" :
                                isSelected
                                  ? "border-[var(--fun-blue)] bg-blue-50 cursor-pointer"
                                  : "border-transparent hover:border-slate-200 hover:bg-slate-50 cursor-pointer"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-500">
                                    <GripVertical className="w-3 h-3" />
                                  </div>
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${
                                    st?.status === "ok"      ? "bg-green-500" :
                                    st?.status === "error"   ? "bg-red-500" :
                                    st?.status === "testing" ? "bg-amber-400 animate-pulse" :
                                    "bg-slate-300"
                                  }`} />
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-[11px] font-black text-[var(--foreground)] break-all leading-tight flex items-center gap-1.5">
                                      {shortName}
                                      {filterType !== "all" && (
                                        <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-md leading-none">#{index}</span>
                                      )}
                                    </span>
                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                      {doc.types?.join(", ") || "reasoning"}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex flex-col items-end gap-1 shrink-0">
                                  <div className="flex items-center gap-1">
                                  <button
                                    onClick={e => {
                                      e.stopPropagation();
                                      setEditData({ label: doc.label || "", types: doc.types || ["reasoning"] });
                                      setEditModal({ show: true, doc });
                                    }}
                                    className="text-[9px] font-bold px-1 py-0.5 rounded-md text-slate-400 hover:bg-slate-100 transition-all"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={e => { e.stopPropagation(); toggleModelEnabled(doc.modelId, !doc.enabled); }}
                                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md transition-all ${
                                      doc.enabled ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-400"
                                    }`}
                                  >
                                    {doc.enabled ? "ON" : "OFF"}
                                  </button>
                                  <button
                                    onClick={e => { e.stopPropagation(); pingModel(doc.modelId); }}
                                    disabled={st?.status === "testing" || !doc.enabled}
                                    className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 hover:bg-[var(--fun-blue)] hover:text-white text-slate-500 transition-all disabled:opacity-40"
                                  >
                                    {st?.status === "testing" ? "..." : "Ping"}
                                  </button>
                                  <button
                                    onClick={e => { 
                                      e.stopPropagation(); 
                                      setConfirmModal({
                                        show: true,
                                        title: "Remove Model?",
                                        message: `Are you sure you want to remove ${doc.modelId}? This model will no longer be used by the AI pipeline.`,
                                        type: "warning",
                                        onConfirm: () => deleteModel(doc.modelId)
                                      });
                                    }}
                                    className="text-[9px] text-slate-300 hover:text-red-500 px-1 py-0.5 rounded-md transition-all"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                  </div>
                                </div>
                              </div>
                              {st?.status === "ok" && (
                                <div className="flex items-center gap-1 mt-0.5 ml-8 text-[9px] font-bold text-green-600">
                                  <CheckCircle2 className="w-2.5 h-2.5" /> {st.latencyMs}ms
                                </div>
                              )}
                            </motion.div>
                          );
                        })}
                        </AnimatePresence>
                      );
                    })()}
                  </div>

                  <div className="shrink-0 border-t border-slate-100 bg-slate-50/30">
                    <div className="p-2">
                      <button
                        onClick={() => models.filter(m => m.enabled).forEach(m => pingModel(m.modelId))}
                        className="w-full text-xs font-black py-2 rounded-xl bg-[var(--fun-blue)] hover:bg-blue-600 text-white transition-colors flex items-center justify-center gap-2 shadow-sm"
                      >
                        <Zap className="w-3.5 h-3.5" /> Ping All Enabled
                      </button>
                    </div>
                    <div className="px-2 pb-2 space-y-1.5">
                      <div className="flex gap-1.5">
                        <select
                          value={newModelType[0] || "reasoning"}
                          onChange={(e) => setNewModelType([e.target.value])}
                          className="w-1/3 text-[10px] font-bold px-2 py-2.5 rounded-xl border-2 border-slate-200 focus:border-[var(--fun-blue)] outline-none bg-white text-slate-600 transition-colors uppercase"
                        >
                          <option value="reasoning">Reasoning</option>
                          <option value="deep reasoning">Deep Reasoning</option>
                          <option value="embedding">Embedding</option>
                          <option value="reranking">Reranking</option>
                          <option value="utility">Utility</option>
                          <option value="extraction">Extraction</option>
                          <option value="classification">Classification</option>
                        </select>
                        <input
                          value={newModelId}
                          onChange={e => { setNewModelId(e.target.value); setAddError(""); }}
                          onKeyDown={e => e.key === "Enter" && addNewModel()}
                          placeholder="Provider.ModelId..."
                          className="flex-1 text-[11px] font-mono px-3 py-2.5 rounded-xl border-2 border-slate-200 focus:border-[var(--fun-blue)] outline-none bg-white placeholder:text-slate-300 transition-colors min-w-0"
                        />
                      </div>
                      {addError && <p className="text-[9px] text-red-500 font-bold px-1">{addError}</p>}
                      <button
                        onClick={addNewModel}
                        disabled={!newModelId.trim() || addingModel}
                        className="w-full text-xs font-black py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-600 transition-all flex items-center justify-center gap-2"
                      >
                        {addingModel ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Add New Model
                      </button>
                    </div>
                  </div>
                </div>


                {/* ── Right: Chat ── */}
                <div className="flex-1 min-w-0 flex flex-col min-h-0 gap-3">

                  {/* System prompt */}
                  <div className="shrink-0 fun-card bg-white p-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1.5">System Prompt</label>
                    <textarea
                      value={systemPrompt}
                      onChange={e => setSystemPrompt(e.target.value)}
                      rows={2}
                      className="w-full text-xs text-[var(--foreground)] font-mono rounded-xl px-3 py-2 border-2 border-slate-200 focus:border-[var(--fun-blue)] outline-none resize-none bg-slate-50 transition-colors"
                    />
                  </div>

                  {/* Chat window */}
                  <div className="flex-1 min-h-0 fun-card bg-white flex flex-col overflow-hidden">

                    {/* Header */}
                    <div className="shrink-0 px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[var(--fun-blue)] to-blue-600 flex items-center justify-center shadow-sm">
                          <Bot className="w-4.5 h-4.5 text-white" />
                        </div>
                        <div>
                          <p className="text-sm font-black text-[var(--foreground)] leading-tight break-all">
                            {selectedModel || "No model selected"}
                          </p>
                          <p className="text-[10px] text-slate-400 font-medium">
                            {selectedModel
                              ? modelStatuses[selectedModel]?.status === "ok"
                                ? `✓ Reachable · ${modelStatuses[selectedModel]?.latencyMs}ms`
                                : "Tap Ping to test availability"
                              : "Pick a model from the left panel"}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => setChatMessages([])}
                        className="text-xs font-bold text-slate-400 hover:text-slate-700 px-3 py-1.5 rounded-xl hover:bg-slate-100 transition-all"
                      >
                        Clear
                      </button>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                      {chatMessages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center gap-3">
                          <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center">
                            <Bot className="w-7 h-7 text-slate-300" />
                          </div>
                          <p className="text-sm font-bold text-slate-300">Start chatting with any model</p>
                        </div>
                      ) : chatMessages.map((msg, i) => (
                        <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                          {msg.role === "assistant" && (
                            <div className="w-7 h-7 rounded-xl bg-[var(--fun-blue)]/10 border border-[var(--fun-blue)]/20 flex items-center justify-center shrink-0 mt-0.5">
                              <Bot className="w-3.5 h-3.5 text-[var(--fun-blue)]" />
                            </div>
                          )}
                          <div className="max-w-[78%] space-y-1.5">
                            <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                              msg.role === "user"
                                ? "bg-[var(--fun-blue)] text-white rounded-tr-sm"
                                : "bg-slate-100 text-[var(--foreground)] rounded-tl-sm"
                            }`}>
                              {msg.content}
                            </div>
                            {msg.role === "assistant" && (msg.latencyMs || msg.tokens) && (
                              <div className="flex items-center gap-3 px-1">
                                {msg.latencyMs && (
                                  <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                    <Zap className="w-2.5 h-2.5 text-amber-400" />{msg.latencyMs}ms
                                  </span>
                                )}
                                {msg.tokens && (
                                  <span className="text-[10px] font-mono text-slate-400">
                                    {msg.tokens.in}↑ · {msg.tokens.out}↓ tokens
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          {msg.role === "user" && (
                            <div className="w-7 h-7 rounded-xl bg-[var(--fun-blue)] flex items-center justify-center shrink-0 mt-0.5">
                              <span className="text-[10px] font-black text-white">U</span>
                            </div>
                          )}
                        </div>
                      ))}
                      {chatLoading && (
                        <div className="flex gap-3">
                          <div className="w-7 h-7 rounded-xl bg-[var(--fun-blue)]/10 border border-[var(--fun-blue)]/20 flex items-center justify-center shrink-0">
                            <Bot className="w-3.5 h-3.5 text-[var(--fun-blue)]" />
                          </div>
                          <div className="bg-slate-100 rounded-2xl rounded-tl-sm px-4 py-3.5">
                            <div className="flex gap-1.5">
                              <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                              <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "160ms" }} />
                              <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "320ms" }} />
                            </div>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    {/* Input */}
                    <div className="shrink-0 p-4 border-t border-slate-100">
                      <div className="flex gap-2">
                        <input
                          value={chatInput}
                          onChange={e => setChatInput(e.target.value)}
                          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } }}
                          placeholder={selectedModel ? `Message ${selectedModel.split(".").slice(1,3).join(".").substring(0,28)}…` : "Select a model first"}
                          disabled={!selectedModel || chatLoading}
                          className="flex-1 text-sm text-[var(--foreground)] rounded-2xl px-4 py-3 border-2 border-slate-200 focus:border-[var(--fun-blue)] outline-none bg-slate-50 placeholder:text-slate-300 disabled:opacity-50 transition-colors font-medium"
                        />
                        <button
                          onClick={sendChat}
                          disabled={!chatInput.trim() || !selectedModel || chatLoading}
                          className="shrink-0 w-12 h-12 rounded-2xl bg-[var(--fun-blue)] hover:bg-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center shadow-sm active:scale-95"
                        >
                          {chatLoading ? <Loader2 className="w-4 h-4 text-white animate-spin" /> : <Send className="w-4 h-4 text-white" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </div>
      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {confirmModal.show && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border-4 border-slate-100"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 ${
                confirmModal.type === "danger" ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"
              }`}>
                {confirmModal.type === "danger" ? <Trash2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">{confirmModal.title}</h3>
              <p className="text-sm text-slate-500 font-medium leading-relaxed mb-6">
                {confirmModal.message}
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => setConfirmModal(p => ({ ...p, show: false }))}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-black transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => {
                    confirmModal.onConfirm();
                    setConfirmModal(p => ({ ...p, show: false }));
                  }}
                  className={`flex-1 py-3 rounded-xl text-white text-sm font-black shadow-lg transition-all active:scale-95 ${
                    confirmModal.type === "danger" ? "bg-red-500 hover:bg-red-600" : "bg-[var(--fun-blue)] hover:bg-blue-600"
                  }`}
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Model Modal */}
      <AnimatePresence>
        {editModal.show && editModal.doc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-[var(--foreground)]/20 backdrop-blur-sm" />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border-4 border-slate-100 relative z-10"
            >
              <h3 className="text-lg font-black text-slate-900 mb-4 flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-[var(--fun-blue)]" /> Edit Model
              </h3>
              
              <div className="space-y-4 mb-6">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Model ID</label>
                  <div className="text-xs font-mono text-slate-600 break-all bg-slate-50 p-2 rounded-lg border border-slate-100">{editModal.doc.modelId}</div>
                </div>
                
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Custom Label (Optional)</label>
                  <input
                    value={editData.label}
                    onChange={e => setEditData(prev => ({ ...prev, label: e.target.value }))}
                    placeholder="E.g. Claude 3 Opus"
                    className="w-full text-sm font-bold px-3 py-2 rounded-xl border-2 border-slate-200 focus:border-[var(--fun-blue)] outline-none bg-white transition-colors"
                  />
                </div>
                
                {/* Order No removed as we now use per-type drag ranking */}

                
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Model Roles</label>
                  <div className="flex flex-wrap gap-1.5">
                    {["reasoning", "deep reasoning", "embedding", "reranking", "utility", "extraction", "classification"].map(role => (
                      <button
                        key={role}
                        onClick={() => setEditData(prev => ({
                          ...prev,
                          types: prev.types.includes(role) 
                            ? prev.types.filter(t => t !== role) 
                            : [...prev.types, role]
                        }))}
                        className={`text-[10px] font-bold px-2 py-1 rounded-lg transition-all border-2 ${
                          editData.types.includes(role) 
                            ? "bg-blue-50 border-[var(--fun-blue)] text-[var(--fun-blue)]" 
                            : "bg-white border-slate-200 text-slate-400 hover:border-slate-300"
                        }`}
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => setEditModal({ show: false })}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-black transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={saveModelEdit}
                  disabled={editData.types.length === 0}
                  className="flex-1 py-3 rounded-xl bg-[var(--fun-blue)] hover:bg-blue-600 text-white text-sm font-black shadow-lg transition-all active:scale-95 disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* User Detail Modal */}
      <AnimatePresence>
        {userDetailModal.show && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => setUserDetailModal({ show: false, data: null, loading: false })}>
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[90vh] bg-white rounded-3xl shadow-2xl border-2 border-slate-100 flex flex-col overflow-hidden"
            >
              {userDetailModal.loading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-8 h-8 animate-spin text-[var(--fun-blue)]" />
                </div>
              ) : userDetailModal.data ? (
                <>
                  {/* Modal Header */}
                  <div className="shrink-0 flex items-center gap-4 px-6 py-5 border-b border-slate-100 bg-gradient-to-r from-blue-50 to-slate-50">
                    <div className="w-14 h-14 rounded-2xl overflow-hidden bg-slate-100 flex items-center justify-center shrink-0 border-2 border-white shadow">
                      {userDetailModal.data.user.profilePic
                        ? <img src={userDetailModal.data.user.profilePic} alt="" className="w-full h-full object-cover" />
                        : <span className="text-2xl font-black text-slate-400">{userDetailModal.data.user.name[0]?.toUpperCase()}</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-black text-[var(--foreground)] truncate" style={{ fontFamily: "var(--font-outfit)" }}>
                          {userDetailModal.data.user.name}
                        </h2>
                        {userDetailModal.data.user.isAdmin && <Crown className="w-4 h-4 text-amber-500 shrink-0" />}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                        <span className="flex items-center gap-1 text-xs text-slate-500 font-medium"><Mail className="w-3 h-3" />{userDetailModal.data.user.email}</span>
                        <span className="flex items-center gap-1 text-xs text-slate-500 font-medium"><Phone className="w-3 h-3" />{userDetailModal.data.user.mobile}</span>
                        <span className="flex items-center gap-1 text-xs text-slate-500 font-medium"><Calendar className="w-3 h-3" />Joined {new Date(userDetailModal.data.user.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span>
                      </div>
                    </div>
                    <button onClick={() => setUserDetailModal({ show: false, data: null, loading: false })}
                      className="shrink-0 p-2 hover:bg-white rounded-xl transition-colors">
                      <X className="w-5 h-5 text-slate-400" />
                    </button>
                  </div>

                  {/* Modal Body */}
                  <div className="flex-1 overflow-y-auto p-6 space-y-5">

                    {/* Client Intel */}
                    {userDetailModal.data.user.clientIntel ? (() => {
                      const ci = userDetailModal.data.user.clientIntel;
                      return (
                        <div className="space-y-4">
                          <h3 className="text-xs font-black uppercase tracking-widest text-[var(--fun-blue)] flex items-center gap-2">
                            <Activity className="w-3.5 h-3.5" /> Browser Intelligence
                          </h3>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Session */}
                            <IntelCard title="🕐 Session" rows={[
                              ["Timezone", ci.session?.timezone],
                              ["Languages", ci.session?.languages?.join(", ")],
                              ["Referrer", ci.session?.referrer || "Direct"],
                              ["First Seen", ci.session?.firstSeen ? new Date(ci.session.firstSeen).toLocaleString("en-IN") : undefined],
                            ]} />

                            {/* Browser */}
                            <IntelCard title="🌐 Browser" rows={[
                              ["User Agent", ci.session?.userAgent],
                              ["Language", ci.browser?.language],
                              ["Vendor", ci.browser?.vendor],
                              ["Webdriver", ci.browser?.webdriver ? "Yes ⚠️" : "No"],
                            ]} />

                            {/* Network */}
                            <IntelCard title="📡 Network" rows={[
                              ["Online", ci.network?.online ? "Yes" : "No"],
                              ["Connection", ci.network?.connectionType],
                              ["Downlink", ci.network?.downlink ? `${ci.network.downlink} Mbps` : undefined],
                              ["RTT", ci.network?.rtt ? `${ci.network.rtt}ms` : undefined],
                              ["Save Data", ci.network?.saveData ? "Yes" : "No"],
                            ]} />

                            {/* Device */}
                            <IntelCard title="💻 Device" rows={[
                              ["Platform", ci.environment?.platform],
                              ["CPU Cores", ci.environment?.hardwareConcurrency],
                              ["Device Memory", ci.environment?.deviceMemory ? `${ci.environment.deviceMemory} GB` : undefined],
                              ["Touch Points", ci.environment?.maxTouchPoints],
                              ["Cookies", ci.environment?.cookieEnabled ? "Enabled" : "Disabled"],
                              ["Do Not Track", ci.environment?.doNotTrack ?? "Not set"],
                            ]} />

                            {/* Screen */}
                            <IntelCard title="🖥️ Screen" rows={[
                              ["Resolution", ci.screen ? `${ci.screen.width}×${ci.screen.height}` : undefined],
                              ["Available", ci.screen ? `${ci.screen.availWidth}×${ci.screen.availHeight}` : undefined],
                              ["Color Depth", ci.screen?.colorDepth ? `${ci.screen.colorDepth}-bit` : undefined],
                              ["Pixel Ratio", ci.screen?.pixelRatio],
                              ["Orientation", ci.screen?.orientation],
                            ]} />

                            {/* Graphics */}
                            <IntelCard title="🎮 Graphics" rows={[
                              ["WebGL", ci.graphics?.webgl ? "Supported" : "Not supported"],
                              ["GPU Vendor", ci.graphics?.gpuVendor],
                              ["GPU Renderer", ci.graphics?.gpuRenderer],
                              ["WebGL Version", ci.graphics?.webglVersion],
                            ]} />
                          </div>

                          {/* Capabilities */}
                          <div className="bg-slate-50 rounded-2xl p-4">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">⚡ Capabilities</p>
                            <div className="flex flex-wrap gap-2">
                              {Object.entries(ci.capabilities || {}).map(([key, val]) => (
                                <span key={key} className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                                  val ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-400"
                                }`}>
                                  {val ? "✓" : "✗"} {key}
                                </span>
                              ))}
                              {(ci.storage ? Object.entries(ci.storage) : []).map(([key, val]) => (
                                <span key={`s-${key}`} className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                                  val ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-400"
                                }`}>
                                  {val ? "✓" : "✗"} {key}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })() : (
                      <div className="text-center py-6 text-slate-400 text-sm font-medium bg-slate-50 rounded-2xl">
                        <Activity className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        No browser intelligence collected yet
                      </div>
                    )}

                    {/* Scan History */}
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-widest text-[var(--fun-blue)] flex items-center gap-2 mb-3">
                        <BarChart3 className="w-3.5 h-3.5" /> Scan History ({userDetailModal.data.results.length})
                      </h3>
                      {userDetailModal.data.results.length === 0 ? (
                        <div className="text-center py-4 text-slate-400 text-sm bg-slate-50 rounded-2xl">No scans yet</div>
                      ) : (
                        <div className="space-y-2">
                          {userDetailModal.data.results.map((r, i) => (
                            <div key={i} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100 group/scan hover:border-[var(--fun-blue)] transition-all">
                              <div className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center font-black text-white text-sm ${riskBg(r.riskLevel)}`}>
                                {r.risk}%
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-xs text-slate-400 truncate">{r.skills?.slice(0, 5).join(", ")}{r.skills?.length > 5 ? ` +${r.skills.length - 5}` : ""}</div>
                                <div className="text-[10px] text-slate-300 mt-0.5">{new Date(r.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</div>
                              </div>
                              {r.shareId && (
                                <a href={`/results/${r.shareId}`} target="_blank" rel="noreferrer"
                                  className="shrink-0 p-1.5 hover:bg-blue-100 rounded-lg opacity-0 group-hover/scan:opacity-100 transition-all">
                                  <ExternalLink className="w-3.5 h-3.5 text-[var(--fun-blue)]" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              ) : null}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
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

function IntelCard({ title, rows }: { title: string; rows: [string, any][] }) {
  const validRows = rows.filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (validRows.length === 0) return null;
  return (
    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">{title}</p>
      <dl className="space-y-1.5">
        {validRows.map(([label, val]) => (
          <div key={label} className="flex gap-2">
            <dt className="text-[10px] font-bold text-slate-400 w-24 shrink-0 pt-0.5">{label}</dt>
            <dd className="text-[11px] font-bold text-slate-700 break-all leading-snug">{String(val)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
