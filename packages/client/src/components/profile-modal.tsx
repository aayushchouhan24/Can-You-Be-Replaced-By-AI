"use client";

import { useState, useRef } from "react";
import { api } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { 
  X, 
  User as UserIcon, 
  Camera, 
  Loader2, 
  Lock,
  Eye,
  EyeOff,
  ShieldCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAnalyzerStore } from "@/store/useAnalyzerStore";
import { toast } from "sonner";

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const { user, setUser } = useAnalyzerStore();
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!user) return null;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error("File size too large (max 2MB)");
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    // Do NOT send userId in body — server reads X-User-Id header

    try {
      const res = await fetch(api("/api/user/upload-pic"), {
        method: "POST",
        headers: { "X-User-Id": user.id },
        body: formData,
      });

      if (!res.ok) throw new Error("Upload failed");

      const data = await res.json();
      setUser({ ...user, profilePic: data.url });
      toast.success("Profile picture updated! 📸");
    } catch (err) {
      console.error(err);
      toast.error("Failed to upload profile picture");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) return;

    // Validate password if entered
    if (newPassword) {
      if (newPassword.length < 8) {
        toast.error("Password must be at least 8 characters");
        return;
      }
      if (newPassword !== confirmPassword) {
        toast.error("Passwords don't match");
        return;
      }
    }

    setIsSaving(true);

    try {
      const body: Record<string, string> = { name };
      if (newPassword) body.password = newPassword;

      const res = await fetch(api("/api/user/update"), {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-User-Id": user.id },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Update failed");
      }

      const data = await res.json();
      setUser({ ...user, name, hasPassword: data.user.hasPassword });
      
      if (newPassword) {
        toast.success("Profile & password updated! 🔐");
      } else {
        toast.success("Profile updated! ✨");
      }
      
      setNewPassword("");
      setConfirmPassword("");
      onClose();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border-2 border-[var(--border)] max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="p-6 pb-0 flex justify-between items-start">
              <div>
                <h3 className="text-xl font-black text-[var(--foreground)]" style={{ fontFamily: 'var(--font-outfit)' }}>
                  Edit Profile 👤
                </h3>
                <p className="text-xs text-[var(--muted-foreground)] font-medium">Update your identity on the platform</p>
              </div>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-slate-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-6 pt-4 space-y-6">
              {/* Profile Pic */}
              <div className="flex flex-col items-center">
                <div className="relative group">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden border-4 border-slate-50 bg-slate-100 relative shadow-inner">
                    {user.profilePic ? (
                      <img 
                        src={user.profilePic} 
                        alt={user.name} 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-200">
                        <UserIcon className="w-8 h-8 text-slate-400" />
                      </div>
                    )}
                    {isUploading && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 text-white animate-spin" />
                      </div>
                    )}
                  </div>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-1.5 -right-1.5 p-1.5 bg-[var(--fun-blue)] text-white rounded-lg shadow-lg hover:scale-110 transition-transform"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleImageUpload} 
                    accept="image/*" 
                    className="hidden" 
                  />
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-3">Tap camera to change photo</p>
              </div>

              {/* Name Input */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 ml-1 block">Full Name</label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Name"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border-2 border-[var(--border)] focus:border-[var(--fun-blue)] transition-all outline-none text-sm font-bold text-[var(--foreground)]"
                  />
                </div>
              </div>

              {/* Password Section */}
              <div className="space-y-3 pt-2 border-t-2 border-slate-100">
                <div className="flex items-center gap-2 pt-2">
                  <Lock className="w-4 h-4 text-slate-500" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-600">
                    {user.hasPassword ? "Change Password" : "Set Password"}
                  </span>
                  {user.hasPassword && (
                    <span className="text-[10px] font-bold text-green-600 flex items-center gap-1 ml-auto">
                      <ShieldCheck className="w-3.5 h-3.5" /> Active
                    </span>
                  )}
                </div>
                
                {!user.hasPassword && (
                  <p className="text-[10px] text-slate-400 font-medium ml-1">
                    Set a password to secure your account. Required for admin access.
                  </p>
                )}

                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={user.hasPassword ? "New password (leave blank to keep)" : "Create a password"}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border-2 border-[var(--border)] focus:border-[var(--fun-blue)] transition-all outline-none text-sm font-bold text-[var(--foreground)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {newPassword && (
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl border-2 transition-all outline-none text-sm font-bold text-[var(--foreground)] ${
                        confirmPassword && confirmPassword !== newPassword 
                          ? "border-[var(--fun-coral)] focus:border-[var(--fun-coral)]" 
                          : "border-[var(--border)] focus:border-[var(--fun-blue)]"
                      }`}
                    />
                  </div>
                )}
                {confirmPassword && confirmPassword !== newPassword && (
                  <p className="text-[10px] text-[var(--fun-coral)] font-bold ml-1">Passwords don&apos;t match</p>
                )}
              </div>

              <div className="flex gap-3 pt-1">
                <Button 
                  variant="outline" 
                  onClick={onClose} 
                  className="flex-1 font-bold py-5"
                >
                  Cancel
                </Button>
                <Button 
                  onClick={handleSave} 
                  disabled={isSaving || !name.trim() || (!!newPassword && newPassword !== confirmPassword)}
                  className="flex-1 font-bold py-5"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
