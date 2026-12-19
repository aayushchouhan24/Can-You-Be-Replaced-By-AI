"use client";

import { useState } from "react";
import { Link } from "react-router-dom";
import { Bot, User, LogOut, Settings, ChevronDown, KeyRound } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { Button } from "@/components/ui/button";
import { ProfileModal } from "./profile-modal";
import { AiKeyModal } from "./ai-key-modal";

export function Header() {
  const { user, setUser, reset } = useAnalyzerStore();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const handleLogout = () => {
    setUser(null);
    reset();
    setShowDropdown(false);
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/70 backdrop-blur-md border-b border-[var(--border)]">
      <div className="mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-[var(--fun-blue)] flex items-center justify-center shadow-[0_3px_0_0_#2D46B0] group-hover:translate-y-[1px] group-hover:shadow-[0_2px_0_0_#2D46B0] transition-all">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <span className="text-base font-extrabold text-[var(--foreground)] hidden sm:block" style={{ fontFamily: 'var(--font-outfit)' }}>
            Can AI Replace You?
          </span>
          <span className="text-lg">🤖</span>
        </Link>

        <div className="flex items-center gap-4">
          <button
            onClick={() => useAnalyzerStore.getState().setAiKeyOpen(true)}
            className="flex items-center gap-1.5 text-xs font-black text-slate-500 hover:text-[var(--fun-blue)] transition-colors uppercase tracking-wider"
          >
            <KeyRound className="w-4 h-4" /> AI key
          </button>
          {user ? (
            <div className="flex items-center gap-4">
              {user.isAdmin && (
                <Link 
                  to="/admin" 
                  className="hidden sm:block text-xs font-black text-slate-500 hover:text-[var(--fun-blue)] transition-colors uppercase tracking-wider"
                >
                  Admin Panel 🔐
                </Link>
              )}
              
              <div className="relative">
                <button 
                  onClick={() => setShowDropdown(!showDropdown)}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-2xl bg-slate-100 border-2 border-slate-200 hover:border-[var(--fun-blue)] transition-all group"
                >
                  <div className="w-8 h-8 rounded-xl overflow-hidden bg-slate-200 relative border-2 border-white shadow-sm">
                    {user.profilePic ? (
                      <img 
                        src={user.profilePic} 
                        alt={user.name} 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <User className="w-4 h-4 text-slate-400" />
                      </div>
                    )}
                  </div>
                  <span className="hidden sm:block text-xs font-black text-slate-600">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${showDropdown ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {showDropdown && (
                    <>
                      <div 
                        className="fixed inset-0 z-[-1]" 
                        onClick={() => setShowDropdown(false)} 
                      />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border-2 border-[var(--border)] overflow-hidden z-50"
                      >
                        <div className="p-4 border-b-2 border-slate-50">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Signed in as</p>
                          <p className="text-xs font-black text-[var(--foreground)] truncate">{user.email}</p>
                        </div>
                        <div className="p-2">
                          <button 
                            onClick={() => {
                              setIsProfileOpen(true);
                              setShowDropdown(false);
                            }}
                            className="w-full flex items-center gap-3 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-[var(--fun-blue)] rounded-xl transition-all"
                          >
                            <Settings className="w-4 h-4" /> Edit Profile
                          </button>
                          {user.isAdmin && (
                            <Link 
                              to="/admin" 
                              onClick={() => setShowDropdown(false)}
                              className="sm:hidden flex items-center gap-3 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-[var(--fun-blue)] rounded-xl transition-all"
                            >
                              <Settings className="w-4 h-4" /> Admin Panel
                            </Link>
                          )}
                          <button 
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-3 py-2 text-xs font-bold text-[var(--fun-coral)] hover:bg-red-50 rounded-xl transition-all"
                          >
                            <LogOut className="w-4 h-4" /> Logout
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </div>
          ) : (
            <Button onClick={() => useAnalyzerStore.getState().setAuthModalOpen(true)}>
              Try it free 🚀
            </Button>
          )}
        </div>
      </div>
    </header>

      <AiKeyModal />
      <ProfileModal 
        isOpen={isProfileOpen} 
        onClose={() => setIsProfileOpen(false)} 
      />
    </>
  );
}
