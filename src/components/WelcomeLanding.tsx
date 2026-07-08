/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { Radio, Users, ShieldAlert, ChevronRight, User, Phone, MapPin, ArrowLeft } from "lucide-react";

interface WelcomeLandingProps {
  onSignIn: (user: any, experience: "citizen" | "municipal") => void;
}

const DELHI_NEIGHBORHOODS = [
  "North Delhi",
  "Noida Sector 52",
  "Okhla Industrial Area III",
  "Lajpat Nagar",
  "Noida Sector 62",
  "Anand Vihar",
  "Southeast Delhi",
  "East Delhi"
];

export default function WelcomeLanding({ onSignIn }: WelcomeLandingProps) {
  const [role, setRole] = useState<"select" | "citizen_form" | "municipal_form">("select");
  
  // Citizen form state
  const [citizenName, setCitizenName] = useState("");
  const [citizenPhone, setCitizenPhone] = useState("");
  const [citizenZone, setCitizenZone] = useState(DELHI_NEIGHBORHOODS[0]);

  // Municipal form state
  const [muniName, setMuniName] = useState("Dr. Sandeep Kumar");
  const [muniCode, setMuniCode] = useState("MUNI-DELHI-992");

  const handleCitizenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!citizenName.trim()) return;
    
    const citizenUser = {
      uid: "citizen_" + Math.random().toString(36).substr(2, 9),
      role: "citizen",
      displayName: citizenName,
      phone: citizenPhone || "+91 99999 99999",
      trustScore: 85,
      subscribedZones: [citizenZone],
    };
    onSignIn(citizenUser, "citizen");
  };

  const handleMunicipalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const officialUser = {
      uid: "official_" + Math.random().toString(36).substr(2, 9),
      role: "municipal_official",
      displayName: muniName || "Dr. Sandeep Kumar",
      phone: "+91 98765 43210",
      trustScore: 100,
      subscribedZones: ["North Delhi", "Southeast Delhi", "East Delhi"],
    };
    onSignIn(officialUser, "municipal");
  };

  return (
    <div className="min-h-screen w-screen bg-void flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans text-text-primary">
      {/* Background ambient light effects */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-accent/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[400px] h-[400px] rounded-full bg-red-500/5 blur-[100px] pointer-events-none" />

      {/* Main Container */}
      <div className="w-full max-w-lg bg-surface/40 backdrop-blur-xl border border-border-warm/60 rounded-3xl p-6 md:p-8 shadow-2xl relative z-10 transition-all duration-500">
        
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent mb-4 shadow-lg shadow-accent/5">
            <Radio className="w-8 h-8 animate-pulse" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-text-primary flex items-center gap-2">
            LocalLungs
            <span className="text-[10px] font-mono font-medium bg-border-warm text-text-muted px-2 py-0.5 rounded tracking-widest uppercase align-middle">
              v1.1 Core
            </span>
          </h1>
          <p className="text-xs text-text-muted mt-2 max-w-sm leading-relaxed">
            "Pollution hides in the gaps between sensors. LocalLungs finds it first."
          </p>
        </div>

        {/* STEP 1: SELECT ROLE */}
        {role === "select" && (
          <div className="space-y-4 animate-fade-in">
            <h2 className="text-sm font-bold text-text-muted uppercase tracking-wider text-center mb-6">
              Select Your Access Portal
            </h2>

            <div className="grid grid-cols-1 gap-4">
              {/* Citizen Option */}
              <button
                onClick={() => setRole("citizen_form")}
                className="group flex items-start gap-4 p-5 bg-surface/50 hover:bg-surface-raised border border-border-warm hover:border-accent/30 rounded-2xl transition-all duration-300 text-left cursor-pointer shadow-lg"
              >
                <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent shrink-0 group-hover:scale-105 transition-transform duration-300">
                  <Users className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-text-primary text-base group-hover:text-accent transition-colors">
                      Citizen Portal
                    </h3>
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-accent group-hover:translate-x-1 transition-all" />
                  </div>
                  <p className="text-xs text-text-muted mt-1 leading-relaxed">
                    Report local air pollution issues, check community-sourced hotspots, and subscribe to safety alerts.
                  </p>
                </div>
              </button>

              {/* Command Center Option */}
              <button
                onClick={() => setRole("municipal_form")}
                className="group flex items-start gap-4 p-5 bg-surface/50 hover:bg-surface-raised border border-border-warm hover:border-red-500/20 rounded-2xl transition-all duration-300 text-left cursor-pointer shadow-lg"
              >
                <div className="w-12 h-12 rounded-xl bg-red-400/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0 group-hover:scale-105 transition-transform duration-300">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-text-primary text-base group-hover:text-red-400 transition-colors">
                      Command Center
                    </h3>
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-red-400 group-hover:translate-x-1 transition-all" />
                  </div>
                  <p className="text-xs text-text-muted mt-1 leading-relaxed">
                    For municipal officials and inspectors. Review reports, manage environmental telemetry, and issue alerts.
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2A: CITIZEN DETAILS FORM */}
        {role === "citizen_form" && (
          <form onSubmit={handleCitizenSubmit} className="space-y-5 animate-fade-in">
            <div className="flex items-center gap-2 mb-2">
              <button
                type="button"
                onClick={() => setRole("select")}
                className="p-1.5 rounded-lg bg-surface-raised border border-border-warm text-text-muted hover:text-text-primary transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h2 className="text-base font-bold text-text-primary">Citizen Registration</h2>
            </div>

            <div className="space-y-4">
              {/* Full Name */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono text-text-muted uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your name"
                  value={citizenName}
                  onChange={(e) => setCitizenName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-void border border-border-warm focus:border-accent text-sm text-text-primary outline-none transition-colors"
                />
              </div>

              {/* Phone Number */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono text-text-muted uppercase tracking-wider flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" /> Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  placeholder="+91 XXXXX XXXXX"
                  value={citizenPhone}
                  onChange={(e) => setCitizenPhone(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-void border border-border-warm focus:border-accent text-sm text-text-primary outline-none transition-colors"
                />
              </div>

              {/* Primary Zone */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono text-text-muted uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> Primary Neighborhood Zone
                </label>
                <select
                  value={citizenZone}
                  onChange={(e) => setCitizenZone(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-void border border-border-warm focus:border-accent text-sm text-text-primary outline-none transition-colors cursor-pointer"
                >
                  {DELHI_NEIGHBORHOODS.map((zone) => (
                    <option key={zone} value={zone} className="bg-void text-text-primary">
                      {zone}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 mt-2 bg-accent hover:brightness-110 text-void font-bold text-sm rounded-xl uppercase tracking-wider transition-all shadow-lg shadow-accent/10 flex items-center justify-center gap-2"
            >
              <span>Enter Public Portal</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* STEP 2B: MUNICIPAL CREDENTIALS FORM */}
        {role === "municipal_form" && (
          <form onSubmit={handleMunicipalSubmit} className="space-y-5 animate-fade-in">
            <div className="flex items-center gap-2 mb-2">
              <button
                type="button"
                onClick={() => setRole("select")}
                className="p-1.5 rounded-lg bg-surface-raised border border-border-warm text-text-muted hover:text-text-primary transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h2 className="text-base font-bold text-text-primary">Command Center Authentication</h2>
            </div>

            <div className="space-y-4">
              {/* Official Name */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono text-text-muted uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Official Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Dr. Sandeep Kumar"
                  value={muniName}
                  onChange={(e) => setMuniName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-void border border-border-warm focus:border-red-500/40 text-sm text-text-primary outline-none transition-colors"
                />
              </div>

              {/* Duty Station Code */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-mono text-text-muted uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" /> Officer Badge/Duty Code
                </label>
                <input
                  type="text"
                  required
                  placeholder="MUNI-DELHI-992"
                  value={muniCode}
                  onChange={(e) => setMuniCode(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-void border border-border-warm focus:border-red-500/40 text-sm text-text-primary outline-none transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 mt-2 bg-red-500 hover:brightness-110 text-white font-bold text-sm rounded-xl uppercase tracking-wider transition-all shadow-lg shadow-red-500/10 flex items-center justify-center gap-2"
            >
              <span>Access Command Center</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </form>
        )}

      </div>
    </div>
  );
}
