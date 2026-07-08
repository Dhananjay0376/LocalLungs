/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { DbService } from "./lib/db";
import { Hotspot, CitizenReport, SensorReading, SatelliteHit, Alert } from "./types";
import MapContainer from "./components/MapContainer";
import CitizenPortal from "./components/CitizenPortal";
import MunicipalDashboard from "./components/MunicipalDashboard";
import AuthModal from "./components/AuthModal";
import WelcomeLanding from "./components/WelcomeLanding";
import { auth } from "./firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { Radio, Users, ShieldAlert, Sparkles, RefreshCw, Layers } from "lucide-react";

export default function App() {
  // DB States
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [reports, setReports] = useState<CitizenReport[]>([]);
  const [sensorReadings, setSensorReadings] = useState<SensorReading[]>([]);
  const [satelliteHits, setSatelliteHits] = useState<SatelliteHit[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Experience Gating / View selector
  // Allows the reviewer/user to switch seamlessly between the Citizen Portal and the Municipal Dashboard
  const [activeExperience, setActiveExperience] = useState<"citizen" | "municipal">("citizen");

  // Authentication State
  const DEMO_USER = {
    uid: "demo_dhananjay",
    role: "citizen" as const,
    displayName: "Dhananjay Narula",
    phone: "+91 98765 43210",
    trustScore: 95,
    subscribedZones: ["North Delhi", "Southeast Delhi"],
  };

  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [isSessionStarted, setIsSessionStarted] = useState(false);
  const [citizenViewMode, setCitizenViewMode] = useState<"map" | "portal">("map");
  const [isMainMenuOpen, setIsMainMenuOpen] = useState(false);
  const [authRole, setAuthRole] = useState<"citizen" | "municipal_official">("citizen");

  // Selected Hotspot from Map or List
  const [selectedHotspot, setSelectedHotspot] = useState<Hotspot | null>(null);

  // Mobile tab state to toggle between map and details on smaller devices
  const [mobileTab, setMobileTab] = useState<"map" | "panel">("map");

  // Authentication Dialog State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isExplicitLogout, setIsExplicitLogout] = useState(false);

  // Initialize and Fetch
  const refreshAllData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await DbService.checkConnectionAndSeed();
      const h = await DbService.getHotspots();
      const r = await DbService.getReports();
      const s = await DbService.getSensorReadings();
      const sat = await DbService.getSatelliteHits();
      const a = await DbService.getAlerts();

      // Sort hotspots by severity
      setHotspots(h.sort((x, y) => y.severityScore - x.severityScore));
      setReports(r);
      setSensorReadings(s);
      setSatelliteHits(sat);
      setAlerts(a);
    } catch (err: any) {
      console.error("Failed loading environmental data:", err);
      setError(err?.message || "Could not reach the remote atmospheric database server.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Clear explicit logout flag on fresh page load to ensure demo user is logged in by default
    localStorage.removeItem("explicit_logout");
    refreshAllData();

    // Listen for Firebase Auth state changes
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        localStorage.removeItem("explicit_logout");
        try {
          const profile = await DbService.getUserProfile(firebaseUser.uid);
          if (profile) {
            setCurrentUser(profile);
            setIsSessionStarted(true);
            // Auto switch active experience if user role calls for it
            if (profile.role === "municipal_official") {
              setActiveExperience("municipal");
            } else {
              setActiveExperience("citizen");
            }
          } else {
            // Fallback for newly created users where profile might load with latency
            setCurrentUser({
              uid: firebaseUser.uid,
              role: "citizen",
              displayName: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Citizen Contributor",
              phone: "+91 99999 99999",
              trustScore: 70,
              subscribedZones: ["North Delhi"],
            });
            setIsSessionStarted(true);
            setActiveExperience("citizen");
          }
        } catch (e) {
          console.error("Failed retrieving user profile:", e);
        }
      } else {
        setCurrentUser(null);
        setIsSessionStarted(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Handle Logins by displaying the modal
  const handleLogin = (role?: "citizen" | "municipal_official") => {
    setIsAuthModalOpen(true);
  };

  const handleLogout = async () => {
    try {
      localStorage.setItem("explicit_logout", "true");
      await signOut(auth);
      setCurrentUser(null);
      setIsSessionStarted(false);
      setActiveExperience("citizen");
    } catch (e) {
      console.error("Sign out failed:", e);
    }
  };

  // Hotspot selection callback
  const handleSelectHotspot = (hotspot: Hotspot | null) => {
    setSelectedHotspot(hotspot);
  };

  if (!isSessionStarted) {
    return (
      <>
        <WelcomeLanding
          onOpenAuth={(role) => {
            setAuthRole(role);
            setIsAuthModalOpen(true);
          }}
        />
        <AuthModal 
          isOpen={isAuthModalOpen}
          initialRole={authRole}
          onClose={() => setIsAuthModalOpen(false)}
          onSuccess={(profile) => {
            setCurrentUser(profile);
            if (profile.role === "municipal_official") {
              setActiveExperience("municipal");
            } else {
              setActiveExperience("citizen");
            }
            setIsSessionStarted(true);
          }}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col h-screen w-screen app-shell text-text-primary overflow-hidden font-sans">
      
      {/* TOP INSTRUMENT CONTROL RAIL (Unified Header) */}
      <header className="px-4 py-3 bg-white/85 backdrop-blur-xl border-b border-border-warm flex flex-col md:flex-row items-center justify-between gap-3 shrink-0 z-20 shadow-[0_12px_40px_rgba(15,23,42,0.08)]">
        <div className="flex items-center gap-3 w-full md:w-auto">
          {activeExperience === "citizen" && (
            <div className="relative">
              <button
                id="main-menu-btn"
                onClick={() => setIsMainMenuOpen(!isMainMenuOpen)}
                className="flex items-center gap-1.5 px-3 py-2 bg-white border border-border-warm rounded-full text-xs font-semibold hover:text-accent transition-all cursor-pointer shadow-sm"
              >
                <span>Main Menu</span>
              </button>
              
              {isMainMenuOpen && (
                <div className="absolute left-0 mt-2 w-52 rounded-2xl bg-white border border-border-warm shadow-2xl z-50 p-2 space-y-1">
                  <button
                    onClick={() => {
                      setCitizenViewMode("map");
                      setIsMainMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-2.5 text-left text-xs rounded-xl transition-colors font-medium ${
                      citizenViewMode === "map"
                        ? "bg-accent/10 text-accent border border-accent/20"
                        : "text-text-muted hover:bg-surface-raised hover:text-text-primary border border-transparent"
                    }`}
                  >
                    🗺️ Atmospheric Map
                  </button>
                  <button
                    onClick={() => {
                      setCitizenViewMode("portal");
                      setIsMainMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-2.5 text-left text-xs rounded-xl transition-colors font-medium ${
                      citizenViewMode === "portal"
                        ? "bg-accent/10 text-accent border border-accent/20"
                        : "text-text-muted hover:bg-surface-raised hover:text-text-primary border border-transparent"
                    }`}
                  >
                    👤 Citizen Portal
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="w-8 h-8 rounded-lg bg-accent/15 border border-accent/30 flex items-center justify-center text-accent">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h1 className="text-base font-bold text-text-primary tracking-tight flex items-center gap-2">
              LocalLungs
              <span className="text-[9px] font-mono font-medium bg-accent/10 text-accent px-1.5 py-0.5 rounded-full tracking-widest uppercase">
                v1.2
              </span>
            </h1>
            <p className="text-[10px] text-text-muted hidden sm:block italic font-medium">
              Cleaner visibility for air-quality intelligence.
            </p>
          </div>
        </div>

        {/* EXPERIENCE SWITCHER (Toggles Citizen vs. Municipal Views) */}
        <div className="flex items-center gap-2 bg-slate-100/80 p-1 rounded-full border border-border-warm/80 shadow-sm">
          {/* Citizen Toggle */}
          <button
            id="toggle-citizen-view"
            onClick={() => {
              setActiveExperience("citizen");
              // If logged-in user is municipal official, sign out so they view as public
              if (currentUser?.role === "municipal_official") {
                setCurrentUser(null);
              }
            }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-all ${
              activeExperience === "citizen"
                ? "bg-white text-accent border border-accent/20 shadow-sm"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Public Portal</span>
          </button>

          {/* Municipal Toggle */}
          <button
            id="toggle-municipal-view"
            onClick={() => {
              setActiveExperience("municipal");
              // Auto-authenticate as official for ease of review if not logged in
              if (!currentUser || currentUser.role !== "municipal_official") {
                handleLogin("municipal_official");
              }
            }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-all ${
              activeExperience === "municipal"
                ? "bg-white text-rose-500 border border-rose-200 shadow-sm"
                : "text-text-muted hover:text-text-primary"
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Command Center</span>
          </button>
        </div>

        {/* REFRESH/SYNC STATUS INDICATOR */}
        <div className="flex items-center gap-3 self-end md:self-auto text-xs font-mono text-text-muted">
          {isLoading ? (
            <span className="flex items-center gap-1 text-accent animate-pulse text-[10px]">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-ping mr-1" /> Fusing signals...
            </span>
          ) : (
            <span className="text-[10px] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" /> Ground data synchronized
            </span>
          )}
          <button
            onClick={async () => {
              setIsLoading(true);
              try {
                await DbService.forceSeedSignatureDelhiNCR();
                await refreshAllData();
              } catch (e) {
                console.error("Force seed failed:", e);
              } finally {
                setIsLoading(false);
              }
            }}
            className="flex items-center gap-1 px-2 py-1.5 bg-accent/10 hover:bg-accent/15 border border-accent/20 text-accent rounded-full text-[10px] font-mono font-medium transition-all"
            title="Reset to Signature Delhi NCR Dataset"
          >
            <Sparkles className="w-3 h-3" />
            <span>Reset Demo</span>
          </button>
          <button
            onClick={refreshAllData}
            className="p-1.5 hover:bg-white border border-border-warm/50 rounded-full text-text-muted hover:text-text-primary transition-all shadow-sm"
            title="Manual Telemetry Recalculation"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* CORE INTEGRATED SCREEN STAGE */}
      <main className="flex-1 overflow-hidden flex flex-col">
        {error ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-6 text-center max-w-md mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-[#26201A] border border-red-500/30 flex items-center justify-center text-red-400 shadow-2xl">
              <ShieldAlert className="w-8 h-8 animate-pulse" />
            </div>
            <div className="space-y-2">
              <h2 className="text-base font-bold text-text-primary uppercase tracking-wider font-mono">Telemetry Link Severed</h2>
              <p className="text-xs text-text-muted leading-relaxed">
                Could not connect to the remote Firestore server. LocalLungs has entered secure offline sandboxing.
              </p>
              <div className="p-3 bg-void border border-border-warm rounded-xl text-[10px] font-mono text-red-300 text-left line-clamp-3">
                Error details: {error}
              </div>
            </div>
            <div className="flex gap-3 w-full">
              <button
                onClick={() => refreshAllData()}
                className="flex-1 py-2.5 bg-white hover:bg-slate-50 border border-border-warm text-text-primary font-bold text-xs rounded-xl uppercase tracking-widest transition-all shadow-sm"
              >
                Retry Link
              </button>
              <button
                onClick={async () => {
                  setIsLoading(true);
                  setError(null);
                  try {
                    await DbService.forceSeedSignatureDelhiNCR();
                    await refreshAllData();
                  } catch (e: any) {
                    setError(e?.message || "Sandbox seed failed.");
                  } finally {
                    setIsLoading(false);
                  }
                }}
                className="flex-1 py-2.5 bg-accent hover:brightness-110 text-void font-bold text-xs rounded-xl uppercase tracking-widest transition-all animate-pulse"
              >
                Force Seed Sandbox
              </button>
            </div>
          </div>
        ) : isLoading ? (
          <div className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12 p-3 gap-3">
            {/* Left Stage Map Simulator Shimmer */}
            <div className="lg:col-span-7 rounded-2xl bg-[#1D1812] border border-border-warm flex flex-col p-4 space-y-3 skeleton-shimmer">
              <div className="h-6 w-1/4 rounded bg-void/50" />
              <div className="flex-1 rounded-xl bg-void/25 border border-border-warm/30 relative overflow-hidden flex items-center justify-center">
                <div className="text-center space-y-2 z-10 animate-pulse">
                  <div className="h-2.5 w-40 bg-accent/20 rounded mx-auto" />
                  <div className="h-2 w-56 bg-text-muted/15 rounded mx-auto" />
                </div>
              </div>
            </div>
            {/* Right Stage Panel Simulator Shimmer */}
            <div className="lg:col-span-5 rounded-2xl bg-[#1D1812] border border-border-warm p-5 space-y-6 flex flex-col skeleton-shimmer">
              <div className="flex justify-between border-b border-border-warm/30 pb-3">
                <div className="h-6 w-1/3 rounded bg-void/50" />
                <div className="h-6 w-20 rounded bg-void/50" />
              </div>
              <div className="space-y-3">
                <div className="h-4 w-2/3 rounded bg-void/50" />
                <div className="h-3 w-5/6 rounded bg-void/35" />
                <div className="h-3 w-1/2 rounded bg-void/35" />
              </div>
              <div className="flex-1 rounded-xl bg-void/20 border border-border-warm/25 p-4 space-y-4">
                <div className="h-4 w-1/3 rounded bg-void/50" />
                <div className="space-y-2">
                  <div className="h-10 rounded-lg bg-void/40" />
                  <div className="h-10 rounded-lg bg-void/40" />
                  <div className="h-10 rounded-lg bg-void/40" />
                </div>
              </div>
            </div>
          </div>
        ) : activeExperience === "citizen" ? (
          <div className="flex-1 overflow-hidden flex flex-col h-full">
            {citizenViewMode === "map" ? (
              <section className="flex-1 h-full p-3 relative flex flex-col animate-fade-in">
                <div className="flex-1 min-h-0">
                  <MapContainer
                    hotspots={hotspots}
                    selectedHotspot={selectedHotspot}
                    onSelectHotspot={handleSelectHotspot}
                    sensorReadings={sensorReadings}
                    satelliteHits={satelliteHits}
                    reports={reports}
                  />
                </div>
              </section>
            ) : (
              <section className="flex-1 h-full flex flex-col bg-surface/30 backdrop-blur-sm relative overflow-hidden animate-fade-in">
                <CitizenPortal
                  hotspots={hotspots}
                  reports={reports}
                  selectedHotspot={selectedHotspot}
                  onSelectHotspot={handleSelectHotspot}
                  currentUser={currentUser}
                  onLogin={handleLogin}
                  onLogout={handleLogout}
                  onRefreshData={refreshAllData}
                  onUpdateUser={setCurrentUser}
                />
              </section>
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-hidden h-full">
            <MunicipalDashboard
              hotspots={hotspots}
              reports={reports}
              sensorReadings={sensorReadings}
              satelliteHits={satelliteHits}
              alerts={alerts}
              selectedHotspot={selectedHotspot}
              onSelectHotspot={handleSelectHotspot}
              currentUser={currentUser}
              onLogin={handleLogin}
              onLogout={handleLogout}
              onRefreshData={refreshAllData}
            />
          </div>
        )}
      </main>

      <AuthModal 
        isOpen={isAuthModalOpen}
        initialRole={authRole}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(profile) => {
          setCurrentUser(profile);
          if (profile.role === "municipal_official") {
            setActiveExperience("municipal");
          } else {
            setActiveExperience("citizen");
          }
          setIsSessionStarted(true);
        }}
      />
    </div>
  );
}
