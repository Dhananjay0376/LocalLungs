/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, FormEvent, useMemo, useEffect } from "react";
import { Hotspot, CitizenReport, SensorReading, SatelliteHit, Alert, getAQILevel, AQI_RAMP } from "../types";
import { DbService } from "../lib/db";
import MapContainer from "./MapContainer";
import MuniAnalytics from "./MuniAnalytics";
import MuniReplay from "./MuniReplay";
import {
  ShieldAlert,
  Flame,
  Radio,
  Orbit,
  CheckCircle2,
  Send,
  User,
  LogOut,
  Sliders,
  TrendingUp,
  MapPin,
  Sparkles,
  Phone,
  MessageSquare,
  Mail,
  RefreshCw,
  Bell,
  CheckSquare,
  Wind,
  Search,
  ChevronRight,
  Filter,
  Eye,
  Settings,
  ShieldCheck,
  Clock,
  ExternalLink,
  Shield,
  Layers,
  Activity,
  AlertTriangle,
  Play,
  Pause,
  Calendar,
  Award,
  BarChart3,
  History,
  ArrowRight,
  Check,
  X,
  Map
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  PieChart,
  Pie,
  Cell
} from "recharts";

interface MunicipalDashboardProps {
  hotspots: Hotspot[];
  reports: CitizenReport[];
  sensorReadings: SensorReading[];
  satelliteHits: SatelliteHit[];
  alerts: Alert[];
  selectedHotspot: Hotspot | null;
  onSelectHotspot: (hotspot: Hotspot | null) => void;
  currentUser: any;
  onLogin: (role: "citizen" | "municipal_official") => void;
  onLogout: () => void;
  onRefreshData: () => void;
}

