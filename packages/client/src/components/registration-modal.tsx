"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { X, Sparkles, Loader2, Mail, Phone, User as UserIcon, Lock, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { toast } from "sonner";
import { collectClientIntel } from "@/lib/deep-client-intel";
import { encryptPayload } from "../lib/crypto";

interface RegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function RegistrationModal({ isOpen, onClose, onSuccess }: RegistrationModalProps) {
  const [formData, setFormData] = useState({ name: "", mobile: "", email: "" });
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [pendingUser, setPendingUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const setUser = useAnalyzerStore((state) => state.setUser);

  const resetState = () => {
    setFormData({ name: "", mobile: "", email: "" });
    setPassword("");
    setNeedsPassword(false);
    setPendingUser(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.mobile || !formData.email) {
      toast.error("Please fill all fields");
      return;
    }

    setIsLoading(true);
    try {
      // Collect silently in background — don't block UX
      const clientIntel = await collectClientIntel().catch(() => undefined);

      const response = await fetch(api("/api/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: encryptPayload({ ...formData, clientIntel }) }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Registration failed");

      // If account has a password, switch to password step
      if (data.needsPassword) {
        setNeedsPassword(true);
        setPendingUser(data.user);
        return;
      }

      const loadResult = useAnalyzerStore.getState().loadResult;
      
      setUser(data.user);
      
      if (data.latestResult) {
        loadResult(data.latestResult);
        toast.success(`Welcome back, ${data.user.name}! ✨`);
      } else {
        toast.success(`Welcome, ${data.user.name}! ✨`);
      }
      
      resetState();
      onClose();
      onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      toast.error("Please enter your password");
      return;
    }

    setIsLoading(true);
    try {
      // Only collect intel if we didn't just collect it during the registration step
      const clientIntel = pendingUser ? undefined : await collectClientIntel().catch(() => undefined);

      const response = await fetch(api("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: encryptPayload({ email: pendingUser?.email || formData.email, password, clientIntel }) }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Login failed");

      const loadResult = useAnalyzerStore.getState().loadResult;
      
      setUser(data.user);
      
      if (data.latestResult) {
        loadResult(data.latestResult);
        toast.success(`Welcome back, ${data.user.name}! 🔐`);
      } else {
        toast.success(`Logged in, ${data.user.name}! 🔐`);
      }
      
      resetState();
      onClose();
      onSuccess();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Login failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => { resetState(); onClose(); }}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-md fun-card fun-card-blue overflow-hidden bg-white"
          >
            <div className="p-6">
              <button 
                onClick={() => { resetState(); onClose(); }}
                className="absolute top-4 right-4 p-1 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>

              <AnimatePresence mode="wait">
                {!needsPassword ? (
                  /* ── Step 1: Registration / Email check ── */
                  <motion.div
                    key="register"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                  >
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-10 h-10 rounded-xl bg-[var(--fun-yellow)] flex items-center justify-center animate-bounce-in">
                        <Sparkles className="w-6 h-6 text-[var(--foreground)]" />
                      </div>
                      <div>
                        <h3 className="text-xl font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                          Who are you? 🤔
                        </h3>
                        <p className="text-xs text-[var(--muted-foreground)] font-medium">Briefly tell us about yourself to start scanning</p>
                      </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 ml-1 mb-1 block">Full Name</label>
                        <div className="relative">
                          <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                          <input
                            type="text"
                            name="name"
                            placeholder="Aayush Chouhan"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[var(--border)] focus:border-[var(--fun-blue)] transition-all outline-none text-sm font-bold text-[var(--foreground)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 ml-1 mb-1 block">Mobile Number</label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                          <input
                            type="tel"
                            name="mobile"
                            placeholder="+91 9876543210"
                            required
                            value={formData.mobile}
                            onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[var(--border)] focus:border-[var(--fun-blue)] transition-all outline-none text-sm font-bold text-[var(--foreground)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 ml-1 mb-1 block">Email Address</label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                          <input
                            type="email"
                            name="email"
                            placeholder="aayush@example.com"
                            required
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[var(--border)] focus:border-[var(--fun-blue)] transition-all outline-none text-sm font-bold text-[var(--foreground)]"
                          />
                        </div>
                      </div>

                      <Button 
                        type="submit" 
                        className="w-full py-6 text-base mt-2" 
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          "Continue to Scan 🚀"
                        )}
                      </Button>

                      <p className="text-[10px] text-center text-slate-500 font-bold">
                        By clicking, you agree to our Terms and Privacy Policy.
                      </p>
                    </form>
                  </motion.div>
                ) : (
                  /* ── Step 2: Password entry ── */
                  <motion.div
                    key="password"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                  >
                    <button
                      onClick={() => { setNeedsPassword(false); setPassword(""); }}
                      className="flex items-center gap-1.5 text-xs text-[var(--fun-blue)] hover:text-[#3651D4] font-bold transition-colors cursor-pointer mb-4"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Back
                    </button>

                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-10 h-10 rounded-xl bg-[var(--fun-coral)] flex items-center justify-center">
                        <Lock className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                          Welcome back! 🔐
                        </h3>
                        <p className="text-xs text-[var(--muted-foreground)] font-medium">
                          Enter your password for <span className="font-black text-[var(--foreground)]">{pendingUser?.email}</span>
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handlePasswordLogin} className="space-y-4">
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 ml-1 mb-1 block">Password</label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                          <input
                            type="password"
                            placeholder="••••••••"
                            required
                            autoFocus
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[var(--border)] focus:border-[var(--fun-blue)] transition-all outline-none text-sm font-bold text-[var(--foreground)]"
                          />
                        </div>
                      </div>

                      <Button 
                        type="submit" 
                        className="w-full py-6 text-base mt-2" 
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          "Login 🔓"
                        )}
                      </Button>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
