/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider 
} from "firebase/auth";
import { auth, db } from "../firebase";
import { DbService } from "../lib/db";
import { doc, getDoc } from "firebase/firestore";
import { X, Mail, Lock, User, Phone, Shield, Sparkles } from "lucide-react";

interface AuthModalProps {
  isOpen: boolean;
  initialRole?: "citizen" | "municipal_official";
  onClose: () => void;
  onSuccess: (user: any) => void;
}

export default function AuthModal({ isOpen, initialRole = "citizen", onClose, onSuccess }: AuthModalProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"citizen" | "municipal_official">(initialRole);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRole(initialRole);
      setError(null);
      setIsLoading(false);
    }
  }, [isOpen, initialRole]);

  if (!isOpen) return null;

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        if (!displayName.trim()) throw new Error("Display Name is required.");
        
        // Create user in Firebase Auth
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // Create user profile in Firestore
        const profile = {
          role,
          displayName: displayName.trim(),
          phone: phone.trim() || "+91 99999 99999",
          trustScore: role === "municipal_official" ? 100 : 70,
          subscribedZones: role === "municipal_official" 
            ? ["North Delhi", "Southeast Delhi", "East Delhi"] 
            : ["North Delhi"]
        };

        const finalProfile = await DbService.createUserProfile(user.uid, profile);
        onSuccess(finalProfile);
      } else {
        // Sign In
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // Fetch User Profile from Firestore
        let profile = await DbService.getUserProfile(user.uid);
        if (!profile) {
          // Fallback user profile if not exists
          profile = await DbService.createUserProfile(user.uid, {
            role: "citizen",
            displayName: user.displayName || email.split("@")[0],
            phone: "+91 99999 99999",
            trustScore: 70,
            subscribedZones: ["North Delhi"]
          });
        }
        onSuccess(profile);
      }
      onClose();
    } catch (err: any) {
      console.error("Auth Error:", err);
      setError(err?.message || "Authentication failed. Please verify credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setIsLoading(true);
    setError(null);
    const provider = new GoogleAuthProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Check if profile already exists in Firestore
      let profile = await DbService.getUserProfile(user.uid);
      if (!profile) {
        // Automatically provision Google login as citizen (default)
        profile = await DbService.createUserProfile(user.uid, {
          role: "citizen",
          displayName: user.displayName || "Google Contributor",
          phone: user.phoneNumber || "+91 99999 99999",
          trustScore: 75,
          subscribedZones: ["North Delhi"]
        });
      }
      onSuccess(profile);
      onClose();
    } catch (err: any) {
      console.error("Google Auth Error:", err);
      setError(err?.message || "Google sign-in was cancelled or failed.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/20 backdrop-blur-md">
      {/* Modal Container */}
      <div className="w-full max-w-md bg-white border border-border-warm rounded-[28px] shadow-[0_24px_80px_rgba(15,23,42,0.16)] overflow-hidden relative transition-all duration-300">
        
        {/* Close button */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-text-muted hover:text-text-primary hover:bg-slate-100 transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Content */}
        <div className="p-6 md:p-8 space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-xl font-extrabold text-text-primary tracking-tight flex items-center justify-center gap-2">
              <Shield className="w-5 h-5 text-accent" />
              <span>{isSignUp ? "Create LocalLungs Account" : "Access Environmental Core"}</span>
            </h2>
            <p className="text-xs text-text-muted">
              {isSignUp ? "Join the neighborhood air sentinel network" : "Securely synchronize telemetry nodes"}
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-950/20 border border-red-500/30 rounded-xl text-xs text-red-300 text-center font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {isSignUp && (
              <>
                {/* Display Name */}
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold tracking-wider text-text-muted font-mono">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                    <input 
                      type="text"
                      required
                      placeholder="e.g. Aarav Sharma"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-border-warm/75 rounded-2xl text-sm focus:outline-none focus:border-accent text-text-primary transition-all placeholder:text-text-muted/60"
                    />
                  </div>
                </div>

                {/* Phone Number */}
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold tracking-wider text-text-muted font-mono">Phone Number</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                    <input 
                      type="tel"
                      placeholder="e.g. +91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-border-warm/75 rounded-2xl text-sm focus:outline-none focus:border-accent text-text-primary transition-all placeholder:text-text-muted/60"
                    />
                  </div>
                </div>

                {/* Role Switcher */}
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold tracking-wider text-text-muted font-mono">Network Persona</label>
                  <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-full border border-border-warm">
                    <button
                      type="button"
                      onClick={() => setRole("citizen")}
                      className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                        role === "citizen"
                          ? "bg-white text-accent border border-accent/20 shadow-sm"
                          : "text-text-muted hover:text-text-primary"
                      }`}
                    >
                      Citizen Contributor
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("municipal_official")}
                      className={`py-2 rounded-lg text-xs font-semibold transition-all ${
                        role === "municipal_official"
                          ? "bg-white text-rose-500 border border-rose-200 shadow-sm"
                          : "text-text-muted hover:text-text-primary"
                      }`}
                    >
                      Municipal Dispatcher
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Email Address */}
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold tracking-wider text-text-muted font-mono">Email Credentials</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                <input 
                  type="email"
                  required
                  placeholder="name@agency.gov / citizen@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-border-warm/75 rounded-2xl text-sm focus:outline-none focus:border-accent text-text-primary transition-all placeholder:text-text-muted/60"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-bold tracking-wider text-text-muted font-mono">Access Token Key</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-text-muted absolute left-3.5 top-3" />
                <input 
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-border-warm/75 rounded-2xl text-sm focus:outline-none focus:border-accent text-text-primary transition-all placeholder:text-text-muted/60"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-accent text-white font-bold text-xs uppercase tracking-wider rounded-2xl transition-all hover:brightness-110 active:scale-[0.99] shadow-lg shadow-accent/15 flex items-center justify-center gap-2 mt-4"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-void border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{isSignUp ? "Register Node" : "Synchronize System"}</span>
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="border-t border-border-warm w-full" />
            <span className="bg-white px-3 text-[9px] uppercase tracking-widest text-text-muted font-mono absolute">OR</span>
          </div>

          {/* Google Sign-in */}
          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={isLoading}
            className="w-full py-3 bg-slate-50 border border-border-warm hover:bg-slate-100 text-text-primary rounded-2xl text-xs font-semibold transition-all flex items-center justify-center gap-2"
          >
            {/* Google Icon */}
            <svg className="w-4 h-4 mr-1" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Quick Demo Access */}
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem("explicit_logout");
              onSuccess({
                uid: "demo_dhananjay",
                role: "citizen",
                displayName: "Dhananjay Narula",
                phone: "+91 98765 43210",
                trustScore: 95,
                subscribedZones: ["North Delhi", "Southeast Delhi"],
              });
              onClose();
            }}
            className="w-full py-2.5 bg-accent/10 border border-accent/20 hover:bg-accent/15 text-accent rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
          >
            <span>Access via Demo Account (Dhananjay Narula)</span>
          </button>

          {/* Toggle Switch */}
          <div className="text-center">
            <button
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-xs text-accent hover:underline focus:outline-none"
            >
              {isSignUp ? "Already registered? Sign In" : "Need a secure sentinel profile? Sign Up"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