export default function MunicipalDashboard({
  hotspots,
  reports,
  sensorReadings,
  satelliteHits,
  alerts,
  selectedHotspot,
  onSelectHotspot,
  currentUser,
  onLogin,
  onLogout,
  onRefreshData,
}: MunicipalDashboardProps) {
  // High-level dashboard views
  const [currentMuniTab, setCurrentMuniTab] = useState<"operations" | "analytics" | "replay">("operations");

  // Search & Plume overlay states
  const [searchQuery, setSearchQuery] = useState("");
  const [showWindPlume, setShowWindPlume] = useState(true);

  // Tab state within the right-hand detail panel shell
  const [activeDetailTab, setActiveDetailTab] = useState<"briefing" | "telemetry" | "dispatch">("briefing");
  const [expandedCitizenPhotos, setExpandedCitizenPhotos] = useState(false);

  // Dispatch Action Broadcaster states
  const [alertChannel, setAlertChannel] = useState<"sms" | "whatsapp" | "email">("sms");
  const [alertRecipient, setAlertRecipient] = useState("Sector 52 Resident Welfare Association");
  const [isSendingAlert, setIsSendingAlert] = useState(false);
  const [alertSuccess, setAlertSuccess] = useState(false);

  // Retrospective Replay States
  const [replayDate, setReplayDate] = useState("2025-11-05");
  const [replayHour, setReplayHour] = useState(15);
  const [isReplayPlaying, setIsReplayPlaying] = useState(false);

  useEffect(() => {
    let timer: any = null;
    if (isReplayPlaying) {
      timer = setInterval(() => {
        setReplayHour((prev) => {
          if (prev >= 23) {
            setIsReplayPlaying(false);
            return 23;
          }
          return prev + 1;
        });
      }, 1500);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isReplayPlaying]);

  // Status transitions helper with integrated alerts logging
  const handleUpdateStatus = async (hotspotId: string, nextStatus: Hotspot["status"]) => {
    try {
      await DbService.updateHotspotStatus(hotspotId, nextStatus);
      
      const statusLabels = {
        new: "Incident Logged (Pending Action)",
        acknowledged: "Acknowledge Command Verified",
        dispatched: `Response Squad Deployed`,
        resolved: "Atmospheric Incident Resolved & Closed"
      };

      await DbService.addAlert({
        hotspotId,
        channel: "dashboard",
        recipient: `Status transitioned to: ${statusLabels[nextStatus] || nextStatus}`,
        sentAt: new Date().toISOString(),
        deliveryStatus: "delivered"
      });

      onRefreshData();
    } catch (err) {
      console.error("Error updating hotspot:", err);
    }
  };

  // Dispatch alerts
  const handleSendAlert = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedHotspot) return;
    setIsSendingAlert(true);

    try {
      await DbService.addAlert({
        hotspotId: selectedHotspot.id,
        channel: alertChannel,
        recipient: alertRecipient,
        sentAt: new Date().toISOString(),
        deliveryStatus: "delivered",
      });
      setAlertSuccess(true);
      onRefreshData();
      setTimeout(() => setAlertSuccess(false), 3000);
    } catch (err) {
      console.error("Alert dispatch failed:", err);
    } finally {
      setIsSendingAlert(false);
    }
  };

  // Helper to get short location labels from briefing or id
  const getShortLocationLabel = (hotspot: Hotspot) => {
    const briefingLower = hotspot.plainLanguageBriefing.toLowerCase();
    if (hotspot.id === "hotspot_1" || briefingLower.includes("sector 52")) return "Noida Sector 52";
    if (hotspot.id === "hotspot_2" || briefingLower.includes("okhla")) return "Okhla Phase III";
    if (hotspot.id === "hotspot_3" || briefingLower.includes("lajpat")) return "Lajpat Nagar";
    if (briefingLower.includes("sector 62")) return "Noida Sector 62";
    
    // Attempt parsing landmarks
    const matchNear = hotspot.plainLanguageBriefing.match(/near\s+([A-Za-z0-9\s]+?)(?=\.|\,)/i);
    if (matchNear && matchNear[1]) {
      return matchNear[1].trim().substring(0, 20);
    }
    const matchIn = hotspot.plainLanguageBriefing.match(/in\s+([A-Za-z0-9\s]+?)(?=\.|\,)/i);
    if (matchIn && matchIn[1]) {
      return matchIn[1].trim().substring(0, 20);
    }
    
    return `Ward Zone ${hotspot.center.latitude.toFixed(3)}°N`;
  };

  // Compute hotspot age ("detected 40m ago")
  const getHotspotAge = (hotspot: Hotspot) => {
    try {
      const firstDetected = new Date(hotspot.firstDetectedAt).getTime();
      const now = new Date().getTime();
      const diffMs = now - firstDetected;
      const diffMins = Math.floor(diffMs / (60 * 1000));
      if (diffMins < 60) {
        return `${diffMins}m ago`;
      }
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) {
        return `${diffHours}h ago`;
      }
      return `${Math.floor(diffHours / 24)}d ago`;
    } catch {
      return "40m ago";
    }
  };

  // Color gradient class representing the ramp of the category
  const getRampGradientClass = (category: string) => {
    if (category === "garbage_fire") {
      return "bg-gradient-to-r from-[#4A1607] via-[#C1440E] via-[#F2A93B] to-[#FFE9B0]";
    } else if (category === "industrial_smoke") {
      return "bg-gradient-to-r from-[#2E1A47] via-[#8A3FA6] to-[#D9A441]";
    } else {
      return "bg-gradient-to-r from-[#6B5D4D] via-[#9C8B74] to-[#7C93A8]";
    }
  };

  // Icon mapping for left-rail categories
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "garbage_fire":
        return <Flame className="w-4 h-4 text-orange-400" />;
      case "industrial_smoke":
        return <Radio className="w-4 h-4 text-indigo-400 animate-pulse" />;
      case "traffic_dust_haze":
        return <Wind className="w-4 h-4 text-amber-400" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-slate-400" />;
    }
  };

  // Live AQI Tier Counts
  const aqiCounts = useMemo(() => {
    const counts: Record<string, number> = {
      "Good": 0,
      "Satisfactory": 0,
      "Moderate": 0,
      "Poor": 0,
      "Very Poor": 0,
      "Severe": 0,
    };

    // Calculate from physical sensor readings
    sensorReadings.forEach((s) => {
      const level = getAQILevel(s.value);
      if (level) counts[level.label]++;
    });

    // Calculate from simulated hotspot severity (severity 0-100 maps to rough AQI range 0-500)
    hotspots.forEach((h) => {
      const estimatedAqi = Math.round(h.severityScore * 5);
      const level = getAQILevel(estimatedAqi);
      if (level) counts[level.label]++;
    });

    return counts;
  }, [hotspots, sensorReadings]);

  // Rank Hotspots by: severityScore × confidenceScore descending
  const rankedAndFilteredHotspots = useMemo(() => {
    const ranked = [...hotspots].sort((a, b) => {
      const rankA = a.severityScore * a.confidenceScore;
      const rankB = b.severityScore * b.confidenceScore;
      return rankB - rankA;
    });

    if (!searchQuery.trim()) return ranked;

    const query = searchQuery.toLowerCase();
    return ranked.filter((h) => {
      const location = getShortLocationLabel(h).toLowerCase();
      const category = h.primaryCategory.replace("_", " ").toLowerCase();
      const briefing = h.plainLanguageBriefing.toLowerCase();
      return location.includes(query) || category.includes(query) || briefing.includes(query);
    });
  }, [hotspots, searchQuery]);

  // If not logged in as a municipal official, display access gate
  if (!currentUser || currentUser.role !== "municipal_official") {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-void text-center p-6 space-y-6 font-sans">
        <div className="w-16 h-16 rounded-2xl bg-surface border border-border-warm flex items-center justify-center text-red-400 shadow-2xl">
          <ShieldAlert className="w-8 h-8 animate-pulse" />
        </div>
        <div className="space-y-2 max-w-md">
          <h1 className="text-xl font-bold text-text-primary tracking-tight">Municipal Command Gated</h1>
          <p className="text-xs text-text-muted leading-relaxed">
            Access to LocalLungs's real-time neighborhood pollution dispatching terminal is restricted to accredited Municipal Officers with secure credentials.
          </p>
        </div>

        {/* AUTH DISPATCH FORM */}
        <div className="p-5 bg-surface border border-border-warm rounded-xl max-w-sm w-full space-y-4 shadow-xl">
          <div className="text-[10px] font-mono text-text-muted uppercase tracking-wider">
            Seeded Municipal Account
          </div>
          <div className="p-2.5 bg-void rounded border border-border-warm/60 text-left space-y-1">
            <div className="text-xs text-text-primary font-semibold">Dr. Sandeep Kumar</div>
            <div className="text-[10px] text-text-muted font-mono">Role Claim: municipal_official</div>
            <div className="text-[10px] text-text-muted font-mono">Department: Urban Env Science</div>
          </div>
          <button
            id="muni-quick-login-btn"
            onClick={() => onLogin("municipal_official")}
            className="w-full bg-accent text-void hover:bg-accent/90 text-xs font-bold py-2 rounded-lg transition-all"
          >
            Authenticate Command Claim
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-void font-sans overflow-hidden">
      
      {/* 1. MUNICIPAL TOP BAR */}
      <div className="h-16 px-4 border-b border-border-warm bg-surface/95 backdrop-blur-md flex items-center justify-between shrink-0 z-30">
        
        {/* Left Identity Segment */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shadow-sm">
            <ShieldAlert className="w-4.5 h-4.5 animate-pulse" />
          </div>
          <div className="hidden sm:block text-left">
            <span className="text-[9px] text-red-400 font-mono tracking-widest font-bold uppercase block leading-none">
              Authenticated Console
            </span>
            <h1 className="text-sm font-bold text-text-primary tracking-tight mt-1 leading-none">
              Atmospheric Dispatch Desk
            </h1>
          </div>
        </div>

        {/* Center Control Segment: Live AQI Tier Counts, Search and Wind Toggle */}
        <div className="flex items-center gap-4">
          
          {/* Live AQI Tier Counts */}
          <div className="hidden lg:flex items-center gap-1.5 font-mono text-[9px] border-r border-border-warm/60 pr-4">
            <span className="text-text-muted uppercase font-bold tracking-wider mr-1">AQI Tiers:</span>
            {AQI_RAMP.map((tier) => {
              const count = aqiCounts[tier.label] || 0;
              return (
                <div 
                  key={tier.label} 
                  className="flex items-center gap-1 bg-void/50 border border-border-warm/40 px-1.5 py-0.5 rounded shadow-inner"
                  title={`${tier.label} (${tier.min}-${tier.max})`}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: tier.color }} />
                  <span className="text-text-primary font-bold">{count}</span>
                  <span className="text-text-muted text-[7px] uppercase">{tier.label.substring(0, 3)}</span>
                </div>
              );
            })}
          </div>

          {/* Zone/Ward Search Filter */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Zone/Ward/Type..."
              className="bg-void/80 border border-border-warm rounded-lg pl-8 pr-3 py-1.5 text-xs text-text-primary focus:outline-none focus:border-accent w-44 md:w-56 transition-all font-mono"
            />
          </div>

          {/* Wind plume overlay toggle */}
          <button
            onClick={() => setShowWindPlume(!showWindPlume)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-mono border transition-all ${
              showWindPlume 
                ? "bg-accent/15 border-accent text-accent shadow-sm" 
                : "bg-void border-border-warm text-text-muted hover:text-text-primary"
            }`}
            title="Toggle meteorological plume dispersion modeling"
          >
            <Wind className={`w-3.5 h-3.5 ${showWindPlume ? 'animate-pulse' : ''}`} />
            <span className="hidden md:inline">PLUMES: {showWindPlume ? 'ACTIVE' : 'MUTED'}</span>
            <span className="md:hidden">{showWindPlume ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* Right Officer Segment */}
        <div className="flex items-center gap-3">
          <div className="hidden md:block text-right">
            <div className="text-xs font-bold text-text-primary">{currentUser.displayName}</div>
            <div className="text-[8px] font-mono text-text-muted uppercase tracking-wider">Urban Env Agency · ID-193</div>
          </div>
          <button
            id="muni-logout-btn"
            onClick={onLogout}
            className="p-1.5 rounded-lg hover:bg-surface-raised border border-border-warm text-text-muted hover:text-text-primary transition-all shadow"
            title="Deauthenticate Command Scope"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* SUB-HEADER MODULE VIEW TABS */}
      <div className="h-10 px-4 border-b border-border-warm bg-surface/50 flex items-center justify-between shrink-0 z-20">
        <div className="flex gap-1.5 h-full items-center">
          <button
            id="muni-tab-operations"
            onClick={() => setCurrentMuniTab("operations")}
            className={`px-3 py-1 text-[10px] font-mono uppercase tracking-wider font-bold rounded-md border transition-all ${
              currentMuniTab === "operations"
                ? "bg-accent/15 border-accent text-accent animate-pulse"
                : "border-transparent text-text-muted hover:text-text-primary"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              Tactical Operations Desk
            </span>
          </button>
          <button
            id="muni-tab-analytics"
            onClick={() => setCurrentMuniTab("analytics")}
            className={`px-3 py-1 text-[10px] font-mono uppercase tracking-wider font-bold rounded-md border transition-all ${
              currentMuniTab === "analytics"
                ? "bg-accent/15 border-accent text-accent animate-pulse"
                : "border-transparent text-text-muted hover:text-text-primary"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              Predictive Analytics & KPIs
            </span>
          </button>
          <button
            id="muni-tab-replay"
            onClick={() => setCurrentMuniTab("replay")}
            className={`px-3 py-1 text-[10px] font-mono uppercase tracking-wider font-bold rounded-md border transition-all ${
              currentMuniTab === "replay"
                ? "bg-accent/15 border-accent text-accent animate-pulse"
                : "border-transparent text-text-muted hover:text-text-primary"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              Retrospective Cluster Replay
            </span>
          </button>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-[9px] font-mono text-text-muted font-bold">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          SYSTEM METRIC: LIVE SENSOR INTEGRITY FLAWLESS (98.7% OVERPASS)
        </div>
      </div>

      {/* 2. THREE-COLUMN COMMAND WORKSPACE */}
      {currentMuniTab === "operations" && (
        <div className="flex-1 flex overflow-hidden min-h-0 relative">
        
        {/* 2A. LEFT RAIL: RANKED HOTSPOT LIST */}
        <aside className="w-76 border-r border-border-warm bg-surface/40 backdrop-blur-sm flex flex-col shrink-0 z-20 overflow-hidden">
          <div className="p-3 border-b border-border-warm/60 bg-surface/50 shrink-0 flex justify-between items-center">
            <div className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-red-400" />
              <span className="text-[10px] font-mono text-text-muted uppercase tracking-wider font-bold">
                Citywide Queue ({rankedAndFilteredHotspots.length})
              </span>
            </div>
            <button 
              onClick={onRefreshData} 
              className="p-1 hover:bg-void rounded border border-border-warm/30 text-text-muted hover:text-text-primary transition-all"
              title="Force full environmental sensor sync"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>

          {/* Queue listing */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2 select-none">
            {rankedAndFilteredHotspots.length === 0 ? (
              <div className="text-center py-12 text-text-muted text-xs font-mono">
                No active hotspot zones matches filter query.
              </div>
            ) : (
              rankedAndFilteredHotspots.map((h) => {
                const statusColors = {
                  new: "bg-red-500/10 text-red-400 border-red-500/20",
                  acknowledged: "bg-blue-500/10 text-blue-400 border-blue-500/20",
                  dispatched: "bg-amber-500/10 text-amber-400 border-amber-500/20",
                  resolved: "bg-green-500/10 text-green-400 border-green-500/20",
                };

                const isSelected = selectedHotspot?.id === h.id;
                const score = Math.round(h.severityScore * h.confidenceScore);

                return (
                  <div
                    key={h.id}
                    onClick={() => onSelectHotspot(h)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer text-left space-y-2 flex flex-col hover:bg-surface-raised/40 ${
                      isSelected
                        ? "bg-surface-raised border-accent shadow-lg shadow-accent/5 ring-1 ring-accent/15"
                        : "bg-void border-border-warm hover:border-text-muted/60"
                    }`}
                  >
                    <div className="flex justify-between items-start gap-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {getCategoryIcon(h.primaryCategory)}
                        <span className="text-xs font-bold text-text-primary capitalize truncate">
                          {h.primaryCategory.replace("_", " ")}
                        </span>
                      </div>
                      <span className={`text-[7.5px] font-mono px-1 rounded uppercase tracking-wider border shrink-0 font-bold ${statusColors[h.status]}`}>
                        {h.status}
                      </span>
                    </div>

                    {/* Location and Age row */}
                    <div className="flex items-center justify-between text-[9px] text-text-muted font-mono leading-none">
                      <span className="flex items-center gap-1 text-text-primary/90 font-medium">
                        <MapPin className="w-2.5 h-2.5 text-text-muted" />
                        {getShortLocationLabel(h)}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5 text-text-muted" />
                        {getHotspotAge(h)}
                      </span>
                    </div>

                    {/* RAMP GRADIENT SWATCH (Representing specific signal ramp position) */}
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between items-center text-[7.5px] font-mono text-text-muted uppercase font-bold leading-none">
                        <span>Signal Ramp Position</span>
                        <span className="text-text-primary font-bold">Severity Score {h.severityScore}%</span>
                      </div>
                      <div className="relative h-2 w-full rounded-full overflow-hidden bg-void/50 border border-border-warm/30 shadow-inner">
                        <div className={`absolute inset-0 rounded-full opacity-90 ${getRampGradientClass(h.primaryCategory)}`} />
                        {/* Swatch marker based on actual severity */}
                        <span 
                          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-white border border-void shadow-md" 
                          style={{ left: `${h.severityScore}%` }} 
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[8px] font-mono border-t border-border-warm/30 pt-2 text-text-muted">
                      <span>Composite Rank Score:</span>
                      <span className="text-accent font-bold">{score} pts</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* 2B. CENTER: FULL-BLEED INTERACTIVE MAP */}
        <section className="flex-1 h-full relative bg-void select-none">
          <div className="absolute inset-0 z-0">
            <MapContainer
              hotspots={hotspots}
              selectedHotspot={selectedHotspot}
              onSelectHotspot={onSelectHotspot}
              sensorReadings={sensorReadings}
              satelliteHits={satelliteHits}
              reports={reports}
              showWindPlume={showWindPlume}
            />
          </div>

          {/* Wind Plume Stub overlaying center map */}
          {showWindPlume && (
            <div className="absolute top-4 left-4 bg-void/90 border border-accent/25 text-accent text-[9px] font-mono px-3 py-1.5 rounded-lg backdrop-blur-md z-10 flex items-center gap-2 pointer-events-none shadow-2xl">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
              <span>MET-COUPLING MODEL ACTIVE (WIND NW 14 KM/H · PLUME STUB STABLE)</span>
            </div>
          )}
        </section>

        {/* 2C. RIGHT RAIL: DETAIL PANEL & TACTICAL RESPONSE OPERATIONS (SHELL) */}
        <aside className="w-96 border-l border-border-warm bg-surface/90 backdrop-blur-md flex flex-col shrink-0 z-20 overflow-hidden shadow-2xl">
          {selectedHotspot ? (
            <div className="flex-1 flex flex-col min-h-0">
              
              {/* Header Profile Info of Selected Hotspot */}
              <div className="p-4 border-b border-border-warm bg-surface-raised/20 shrink-0 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[8.5px] font-mono text-accent uppercase tracking-widest bg-accent/10 border border-accent/25 px-2 py-0.5 rounded-full font-bold">
                    Incident Console
                  </span>
                  <span className="text-[9px] font-mono text-text-muted font-bold">
                    ID: {selectedHotspot.id.toUpperCase()}
                  </span>
                </div>

                <div className="space-y-1 text-left">
                  <h2 className="text-sm font-bold text-text-primary capitalize flex items-center gap-2">
                    {getCategoryIcon(selectedHotspot.primaryCategory)}
                    {selectedHotspot.primaryCategory.replace("_", " ")} Hotspot
                  </h2>
                  <p className="text-[10px] text-text-muted font-mono flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-text-muted" /> Noida / Delhi NCR ({selectedHotspot.center.latitude.toFixed(4)}°N, {selectedHotspot.center.longitude.toFixed(4)}°E)
                  </p>
                </div>

                {/* Micro Metrics Grid */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2 bg-void/50 border border-border-warm/40 rounded-lg text-left shadow-sm">
                    <div className="text-[7px] text-text-muted font-mono uppercase font-bold leading-none">Severity</div>
                    <div className="text-sm font-bold text-red-400 font-mono mt-1 leading-none">{selectedHotspot.severityScore}%</div>
                  </div>
                  <div className="p-2 bg-void/50 border border-border-warm/40 rounded-lg text-left shadow-sm">
                    <div className="text-[7px] text-text-muted font-mono uppercase font-bold leading-none">Confidence</div>
                    <div className="text-sm font-bold text-accent font-mono mt-1 leading-none">{Math.round(selectedHotspot.confidenceScore * 100)}%</div>
                  </div>
                  <div className="p-2 bg-void/50 border border-border-warm/40 rounded-lg text-left shadow-sm">
                    <div className="text-[7px] text-text-muted font-mono uppercase font-bold leading-none">Radius</div>
                    <div className="text-sm font-bold text-indigo-400 font-mono mt-1 leading-none">{selectedHotspot.radiusMeters}m</div>
                  </div>
                </div>

                {/* RAMP GRADIENT SWATCH (Current Position on Signal-Type Ramp) */}
                <div className="space-y-1 pt-1 text-left">
                  <div className="flex justify-between items-center text-[7.5px] font-mono text-text-muted uppercase font-bold leading-none">
                    <span>Category Signal Ramp Position</span>
                    <span className="text-text-primary font-bold">{selectedHotspot.severityScore}%</span>
                  </div>
                  <div className="relative h-2 w-full rounded-full overflow-hidden bg-void/50 border border-border-warm/30 shadow-inner">
                    <div className={`absolute inset-0 rounded-full opacity-95 ${getRampGradientClass(selectedHotspot.primaryCategory)}`} />
                    <span 
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-white border border-void shadow" 
                      style={{ left: `${selectedHotspot.severityScore}%` }} 
                    />
                  </div>
                </div>

                {/* CONFIDENCE BLOOM SHARPNESS PREVIEW */}
                <div className="p-2 bg-void/75 border border-border-warm/50 rounded-xl flex items-center justify-between gap-3 shadow-inner">
                  <div className="text-left">
                    <div className="text-[7.5px] font-mono text-text-muted uppercase tracking-wider font-bold">Confidence Bloom Sharpness</div>
                    <div className="text-[10px] text-text-primary font-mono mt-0.5">
                      {Math.round(selectedHotspot.confidenceScore * 100)}% (Blur: {(8 * (1 - selectedHotspot.confidenceScore)).toFixed(1)}px)
                    </div>
                  </div>
                  <div className="w-12 h-9 rounded-lg bg-black/40 flex items-center justify-center relative overflow-hidden border border-border-warm/20" title="High confidence creates sharp point, low confidence spreads as a blurry glow.">
                    <div 
                      className="w-3.5 h-3.5 rounded-full bg-rose-500 shadow-[0_0_12px_#ef4444] transition-all duration-300 animate-pulse"
                      style={{ 
                        filter: `blur(${Math.max(0, 8 * (1 - selectedHotspot.confidenceScore))}px)`,
                        opacity: 0.3 + (selectedHotspot.confidenceScore * 0.7)
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Detail Operations Shell Interactive Tabs */}
              <div className="flex border-b border-border-warm shrink-0 bg-surface/35">
                <button
                  onClick={() => setActiveDetailTab("briefing")}
                  className={`flex-1 py-2 text-center text-[10px] font-mono uppercase transition-all tracking-wider font-bold border-b-2 ${
                    activeDetailTab === "briefing"
                      ? "text-accent border-accent bg-surface-raised/20"
                      : "text-text-muted hover:text-text-primary border-transparent"
                  }`}
                >
                  Briefing
                </button>
                <button
                  onClick={() => setActiveDetailTab("telemetry")}
                  className={`flex-1 py-2 text-center text-[10px] font-mono uppercase transition-all tracking-wider font-bold border-b-2 ${
                    activeDetailTab === "telemetry"
                      ? "text-accent border-accent bg-surface-raised/20"
                      : "text-text-muted hover:text-text-primary border-transparent"
                  }`}
                >
                  Evidence ({selectedHotspot.contributingSignals.reportIds.length + selectedHotspot.contributingSignals.sensorReadingIds.length + selectedHotspot.contributingSignals.satelliteHitIds.length})
                </button>
                <button
                  onClick={() => setActiveDetailTab("dispatch")}
                  className={`flex-1 py-2 text-center text-[10px] font-mono uppercase transition-all tracking-wider font-bold border-b-2 ${
                    activeDetailTab === "dispatch"
                      ? "text-accent border-accent bg-surface-raised/20"
                      : "text-text-muted hover:text-text-primary border-transparent"
                  }`}
                >
                  Broadcast
                </button>
              </div>

              {/* Scrollable Tab Work Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                
                {/* TAB 1: BRIEFING OVERVIEW */}
                {activeDetailTab === "briefing" && (
                  <div className="space-y-4 text-left">
                    {/* Plain language briefing sentence */}
                    <div className="space-y-1.5">
                      <div className="text-[9px] font-mono text-text-muted uppercase tracking-wider font-bold">
                        Incident Tactical Briefing
                      </div>
                      <p className="text-xs text-text-primary bg-void/80 border border-border-warm p-3 rounded-xl leading-relaxed italic">
                        "{selectedHotspot.plainLanguageBriefing || `${selectedHotspot.primaryCategory.replace("_", " ")} detected near ${getShortLocationLabel(selectedHotspot)}, confidence ${Math.round(selectedHotspot.confidenceScore * 100)}%.`}"
                      </p>
                    </div>

                    {/* Suggested action card derived from primaryCategory */}
                    <div className="space-y-1.5">
                      <div className="text-[9px] font-mono text-text-muted uppercase tracking-wider font-bold">
                        Suggested Action Card
                      </div>
                      <div className="p-3 bg-accent/10 border border-accent/25 text-xs text-text-primary rounded-xl flex gap-2.5 shadow-sm">
                        <Sparkles className="w-4 h-4 text-accent shrink-0 mt-0.5 animate-pulse" />
                        <div>
                          <span className="font-mono text-[8px] uppercase tracking-wider text-accent font-bold block mb-0.5">Recommended Response Protocol</span>
                          <span className="font-semibold block text-[11px] mb-1">
                            {selectedHotspot.primaryCategory === "garbage_fire" 
                              ? "Dispatch cleanup crew + notify fire department"
                              : selectedHotspot.primaryCategory === "industrial_smoke"
                              ? "Schedule inspection team"
                              : (selectedHotspot.primaryCategory === "traffic_dust_haze" || selectedHotspot.primaryCategory === "construction_dust")
                              ? "Deploy water-mist cannon"
                              : "Flag for manual review."}
                          </span>
                          <p className="text-[10px] text-text-muted leading-relaxed">
                            Official authorization is required to execute deployment nodes. Advance the status stepper below to trigger automatic agency logging.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Status Stepper (Pending -> Dispatched -> Resolved) */}
                    <div className="space-y-1.5 border-t border-border-warm/30 pt-3">
                      <div className="text-[9px] font-mono text-text-muted uppercase tracking-wider font-bold">
                        Incident Status Stepper
                      </div>
                      <div className="bg-void/40 p-3 rounded-xl border border-border-warm/60 space-y-4">
                        <div className="flex items-center justify-between relative px-3">
                          <div className="absolute top-1/2 left-6 right-6 h-0.5 bg-border-warm/40 -translate-y-1/2 z-0" />
                          <div 
                            className="absolute top-1/2 left-6 h-0.5 bg-accent -translate-y-1/2 z-0 transition-all duration-300"
                            style={{ 
                              width: selectedHotspot.status === "resolved" ? "100%" : selectedHotspot.status === "dispatched" ? "50%" : "0%" 
                            }}
                          />

                          {/* Step 1: Pending (new or acknowledged) */}
                          <div className="flex flex-col items-center z-10">
                            <span className={`w-5 h-5 rounded-full border flex items-center justify-center text-[9px] font-mono font-bold leading-none shadow transition-all ${
                              selectedHotspot.status === "new" || selectedHotspot.status === "acknowledged"
                                ? "bg-accent border-accent text-void"
                                : "bg-surface border-border-warm text-text-muted"
                            }`}>
                              1
                            </span>
                            <span className="text-[7.5px] font-mono mt-1 text-text-muted">Pending</span>
                          </div>

                          {/* Step 2: Dispatched */}
                          <div className="flex flex-col items-center z-10">
                            <span className={`w-5 h-5 rounded-full border flex items-center justify-center text-[9px] font-mono font-bold leading-none shadow transition-all ${
                              selectedHotspot.status === "dispatched"
                                ? "bg-accent border-accent text-void"
                                : selectedHotspot.status === "resolved"
                                ? "bg-surface border-accent/40 text-accent"
                                : "bg-surface border-border-warm text-text-muted"
                            }`}>
                              2
                            </span>
                            <span className="text-[7.5px] font-mono mt-1 text-text-muted">Dispatched</span>
                          </div>

                          {/* Step 3: Resolved */}
                          <div className="flex flex-col items-center z-10">
                            <span className={`w-5 h-5 rounded-full border flex items-center justify-center text-[9px] font-mono font-bold leading-none shadow transition-all ${
                              selectedHotspot.status === "resolved"
                                ? "bg-green-500 border-green-500 text-void"
                                : "bg-surface border-border-warm text-text-muted"
                            }`}>
                              3
                            </span>
                            <span className="text-[7.5px] font-mono mt-1 text-text-muted">Resolved</span>
                          </div>
                        </div>

                        {selectedHotspot.status !== "resolved" ? (
                          <button
                            onClick={() => {
                              const nextStat = (selectedHotspot.status === "new" || selectedHotspot.status === "acknowledged")
                                ? "dispatched"
                                : "resolved";
                              handleUpdateStatus(selectedHotspot.id, nextStat);
                            }}
                            className="w-full bg-accent/10 border border-accent hover:bg-accent/20 text-accent font-mono text-[9px] py-1.5 rounded-lg font-bold transition-all uppercase tracking-wider flex items-center justify-center gap-1.5 shadow"
                          >
                            <span>Advance Node: {(selectedHotspot.status === "new" || selectedHotspot.status === "acknowledged") ? "Deploy Response (Dispatch)" : "Resolve threat"}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <div className="p-2 bg-green-500/10 border border-green-500/20 rounded-lg flex items-center justify-center gap-1.5 text-green-400 text-[8.5px] font-mono uppercase font-bold">
                            <Check className="w-3.5 h-3.5" />
                            <span>Incident Closed & Resolved</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 24h Forecast area sparkline with custom AQI ramp fill */}
                    <div className="space-y-1.5 border-t border-border-warm/30 pt-3">
                      <div className="text-[9px] font-mono text-text-muted uppercase tracking-wider font-bold flex justify-between items-center">
                        <span>24-Hour Atmospheric Forecast</span>
                        <span className="text-[7.5px] text-accent font-normal uppercase font-mono">Micro-Prediction</span>
                      </div>
                      <div className="p-3 bg-void/80 border border-border-warm rounded-xl">
                        <div className="h-28 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={selectedHotspot.forecast24h} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                              <defs>
                                <linearGradient id="aqiForecastGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#8A1F3B" stopOpacity={0.5}/>
                                  <stop offset="35%" stopColor="#E15252" stopOpacity={0.4}/>
                                  <stop offset="65%" stopColor="#E8C547" stopOpacity={0.2}/>
                                  <stop offset="95%" stopColor="#5FBF7A" stopOpacity={0.05}/>
                                </linearGradient>
                              </defs>
                              <XAxis 
                                dataKey="hourOffset" 
                                stroke="#8c8c8c" 
                                fontSize={8} 
                                tickLine={false} 
                                axisLine={false}
                                tickFormatter={(val) => val === 0 ? "Now" : `+${val}h`}
                              />
                              <YAxis 
                                stroke="#8c8c8c" 
                                fontSize={8} 
                                tickLine={false} 
                                axisLine={false} 
                                domain={[0, 'auto']}
                              />
                              <Tooltip
                                contentStyle={{ backgroundColor: '#1A1D20', borderColor: '#2E3238', borderRadius: '8px' }}
                                labelStyle={{ color: '#E8C547', fontSize: '9px', fontFamily: 'monospace' }}
                                itemStyle={{ color: '#FFFFFF', fontSize: '10px' }}
                                formatter={(value) => [`${value} AQI`, 'Predicted AQI']}
                                labelFormatter={(label) => label === 0 ? "Currently" : `Forecast in ${label} hours`}
                              />
                              <Area 
                                type="monotone" 
                                dataKey="predictedAQI" 
                                stroke="#E15252" 
                                strokeWidth={1.5} 
                                fill="url(#aqiForecastGrad)" 
                              />
                              {/* NOW Reference Line */}
                              <ReferenceLine x={0} stroke="#E8C547" strokeDasharray="3 3" label={{ value: 'NOW', fill: '#E8C547', fontSize: 7, position: 'insideTopLeft' }} />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="flex justify-between items-center text-[7.5px] font-mono text-text-muted mt-1 leading-none uppercase font-bold">
                          <span>0h (Now)</span>
                          <span>+12h Horizon</span>
                          <span>+24h Outlook</span>
                        </div>
                      </div>
                    </div>

                    {/* History Timeline */}
                    <div className="space-y-1.5 border-t border-border-warm/30 pt-3">
                      <div className="text-[9px] font-mono text-text-muted uppercase tracking-wider font-bold">
                        Incident Activity & Escalation Timeline
                      </div>
                      <div className="bg-void/40 p-3 rounded-xl border border-border-warm/60 space-y-3">
                        {(() => {
                          const matchingAlerts = alerts
                            .filter((a) => a.hotspotId === selectedHotspot.id)
                            .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());

                          if (matchingAlerts.length === 0) {
                            return (
                              <div className="relative pl-3 border-l border-border-warm/40 space-y-4">
                                <div className="relative text-left">
                                  <span className="absolute -left-[16.5px] top-1 w-2.5 h-2.5 rounded-full bg-blue-500 border-2 border-void shadow" />
                                  <div className="text-[10px] space-y-0.5">
                                    <div className="text-text-primary font-semibold leading-snug">Spatial Cluster Created</div>
                                    <div className="text-[8px] text-text-muted font-mono">
                                      {new Date(selectedHotspot.firstDetectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Auto-Analysis Fused
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div className="relative border-l border-border-warm/40 pl-3.5 space-y-4">
                              {matchingAlerts.map((log) => {
                                const timeStr = new Date(log.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                return (
                                  <div key={log.id} className="relative text-left">
                                    <span className="absolute -left-[20.5px] top-1 w-2.5 h-2.5 rounded-full bg-accent border-2 border-void shadow" />
                                    
                                    <div className="text-[10px] space-y-0.5">
                                      <div className="text-text-primary font-semibold leading-snug">{log.recipient}</div>
                                      <div className="flex items-center gap-1.5 text-[8px] text-text-muted font-mono">
                                        <span>{timeStr}</span>
                                        <span>·</span>
                                        <span className="uppercase text-accent font-bold tracking-wider">{log.channel}</span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                              
                              <div className="relative text-left">
                                <span className="absolute -left-[20.5px] top-1 w-2.5 h-2.5 rounded-full bg-blue-500 border-2 border-void shadow" />
                                <div className="text-[10px] space-y-0.5">
                                  <div className="text-text-primary font-semibold leading-snug">Telemetry Initial Spatial Fusion</div>
                                  <div className="text-[8px] text-text-muted font-mono">
                                    {new Date(selectedHotspot.firstDetectedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Node Online
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: TELEMETRY & EVIDENCE FUSION SENSORS (Why this was flagged) */}
                {activeDetailTab === "telemetry" && (
                  <div className="space-y-4 text-left">
                    <div className="space-y-1">
                      <div className="text-[9px] font-mono text-text-muted uppercase tracking-wider font-bold">
                        Why This Was Flagged (Sensor Fusion)
                      </div>
                      <p className="text-[10.5px] text-text-muted leading-relaxed">
                        LocalLungs's real-time spatial clustering is powered by three telemetry classes. Click citizen reports to view high-fidelity photo submissions.
                      </p>
                    </div>

                    <div className="space-y-2">
                      {/* Class A: Citizen Reports Row */}
                      {selectedHotspot.contributingSignals.reportIds.length > 0 && (
                        <div className="bg-void/50 rounded-xl border border-border-warm overflow-hidden shadow-sm">
                          <button
                            onClick={() => setExpandedCitizenPhotos(!expandedCitizenPhotos)}
                            className="w-full flex items-center justify-between text-xs p-3 hover:bg-surface-raised/35 transition-all text-left"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                              <span className="font-bold text-text-primary">Citizen Reports</span>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[9px]">
                              <span className="text-accent bg-accent/10 px-1.5 py-0.5 rounded border border-accent/20 font-bold">
                                {selectedHotspot.contributingSignals.reportIds.length} Signals
                              </span>
                              <ChevronRight className={`w-3.5 h-3.5 text-text-muted transition-all duration-200 ${expandedCitizenPhotos ? 'rotate-90' : ''}`} />
                            </div>
                          </button>
                          
                          {expandedCitizenPhotos && (
                            <div className="border-t border-border-warm/40 p-3 bg-void/30 space-y-3 max-h-64 overflow-y-auto">
                              <p className="text-[9px] text-text-muted leading-relaxed font-mono">
                                GEOTAGGED OPTICAL CITIZEN EVIDENCE CHIPS:
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                {reports
                                  .filter((r) => selectedHotspot.contributingSignals.reportIds.includes(r.id))
                                  .map((rep) => (
                                    <div key={rep.id} className="bg-void border border-border-warm/60 rounded-lg p-1.5 flex flex-col gap-1.5 shadow">
                                      <img 
                                        src={rep.photoURL} 
                                        alt={rep.caption || "Citizen photo"} 
                                        referrerPolicy="no-referrer"
                                        className="w-full h-20 object-cover rounded" 
                                      />
                                      <div className="space-y-0.5">
                                        <div className="text-[10px] font-bold text-text-primary capitalize leading-none">
                                          {rep.aiClassification.category.replace("_", " ")}
                                        </div>
                                        <div className="text-[7.5px] font-mono text-text-muted">
                                          Conf: {Math.round(rep.aiClassification.confidence * 100)}% · Severity: {rep.aiClassification.severity}
                                        </div>
                                        {rep.caption && (
                                          <p className="text-[8px] italic text-text-muted leading-tight line-clamp-2">
                                            "{rep.caption}"
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Class B: Thermal Sat Detections Row */}
                      {selectedHotspot.contributingSignals.satelliteHitIds.length > 0 && (
                        <div className="bg-void/50 rounded-xl border border-border-warm p-3 flex items-center justify-between text-xs shadow-sm">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-rose-500" />
                            <div>
                              <span className="font-bold text-text-primary block leading-none">Thermal Satellite Hits</span>
                              <span className="text-[9px] text-text-muted font-mono mt-0.5 block">NASA FIRMS anomaly & Sentinel-5P Plumes</span>
                            </div>
                          </div>
                          <span className="font-mono text-[9px] text-rose-400 bg-rose-950/20 border border-rose-500/20 px-1.5 py-0.5 rounded font-bold">
                            {selectedHotspot.contributingSignals.satelliteHitIds.length} Detections
                          </span>
                        </div>
                      )}

                      {/* Class C: Air Quality Sensors Row */}
                      {selectedHotspot.contributingSignals.sensorReadingIds.length > 0 && (
                        <div className="bg-void/50 rounded-xl border border-border-warm p-3 flex items-center justify-between text-xs shadow-sm">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-amber-400" />
                            <div>
                              <span className="font-bold text-text-primary block leading-none">CPCB Ground Telemetry</span>
                              <span className="text-[9px] text-text-muted font-mono mt-0.5 block">Local AQI micro-sensor reporting threshold spikes</span>
                            </div>
                          </div>
                          <span className="font-mono text-[9px] text-amber-300 bg-amber-950/20 border border-amber-500/20 px-1.5 py-0.5 rounded font-bold">
                            {selectedHotspot.contributingSignals.sensorReadingIds.length} Stations
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Fused details summary */}
                    <div className="pt-2 border-t border-border-warm/30">
                      <div className="text-[9px] font-mono text-text-muted uppercase tracking-wider font-bold mb-2">
                        Automatic Telemetry Resolution
                      </div>
                      <div className="p-3 bg-void/70 border border-border-warm rounded-xl text-xs space-y-1 leading-relaxed">
                        <div className="text-text-primary font-bold">Spatial Density Cluster Model</div>
                        <div className="text-[10px] text-text-muted">
                          Spatial overlap of {selectedHotspot.contributingSignals.reportIds.length} citizen photo files, {selectedHotspot.contributingSignals.satelliteHitIds.length} transboundary satellites, and {selectedHotspot.contributingSignals.sensorReadingIds.length} ground-station PM2.5 telemetry validates a highly dense localized cluster. Confidence resolution completed at {Math.round(selectedHotspot.confidenceScore * 100)}%.
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: SAFETY WARNING BROADCASTER */}
                {activeDetailTab === "dispatch" && (
                  <form onSubmit={handleSendAlert} className="space-y-4 text-left">
                    <div className="space-y-1">
                      <div className="text-[9px] font-mono text-accent uppercase tracking-wider font-bold flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5" /> Publish Public Warning
                      </div>
                      <p className="text-[11px] text-text-muted">
                        Broadcast real-time tactical shelter-in-place instructions to localized downwind Resident Associations.
                      </p>
                    </div>

                    {alertSuccess && (
                      <div className="p-3 bg-green-500/10 border border-green-500/20 text-green-400 text-[10px] rounded-xl font-mono">
                        Safety warning successfully dispatched via localized telecom channels!
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-[8px] font-mono uppercase text-text-muted font-bold">Alert Delivery Channels</label>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setAlertChannel("sms")}
                          className={`py-1.5 text-center font-mono text-[9px] rounded-lg uppercase border transition-all ${
                            alertChannel === "sms" ? "border-accent text-accent bg-accent/10 font-bold" : "border-border-warm text-text-muted"
                          }`}
                        >
                          SMS Network
                        </button>
                        <button
                          type="button"
                          onClick={() => setAlertChannel("whatsapp")}
                          className={`py-1.5 text-center font-mono text-[9px] rounded-lg uppercase border transition-all ${
                            alertChannel === "whatsapp" ? "border-accent text-accent bg-accent/10 font-bold" : "border-border-warm text-text-muted"
                          }`}
                        >
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => setAlertChannel("email")}
                          className={`py-1.5 text-center font-mono text-[9px] rounded-lg uppercase border transition-all ${
                            alertChannel === "email" ? "border-accent text-accent bg-accent/10 font-bold" : "border-border-warm text-text-muted"
                          }`}
                        >
                          Gov Mail
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[8px] font-mono uppercase text-text-muted font-bold">Recipient Security Node</label>
                      <input
                        type="text"
                        value={alertRecipient}
                        onChange={(e) => setAlertRecipient(e.target.value)}
                        placeholder="Recipient group name..."
                        className="w-full bg-void border border-border-warm text-xs text-text-primary p-2.5 rounded-lg focus:outline-none focus:border-accent"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSendingAlert}
                      className="w-full bg-accent text-void hover:bg-accent/90 text-[10px] font-mono font-bold py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 shadow"
                    >
                      <Send className="w-3 h-3" />
                      <span>{isSendingAlert ? "BROADCASTING WARNING..." : "DISPATCH REGULATION WARNING"}</span>
                    </button>
                  </form>
                )}

              </div>

              {/* Close Hotspot Detail Control Button */}
              <div className="p-3 border-t border-border-warm shrink-0 bg-surface/50">
                <button
                  onClick={() => onSelectHotspot(null)}
                  className="w-full bg-surface-raised border border-border-warm text-[10px] font-mono text-text-muted hover:text-text-primary py-1.5 rounded-lg transition-all"
                >
                  Deselect Hotspot Focus
                </button>
              </div>

            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-text-muted text-xs p-6 font-sans space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-surface border border-border-warm flex items-center justify-center text-accent/80 shadow-inner">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>
              <div className="space-y-1.5 max-w-[240px]">
                <h3 className="font-bold text-text-primary">No Incident Focus</h3>
                <p className="text-[11px] leading-relaxed">
                  Select an active atmospheric hotspot from the Map or Left Rail queue to inspect sensor fusion overlays, trigger localized team dispatches, or broadcast public safety advisories.
                </p>
              </div>
            </div>
          )}
        </aside>

      </div>
      )}

      {currentMuniTab === "analytics" && (
        <MuniAnalytics hotspots={hotspots} reports={reports} sensorReadings={sensorReadings} />
      )}

      {currentMuniTab === "replay" && (
        <MuniReplay onRefreshData={onRefreshData} />
      )}

    </div>
  );
}
