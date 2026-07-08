/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, FormEvent } from "react";
import { CitizenReport, Hotspot, AQI_RAMP, getAQILevel, GeoLocation } from "../types";
import { DbService } from "../lib/db";
import { motion, AnimatePresence } from "motion/react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import {
  Flame,
  Factory,
  Car,
  HardHat,
  Cloud,
  Camera,
  MapPin,
  Clock,
  User,
  Activity,
  Send,
  Sparkles,
  CheckCircle,
  Eye,
  LogOut,
  ChevronRight,
  TrendingUp,
  Shield,
  Bell,
  Check,
  RotateCcw,
  Sliders,
  Compass,
  AlertTriangle,
  Locate,
  Upload,
} from "lucide-react";

interface CitizenPortalProps {
  hotspots: Hotspot[];
  reports: CitizenReport[];
  selectedHotspot: Hotspot | null;
  onSelectHotspot: (hotspot: Hotspot | null) => void;
  currentUser: any;
  onLogin: (role: "citizen" | "municipal_official") => void;
  onLogout: () => void;
  onRefreshData: () => void;
  onUpdateUser?: (user: any) => void;
}

// Prominent sectors in Delhi-NCR
const SAMPLE_LOCATIONS = [
  { name: "Sector 52 Metro, Noida", lat: 28.5785, lng: 77.3782, neighborhood: "Noida Sector 52" },
  { name: "Okhla Phase III, Delhi", lat: 28.5352, lng: 77.2831, neighborhood: "Okhla Industrial Area Area III" },
  { name: "Lajpat Nagar Crossing, Delhi", lat: 28.5712, lng: 77.2435, neighborhood: "Lajpat Nagar" },
  { name: "Sector 62 IT Hub, Noida", lat: 28.6251, lng: 77.3725, neighborhood: "Noida Sector 62" },
  { name: "Anand Vihar Junction, Delhi", lat: 28.6472, lng: 77.3151, neighborhood: "Anand Vihar" },
];

const PRESET_MOCK_PHOTOS = [
  {
    id: "garbage",
    title: "Garbage Fire",
    image: "/src/assets/images/garbage_fire_smoke_1783499156120.jpg",
    category: "garbage_fire",
    severity: "high" as const,
    confidence: 0.94,
    description: "Open-air polymer & household solid waste burning.",
  },
  {
    id: "industrial",
    title: "Factory Stack",
    image: "/src/assets/images/industrial_smoke_smog_1783499189245.jpg",
    category: "industrial_smoke",
    severity: "severe" as const,
    confidence: 0.89,
    description: "Dense toxic smelting emissions containing unburnt soot.",
  },
  {
    id: "traffic",
    title: "Traffic Cloud",
    image: "/src/assets/images/traffic_dust_haze_1783499208804.jpg",
    category: "traffic_dust_haze",
    severity: "medium" as const,
    confidence: 0.82,
    description: "Suspended road dust mixed with heavy diesel combustion fumes.",
  },
  {
    id: "construction",
    title: "Construction Haze",
    image: "/src/assets/images/traffic_dust_haze_1783499208804.jpg", // Reuse or stand-in
    category: "construction_dust",
    severity: "high" as const,
    confidence: 0.87,
    description: "Coarse silica powder suspended from high-rise masonry cutting.",
  },
];

export default function CitizenPortal({
  hotspots,
  reports,
  selectedHotspot,
  onSelectHotspot,
  currentUser,
  onLogin,
  onLogout,
  onRefreshData,
  onUpdateUser,
}: CitizenPortalProps) {
  const [activeTab, setActiveTab] = useState<"explore" | "report" | "my-reports" | "alerts">("explore");

  // Step wizard states
  const [reportStep, setReportStep] = useState<1 | 2 | 3>(1);
  const [selectedPhotoPreset, setSelectedPhotoPreset] = useState(PRESET_MOCK_PHOTOS[0]);
  const [gpsCoordinates, setGpsCoordinates] = useState<GeoLocation | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  
  // Custom pinned fallback location in case GPS is denied
  const [fallbackLocation, setFallbackLocation] = useState(SAMPLE_LOCATIONS[0]);

  // Step 2 Confirm States
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiClassification, setAiClassification] = useState<{
    category: string;
    severity: "low" | "medium" | "high" | "severe";
    confidence: number;
    shortDescription: string;
  } | null>(null);
  const [caption, setCaption] = useState("");

  // Step 3 Submission States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReportId, setSubmittedReportId] = useState<string | null>(null);

  // Alerts opt-in states
  const [selectedAlertSector, setSelectedAlertSector] = useState(SAMPLE_LOCATIONS[0].neighborhood);
  const [alertRadiusKm, setAlertRadiusKm] = useState<number>(1);
  const [smsOptIn, setSmsOptIn] = useState(true);
  const [dashboardOptIn, setDashboardOptIn] = useState(true);
  const [alertSaveSuccess, setAlertSaveSuccess] = useState(false);

  // Filter citizen's own reports if logged in
  const userReports = currentUser
    ? reports.filter((r) => r.reporterUid === currentUser.uid)
    : [];

  // Calculate live average AQI dynamically from ground sensors or hotspots
  const liveCitywideAQI = hotspots.length > 0 
    ? Math.round(hotspots.reduce((sum, h) => sum + h.severityScore * 3.5, 0) / hotspots.length)
    : 245;
  const aqiLevel = getAQILevel(liveCitywideAQI);

  // Helper for Category Icons
  const getCategoryIcon = (category: string, className = "w-4 h-4") => {
    switch (category) {
      case "garbage_fire":
        return <Flame className={`${className} text-[#C1440E]`} />;
      case "industrial_smoke":
        return <Factory className={`${className} text-[#8A3FA6]`} />;
      case "traffic_dust_haze":
        return <Car className={`${className} text-[#4FA8D8]`} />;
      case "construction_dust":
        return <HardHat className={`${className} text-[#F0924A]`} />;
      default:
        return <Cloud className={`${className} text-[#8C8375]`} />;
    }
  };

  // Trigger GPS Geolocation
  const handleRequestLocation = () => {
    setIsLocating(true);
    setGpsError(null);

    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported by your browser.");
      setIsLocating(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsCoordinates({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setIsLocating(false);
      },
      (error) => {
        console.warn("Geolocation request failed:", error);
        setGpsError("Location access denied or timed out. Falling back to manual street pin.");
        setGpsCoordinates(null);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  const handleCustomPhotoUpload = (files: FileList | null) => {
    const file = files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Data = reader.result as string;
        setSelectedPhotoPreset({
          id: "custom",
          title: file.name.length > 20 ? file.name.substring(0, 17) + "..." : file.name,
          image: base64Data,
          category: "other",
          severity: "medium" as const,
          confidence: 0.88,
          description: "Citizen uploaded custom photo of atmospheric plume."
        });
      };
      reader.readAsDataURL(file);
    }
  };

  // Step 1 to Step 2 Transition with real Gemini AI classification for custom photos
  const handleProceedToConfirm = async () => {
    setReportStep(2);
    setIsAnalyzing(true);
    setAiClassification(null);

    if (selectedPhotoPreset.id === "custom") {
      try {
        const response = await fetch("/api/classify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            image: selectedPhotoPreset.image,
            name: selectedPhotoPreset.title,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to classify image via server.");
        }

        const data = await response.json();
        setAiClassification({
          category: data.category || "other",
          severity: data.severity || "medium",
          confidence: data.confidence || 0.85,
          shortDescription: data.shortDescription || "Citizen uploaded atmospheric emission plume.",
        });
      } catch (err) {
        console.warn("Real classification failed, falling back to presets:", err);
        setAiClassification({
          category: selectedPhotoPreset.category,
          severity: selectedPhotoPreset.severity,
          confidence: selectedPhotoPreset.confidence,
          shortDescription: selectedPhotoPreset.description,
        });
      } finally {
        setIsAnalyzing(false);
      }
    } else {
      setTimeout(() => {
        // Simulate high-performance optical classification
        setAiClassification({
          category: selectedPhotoPreset.category,
          severity: selectedPhotoPreset.severity,
          confidence: selectedPhotoPreset.confidence,
          shortDescription: selectedPhotoPreset.description,
        });
        setIsAnalyzing(false);
      }, 1500);
    }
  };

  // Submit report flow
  const handlePublishReport = async () => {
    if (!aiClassification) return;
    setIsSubmitting(true);

    const lat = gpsCoordinates ? gpsCoordinates.latitude : fallbackLocation.lat;
    const lng = gpsCoordinates ? gpsCoordinates.longitude : fallbackLocation.lng;

    const reporterUid = currentUser ? currentUser.uid : "anonymous_citizen";
    const reporterName = currentUser ? currentUser.displayName : "Anonymous Citizen";
    const trustWeight = currentUser ? currentUser.trustScore / 100 : 0.70;

    const reportPayload = {
      reporterUid,
      reporterName,
      photoURL: selectedPhotoPreset.image,
      geopoint: { latitude: lat, longitude: lng },
      capturedAt: new Date().toISOString(),
      caption: caption || `Observed ${selectedPhotoPreset.title} contaminant plume.`,
      aiClassification,
      status: "received" as const,
      trustWeight,
    };

    try {
      const result = await DbService.addReport(reportPayload);
      setSubmittedReportId(result.id);
      setReportStep(3);
      onRefreshData();
    } catch (err) {
      console.error("Failed to write report:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Save alerts preferences
  const handleSaveAlerts = async () => {
    if (!currentUser) return;
    setAlertSaveSuccess(false);

    // Build list of subscribed zones
    const existingZones = currentUser.subscribedZones || [];
    const updatedZones = existingZones.includes(selectedAlertSector)
      ? existingZones
      : [...existingZones, selectedAlertSector];

    const updatedProfile = {
      ...currentUser,
      subscribedZones: updatedZones,
    };

    try {
      // Save in Firestore
      await setDoc(doc(db, "users", currentUser.uid), updatedProfile);
      
      // Update local context
      if (onUpdateUser) {
        onUpdateUser(updatedProfile);
      }
      setAlertSaveSuccess(true);
      setTimeout(() => setAlertSaveSuccess(false), 3500);
    } catch (err) {
      console.error("Failed saving subscribed alerts:", err);
      // Fallback local storage update
      const users = JSON.parse(localStorage.getItem("vayu_users") || "[]");
      const matched = users.map((u: any) => u.uid === currentUser.uid ? updatedProfile : u);
      localStorage.setItem("vayu_users", JSON.stringify(matched));
      if (onUpdateUser) {
        onUpdateUser(updatedProfile);
      }
      setAlertSaveSuccess(true);
      setTimeout(() => setAlertSaveSuccess(false), 3500);
    }
  };

  // Forecast line rendering
  const renderForecastChart = (forecast: any[]) => {
    if (!forecast || forecast.length === 0) return null;

    const width = 320;
    const height = 90;
    const padding = 15;
    
    const maxVal = Math.max(...forecast.map((f) => f.predictedAQI), 300);
    const minVal = 0;

    const getX = (index: number) => padding + (index * (width - padding * 2)) / (forecast.length - 1);
    const getY = (val: number) => height - padding - ((val - minVal) * (height - padding * 2)) / (maxVal - minVal);

    let points = "";
    let fillPoints = `${getX(0)},${height - padding} `;

    forecast.forEach((f, idx) => {
      const x = getX(idx);
      const y = getY(f.predictedAQI);
      points += `${x},${y} `;
      fillPoints += `${x},${y} `;
    });

    fillPoints += `${getX(forecast.length - 1)},${height - padding}`;

    return (
      <div className="w-full bg-void rounded-xl p-3 border border-border-warm">
        <div className="flex items-center justify-between mb-2">
          <div className="text-[9px] text-text-muted font-mono flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-accent" /> 24-HOUR LOCAL FORECAST
          </div>
          <span className="text-[9px] font-mono text-accent">Ambient Mixing Trend</span>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-20 overflow-visible">
          <line x1={padding} y1={getY(100)} x2={width - padding} y2={getY(100)} stroke="rgba(242,231,215,0.04)" strokeDasharray="3 3" />
          <line x1={padding} y1={getY(200)} x2={width - padding} y2={getY(200)} stroke="rgba(242,231,215,0.06)" strokeDasharray="3 3" />
          <line x1={padding} y1={getY(300)} x2={width - padding} y2={getY(300)} stroke="rgba(242,231,215,0.08)" strokeDasharray="3 3" />

          <polygon points={fillPoints} fill="url(#chart-glow)" opacity="0.12" />
          <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" />
          <line x1={padding} y1={getY(201)} x2={width - padding} y2={getY(201)} stroke="#F0924A" strokeWidth="1" strokeDasharray="3 3" opacity="0.4" />

          <text x={getX(0)} y={height - 2} fill="#8C8375" fontSize="7" fontFamily="monospace">Now</text>
          <text x={getX(11)} y={height - 2} fill="#8C8375" fontSize="7" fontFamily="monospace">+12h</text>
          <text x={getX(23)} y={height - 2} fill="#8C8375" fontSize="7" fontFamily="monospace">+24h</text>

          <defs>
            <linearGradient id="chart-glow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="100%" stopColor="transparent" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    );
  };

  const [showLiveNearbyMap, setShowLiveNearbyMap] = useState(false);

  // Mini Map Effect
  useEffect(() => {
    if (!showLiveNearbyMap) return;

    const timer = setTimeout(() => {
      const container = document.getElementById("citizen-mini-map");
      if (!container) return;

      const centerLat = gpsCoordinates ? gpsCoordinates.latitude : fallbackLocation.lat;
      const centerLng = gpsCoordinates ? gpsCoordinates.longitude : fallbackLocation.lng;

      const miniMap = L.map(container, {
        center: [centerLat, centerLng],
        zoom: 13,
        zoomControl: false,
        attributionControl: false,
      });

      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        maxZoom: 20,
      }).addTo(miniMap);

      // Add a marker for user's location
      const userIcon = L.divIcon({
        html: `<div class="relative w-4 h-4 bg-accent rounded-full border border-white animate-pulse"></div>`,
        iconSize: [16, 16],
      });
      L.marker([centerLat, centerLng], { icon: userIcon }).addTo(miniMap);

      // Add circle shades for nearby pollution hotspots
      hotspots.forEach((h) => {
        let color = "#5FBF7A"; // Low / Green
        if (h.severityScore > 80) color = "#EF4444"; // Severe / Red
        else if (h.severityScore > 50) color = "#F97316"; // High / Orange
        else if (h.severityScore > 30) color = "#EAB308"; // Moderate / Yellow

        L.circle([h.center.latitude, h.center.longitude], {
          color: color,
          fillColor: color,
          fillOpacity: 0.25,
          radius: h.radiusMeters,
          stroke: true,
          weight: 1.5,
        }).addTo(miniMap).bindTooltip(`AQI: ${Math.round(h.severityScore * 3.5)} (${h.primaryCategory.replace("_", " ")})`);
      });

      miniMap.setView([centerLat, centerLng], 13);
    }, 100);

    return () => clearTimeout(timer);
  }, [showLiveNearbyMap, gpsCoordinates, fallbackLocation, hotspots]);

  return (
    <div className="flex flex-col h-full bg-void font-sans select-text overflow-hidden">
      
      {/* PUBLIC PORTAL BRAND TAB HEADER */}
      <div className="p-4 border-b border-border-warm bg-surface/90 backdrop-blur-md flex items-center justify-between z-10 shrink-0">
        <div>
          <span className="text-[10px] text-accent font-mono tracking-widest font-bold uppercase flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-accent animate-ping" /> Citizen Air Lens
          </span>
          <h1 className="text-base font-bold text-text-primary tracking-tight">LocalLungs Public</h1>
        </div>

        {/* MOCK AUTH LOGIN/LOGOUT PORT */}
        {currentUser ? (
          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="text-xs font-semibold text-text-primary">{currentUser.displayName}</div>
              <div className="text-[9px] font-mono text-text-muted">
                Trust Rank: {currentUser.trustScore >= 80 ? "Trusted" : "Advocate"} ({currentUser.trustScore})
              </div>
            </div>
            <button
              id="logout-button-citizen"
              onClick={onLogout}
              className="p-1.5 rounded-lg bg-surface-raised border border-border-warm text-text-muted hover:text-text-primary transition-all"
              title="Disconnect Citizen Session"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            id="login-button-citizen"
            onClick={() => onLogin("citizen")}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent/10 border border-accent/20 hover:bg-accent/25 text-accent font-semibold text-xs rounded-full transition-all shadow-md"
          >
            <User className="w-3.5 h-3.5" />
            <span>Sign in with Firebase</span>
          </button>
        )}
      </div>

      {/* COMPACT NAVIGATION TAB BAR */}
      <nav className="grid grid-cols-4 border-b border-border-warm bg-surface/30 shrink-0 z-10">
        <button
          id="tab-btn-explore"
          onClick={() => { setActiveTab("explore"); onSelectHotspot(null); }}
          className={`py-2.5 text-center text-[11px] font-bold tracking-tight border-b-2 transition-all ${
            activeTab === "explore"
              ? "border-accent text-accent bg-surface-raised/30"
              : "border-transparent text-text-muted hover:text-text-primary"
          }`}
        >
          Explore Live
        </button>
        <button
          id="tab-btn-report"
          onClick={() => {
            setActiveTab("report");
            if (reportStep === 3) setReportStep(1); // reset if previously submitted
          }}
          className={`py-2.5 text-center text-[11px] font-bold tracking-tight border-b-2 transition-all ${
            activeTab === "report"
              ? "border-accent text-accent bg-surface-raised/30"
              : "border-transparent text-text-muted hover:text-text-primary"
          }`}
        >
          Report Flow
        </button>
        <button
          id="tab-btn-my-reports"
          onClick={() => setActiveTab("my-reports")}
          className={`py-2.5 text-center text-[11px] font-bold tracking-tight border-b-2 transition-all ${
            activeTab === "my-reports"
              ? "border-accent text-accent bg-surface-raised/30"
              : "border-transparent text-text-muted hover:text-text-primary"
          }`}
        >
          My Reports
        </button>
        <button
          id="tab-btn-alerts"
          onClick={() => setActiveTab("alerts")}
          className={`py-2.5 text-center text-[11px] font-bold tracking-tight border-b-2 transition-all ${
            activeTab === "alerts"
              ? "border-accent text-accent bg-surface-raised/30"
              : "border-transparent text-text-muted hover:text-text-primary"
          }`}
        >
          Air Alerts
        </button>
      </nav>

      {/* CORE EXPERIENCE STAGE */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        
        {/* TAB 1: EXPLORE / PUBLIC LIVE MAP FEED */}
        {activeTab === "explore" && (
          <div className="space-y-4">
            
            {/* 1. ATMOSPHERIC LANDING HERO (Only if no hotspot is selected) */}
            {!selectedHotspot && (
              <div className="relative overflow-hidden rounded-2xl border border-border-warm p-6 animate-haze-drift shadow-2xl text-center space-y-4">
                <div className="absolute inset-0 bg-void/50 backdrop-blur-[1px] pointer-events-none" />
                
                <div className="relative z-10 space-y-3">
                  <span className="text-[10px] text-text-muted font-mono uppercase tracking-[0.2em] font-bold">
                    Delhi NCR Citywide Air Index
                  </span>
                  
                  <div className="flex items-center justify-center gap-3">
                    <span 
                      className="text-8xl font-black font-mono tracking-tighter"
                      style={{ 
                        color: aqiLevel.color,
                        textShadow: `0 0 20px ${aqiLevel.color}40`
                      }}
                    >
                      {liveCitywideAQI}
                    </span>
                    <div className="text-left">
                      <span className="text-xs font-mono font-bold uppercase px-2 py-0.5 rounded bg-surface/80 border border-border-warm" style={{ color: aqiLevel.color }}>
                        {aqiLevel.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-center justify-center gap-3 pt-2">
                    <div className="flex items-center justify-center gap-3">
                      <button
                        id="hero-report-btn"
                        onClick={() => {
                          if (!currentUser) {
                            onLogin("citizen");
                          } else {
                            setActiveTab("report");
                            setReportStep(1);
                          }
                        }}
                        className="px-4 py-2 bg-accent hover:brightness-110 text-void font-bold text-xs rounded-xl uppercase tracking-widest transition-all shadow-lg flex items-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Report</span>
                      </button>
                      <button
                        id="hero-map-btn"
                        onClick={() => {
                          setShowLiveNearbyMap(!showLiveNearbyMap);
                        }}
                        className={`px-4 py-2 hover:bg-surface-raised border border-border-warm font-bold text-xs rounded-xl uppercase tracking-widest transition-all flex items-center gap-1.5 ${
                          showLiveNearbyMap ? "bg-accent/20 border-accent text-accent" : "bg-surface text-text-primary"
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Live Map</span>
                      </button>
                    </div>

                    {showLiveNearbyMap && (
                      <div className="w-full mt-4 border border-border-warm rounded-xl overflow-hidden bg-void p-3 space-y-2 text-left animate-fade-in">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[10px] text-accent font-mono uppercase font-bold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-ping" /> Nearby Pollution Heatmap
                          </span>
                          <span className="text-[9px] text-text-muted font-mono uppercase">
                            Location: {gpsCoordinates ? "GPS Verified" : fallbackLocation.name.split(",")[0]}
                          </span>
                        </div>
                        <div className="relative aspect-video w-full rounded-lg overflow-hidden border border-border-warm/60">
                          <div id="citizen-mini-map" className="w-full h-full" style={{ minHeight: "185px" }} />
                        </div>
                        
                        {/* Scale / Legend for shades */}
                        <div className="flex items-center justify-between px-1 pt-1 text-[9px] font-mono text-text-muted border-t border-border-warm/30">
                          <div className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded bg-[#5FBF7A]" />
                            <span>Low</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded bg-[#EAB308]" />
                            <span>Moderate</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded bg-[#F97316]" />
                            <span>High</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded bg-[#EF4444] animate-pulse" />
                            <span>Severe</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 2. LIVE SECTOR SELECTION VIEW PANEL */}
            {selectedHotspot ? (
              // PUBLIC DETAIL CARD - NO EVIDENCE FILES, NO CONTROLS
              <div className="p-4 bg-surface rounded-2xl border border-border-warm space-y-4 shadow-2xl animate-fade-in relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-accent/5 to-transparent pointer-events-none rounded-full" />
                
                <div className="flex items-start justify-between border-b border-border-warm pb-3 relative z-10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-void border border-border-warm flex items-center justify-center">
                      {getCategoryIcon(selectedHotspot.primaryCategory, "w-6 h-6")}
                    </div>
                    <div>
                      <span className="text-[9px] bg-accent/15 border border-accent/20 text-accent font-mono px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">
                        Verified Air Hotspot
                      </span>
                      <h2 className="text-base font-bold text-text-primary mt-1 capitalize leading-tight">
                        {selectedHotspot.primaryCategory.replace("_", " ")}
                      </h2>
                    </div>
                  </div>

                  <button
                    id="close-hotspot-panel"
                    onClick={() => onSelectHotspot(null)}
                    className="p-1 rounded-md hover:bg-surface-raised text-text-muted hover:text-text-primary transition-colors font-mono text-xs"
                  >
                    [x]
                  </button>
                </div>

                {/* VISUAL AQI / SEVERITY TELEMETRY */}
                <div className="grid grid-cols-2 gap-3 bg-void p-3 rounded-xl border border-border-warm">
                  <div>
                    <span className="text-[9px] font-mono text-text-muted uppercase">Atmosphere Severity</span>
                    <div className="text-xl font-extrabold font-mono text-red-400 mt-0.5">
                      {selectedHotspot.severityScore}%
                    </div>
                  </div>
                  <div>
                    <span className="text-[9px] font-mono text-text-muted uppercase">Last Verified</span>
                    <div className="text-xs font-medium text-text-primary flex items-center gap-1 mt-1 font-mono">
                      <Clock className="w-3.5 h-3.5 text-accent animate-pulse" />
                      <span>14 minutes ago</span>
                    </div>
                  </div>
                </div>

                {/* PLAIN LANGUAGE PUBLIC BRIEFING */}
                <div className="space-y-1.5">
                  <span className="text-[9px] font-mono text-text-muted uppercase tracking-wider block">
                    Citizen Advisory Briefing
                  </span>
                  <p className="text-xs text-text-primary leading-relaxed bg-surface-raised p-3 rounded-xl border border-border-warm/50">
                    {selectedHotspot.plainLanguageBriefing}
                  </p>
                </div>

                {/* 24H GRAPH */}
                {renderForecastChart(selectedHotspot.forecast24h)}

                {/* HELPFUL PUBLIC WARNINGS & ACTIONS */}
                <div className="p-3 bg-accent/5 border border-accent/10 rounded-xl space-y-1.5">
                  <span className="text-[9px] font-mono text-accent uppercase font-bold flex items-center gap-1">
                    <Shield className="w-3.5 h-3.5" /> Environmental Warning
                  </span>
                  <p className="text-[11px] text-text-primary leading-normal">
                    Air quality in this downwind radius is highly compromised. We advise residents to wear high-efficiency N95 masks, run indoor air purifiers, and keep windows sealed. Municipal sweepers have been alerted.
                  </p>
                </div>
              </div>
            ) : (
              // BROWSE POPULAR INCIDENT FEEDS
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <h2 className="text-xs font-bold text-text-muted uppercase tracking-wider">
                    Neighborhood Telemetry Hub ({hotspots.length})
                  </h2>
                  <span className="text-[9px] font-mono text-accent animate-pulse flex items-center gap-1 uppercase font-bold">
                    <Activity className="w-3 h-3" /> Live Tracking Active
                  </span>
                </div>

                <div className="space-y-2">
                  {hotspots.map((h) => {
                    const sevColor = h.severityScore > 75 ? "#E15252" : h.severityScore > 50 ? "#F0924A" : "#E8C547";

                    return (
                      <div
                        key={h.id}
                        onClick={() => onSelectHotspot(h)}
                        className="p-3.5 bg-surface hover:bg-surface-raised border border-border-warm hover:border-accent/20 rounded-xl transition-all duration-200 cursor-pointer flex justify-between items-center group shadow-md"
                      >
                        <div className="space-y-1 flex-1 pr-4">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ 
                                backgroundColor: sevColor, 
                                boxShadow: `0 0 10px ${sevColor}` 
                              }}
                            />
                            <h3 className="text-xs font-bold text-text-primary capitalize tracking-tight flex items-center gap-1.5">
                              {h.primaryCategory.replace("_", " ")}
                            </h3>
                          </div>
                          <p className="text-[11px] text-text-muted line-clamp-1">
                            {h.plainLanguageBriefing}
                          </p>
                          <div className="flex items-center gap-3 text-[9px] font-mono text-text-muted pt-1">
                            <span>SEV: <span className="text-text-primary font-bold">{h.severityScore}%</span></span>
                            <span>VERIFIED: <span className="text-accent font-bold">100%</span></span>
                            <span className="flex items-center gap-0.5"><Clock className="w-2.5 h-2.5" /> 14m ago</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 text-[10px] font-mono text-text-muted group-hover:text-accent transition-colors">
                          <span>View</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REPORT FLOW - 3 STEPS MOBILE-WIDTH COMPACT CARD */}
        {activeTab === "report" && (
          <div className="max-w-md mx-auto">
            {!currentUser ? (
              <div className="p-6 bg-surface rounded-2xl border border-border-warm text-center space-y-4 shadow-xl">
                <Camera className="w-12 h-12 text-text-muted mx-auto" />
                <h2 className="text-sm font-bold text-text-primary uppercase tracking-wider">Authentication Required</h2>
                <p className="text-xs text-text-muted leading-relaxed">
                  Help map Delhi's atmospheric gaps. Create or log in to a citizen portal account to upload photo evidence for AI-assisted classification.
                </p>
                <button
                  id="report-login-btn"
                  onClick={() => onLogin("citizen")}
                  className="w-full py-2.5 bg-accent hover:brightness-110 text-white font-bold text-xs rounded-xl uppercase tracking-widest transition-all"
                >
                  Connect Firebase Account
                </button>
              </div>
            ) : (
              <div className="bg-surface rounded-2xl border border-border-warm p-5 space-y-5 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-void" />
                
                {/* STEP PROGRESS INDICATOR */}
                <div className="flex items-center justify-between border-b border-border-warm pb-4 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-text-muted font-mono uppercase font-bold tracking-wider">Report Incident</span>
                  </div>
                  <div className="flex items-center gap-1 font-mono text-xs">
                    <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold ${
                      reportStep === 1 ? "bg-accent text-void font-extrabold" : "bg-surface-raised text-text-muted"
                    }`}>1</span>
                    <span className="w-4 h-[1px] bg-border-warm" />
                    <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold ${
                      reportStep === 2 ? "bg-accent text-void font-extrabold" : "bg-surface-raised text-text-muted"
                    }`}>2</span>
                    <span className="w-4 h-[1px] bg-border-warm" />
                    <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold ${
                      reportStep === 3 ? "bg-green-400 text-void font-extrabold" : "bg-surface-raised text-text-muted"
                    }`}>3</span>
                  </div>
                </div>

                {/* STEP 1: CAPTURE PHOTO & GPS BLOCK */}
                {reportStep === 1 && (
                  <div className="space-y-4 animate-fade-in">
                    
                    {/* CAMERA PICKER PRESETS */}
                    <div className="space-y-2">
                      <label className="text-[9px] font-mono text-text-muted uppercase tracking-wider block">
                        Step 1: Capture / Select Evidence Photo
                      </label>
                      
                      <div 
                        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleCustomPhotoUpload(e.dataTransfer.files); }}
                        onClick={() => document.getElementById("device-file-input")?.click()}
                        className={`relative aspect-video w-full rounded-xl overflow-hidden border cursor-pointer bg-void flex flex-col items-center justify-center transition-all ${
                          isDragging ? "border-accent bg-accent/5 ring-2 ring-accent/30" : "border-border-warm hover:border-accent/40"
                        }`}
                        title="Drag and drop an image here or click to select from your device"
                      >
                        <img 
                          src={selectedPhotoPreset.image} 
                          alt="Captured Plume" 
                          className="absolute inset-0 w-full h-full object-cover opacity-70"
                        />
                        <div className="absolute inset-0 border-[12px] border-void/30 pointer-events-none" />
                        
                        {/* CAMERA RETICLE OVERLAY */}
                        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between px-8 opacity-45">
                          <div className="w-4 h-4 border-t-2 border-l-2 border-accent" />
                          <div className="w-4 h-4 border-t-2 border-r-2 border-accent" />
                        </div>
                        <div className="absolute inset-x-0 bottom-1/2 translate-y-1/2 flex justify-between px-8 opacity-45">
                          <div className="w-4 h-4 border-b-2 border-l-2 border-accent" />
                          <div className="w-4 h-4 border-b-2 border-r-2 border-accent" />
                        </div>

                        {isDragging && (
                          <div className="absolute inset-0 bg-void/80 backdrop-blur-sm flex flex-col items-center justify-center gap-2 z-10 text-accent font-bold text-xs animate-pulse">
                            <Upload className="w-8 h-8" />
                            <span>Drop Photo Here!</span>
                          </div>
                        )}

                        <div className="absolute bottom-3 left-3 bg-void/80 px-2.5 py-1 rounded-md text-[9px] font-mono text-accent border border-border-warm backdrop-blur-md flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                          <span>SHUTTER ACTIVE: {selectedPhotoPreset.title.toUpperCase()}</span>
                        </div>

                        <div className="absolute top-3 right-3 bg-void/80 p-1.5 rounded-full text-[9px] text-text-muted hover:text-accent border border-border-warm backdrop-blur-md transition-colors" title="Upload from Device">
                          <Upload className="w-3.5 h-3.5" />
                        </div>
                      </div>

                      <input
                        id="device-file-input"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleCustomPhotoUpload(e.target.files)}
                      />

                      {/* PICKER ROW */}
                      <div className="grid grid-cols-4 gap-1.5">
                        {PRESET_MOCK_PHOTOS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setSelectedPhotoPreset(preset)}
                            className={`p-1.5 rounded-lg border text-center transition-all ${
                              selectedPhotoPreset.id === preset.id
                                ? "bg-accent/15 border-accent text-accent font-bold"
                                : "bg-void border-border-warm text-text-muted text-[10px]"
                            }`}
                          >
                            <div className="text-[10px] truncate leading-tight">{preset.title}</div>
                          </button>
                        ))}
                      </div>
                      <div className="text-center pt-2">
                        <button
                          type="button"
                          onClick={() => document.getElementById("device-file-input")?.click()}
                          className="text-[11px] text-accent/80 hover:text-accent font-medium underline underline-offset-2 transition-colors"
                        >
                          Or click here to upload photo from your device
                        </button>
                      </div>
                    </div>

                    {/* GEOLOCATION BLOCK */}
                    <div className="space-y-2 pt-2 border-t border-border-warm/40">
                      <div className="flex items-start justify-between">
                        <div>
                          <label className="text-[9px] font-mono text-text-muted uppercase tracking-wider block">
                            Incident Location
                          </label>
                          <p className="text-[10px] text-text-muted italic mt-0.5">
                            "So we can pin this to the right street"
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleRequestLocation}
                          disabled={isLocating}
                          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-accent/10 border border-accent/20 text-accent font-bold text-xs flex-1 hover:bg-accent/15 transition-all"
                        >
                          <Locate className="w-3.5 h-3.5" />
                          <span>{isLocating ? "Detecting..." : "Auto-Detect GPS"}</span>
                        </button>

                        <select
                          value={fallbackLocation.name}
                          onChange={(e) => {
                            const l = SAMPLE_LOCATIONS.find((loc) => loc.name === e.target.value);
                            if (l) setFallbackLocation(l);
                          }}
                          className="bg-void border border-border-warm rounded-xl text-xs text-text-primary p-2 focus:outline-none focus:border-accent w-1/2"
                        >
                          {SAMPLE_LOCATIONS.map((loc) => (
                            <option key={loc.name} value={loc.name}>{loc.name.split(",")[0]}</option>
                          ))}
                        </select>
                      </div>

                      {/* DISPLAY COORDINATES */}
                      {gpsCoordinates ? (
                        <div className="p-2.5 bg-green-500/10 border border-green-500/20 rounded-xl text-[10px] font-mono text-green-400 flex items-center gap-2">
                          <Check className="w-3.5 h-3.5" />
                          <span>GPS Locked: {gpsCoordinates.latitude.toFixed(5)}°N, {gpsCoordinates.longitude.toFixed(5)}°E</span>
                        </div>
                      ) : gpsError ? (
                        <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[10px] font-sans text-amber-400">
                          {gpsError}
                        </div>
                      ) : (
                        <div className="p-2.5 bg-void border border-border-warm rounded-xl text-[10px] font-mono text-text-muted">
                          Manual Fallback Pin: {fallbackLocation.name} ({fallbackLocation.lat.toFixed(4)}°N, {fallbackLocation.lng.toFixed(4)}°E)
                        </div>
                      )}
                    </div>

                    {/* PROGRESS TRIGGER */}
                    <button
                      type="button"
                      onClick={handleProceedToConfirm}
                      className="w-full py-2.5 bg-accent hover:brightness-110 text-void font-bold text-xs rounded-xl uppercase tracking-widest transition-all mt-4"
                    >
                      Proceed to AI Analysis
                    </button>
                  </div>
                )}

                {/* STEP 2: CONFIRM CLASSIFICATION & CAPTION */}
                {reportStep === 2 && (
                  <div className="space-y-4 animate-fade-in">
                    
                    {/* SKELETON SHIMMER COMPONENT FOR IMAGE ANALYSIS */}
                    {isAnalyzing ? (
                      <div className="space-y-4 animate-pulse">
                        <div className="flex justify-between items-center pb-1 border-b border-border-warm/40">
                          <div className="h-4 w-1/2 rounded bg-[#1D1812] skeleton-shimmer" />
                        </div>
                        
                        {/* Shimmer for Category label and chips */}
                        <div className="space-y-2">
                          <div className="h-3 w-1/4 rounded bg-[#1D1812] skeleton-shimmer" />
                          <div className="flex gap-2">
                            <div className="h-7 w-20 rounded-lg bg-[#1D1812] skeleton-shimmer" />
                            <div className="h-7 w-24 rounded-lg bg-[#1D1812] skeleton-shimmer" />
                            <div className="h-7 w-20 rounded-lg bg-[#1D1812] skeleton-shimmer" />
                          </div>
                        </div>

                        {/* Shimmer for Severity label and chips */}
                        <div className="space-y-2">
                          <div className="h-3 w-1/4 rounded bg-[#1D1812] skeleton-shimmer" />
                          <div className="flex gap-2">
                            <div className="h-7 w-12 rounded-lg bg-[#1D1812] skeleton-shimmer" />
                            <div className="h-7 w-16 rounded-lg bg-[#1D1812] skeleton-shimmer" />
                            <div className="h-7 w-14 rounded-lg bg-[#1D1812] skeleton-shimmer" />
                          </div>
                        </div>

                        {/* Shimmer for Confidence metric */}
                        <div className="h-9 w-full rounded-xl bg-[#1D1812] skeleton-shimmer" />

                        {/* Shimmer for Text Area */}
                        <div className="space-y-2">
                          <div className="h-3 w-1/3 rounded bg-[#1D1812] skeleton-shimmer" />
                          <div className="h-16 w-full rounded-xl bg-[#1D1812] skeleton-shimmer" />
                        </div>

                        {/* Shimmer for Action Buttons */}
                        <div className="grid grid-cols-2 gap-3 pt-2">
                          <div className="h-10 rounded-xl bg-[#1D1812] skeleton-shimmer" />
                          <div className="h-10 rounded-xl bg-[#1D1812] skeleton-shimmer" />
                        </div>
                      </div>
                    ) : aiClassification ? (
                      <div className="space-y-4">
                        <div className="text-xs font-mono text-accent font-bold uppercase tracking-wider pb-1 border-b border-border-warm/40">
                          Step 2: AI Verification & Description
                        </div>

                        {/* EDITABLE CATEGORY CHIPS */}
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-mono text-text-muted uppercase">Contaminant Class</label>
                          <div className="flex flex-wrap gap-1.5">
                            {["garbage_fire", "industrial_smoke", "traffic_dust_haze", "construction_dust", "other"].map((cat) => (
                              <button
                                type="button"
                                key={cat}
                                onClick={() => setAiClassification({
                                  ...aiClassification,
                                  category: cat,
                                  shortDescription: `Citizen corrected class: ${cat.replace("_", " ")}`
                                })}
                                className={`px-2 py-1 text-[10px] rounded-lg border font-medium flex items-center gap-1 capitalize transition-all ${
                                  aiClassification.category === cat
                                    ? "bg-accent/20 border-accent text-accent"
                                    : "bg-void border-border-warm text-text-muted hover:text-text-primary"
                                }`}
                              >
                                {getCategoryIcon(cat, "w-3 h-3")}
                                <span>{cat.replace("_", " ")}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* EDITABLE SEVERITY CHIPS */}
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-mono text-text-muted uppercase">Estimated Severity</label>
                          <div className="flex flex-wrap gap-1.5">
                            {["low", "medium", "high", "severe"].map((sev) => {
                              const colors = {
                                low: "border-green-500 text-green-400 bg-green-500/10",
                                medium: "border-amber-500 text-amber-400 bg-amber-500/10",
                                high: "border-orange-500 text-orange-400 bg-orange-500/10",
                                severe: "border-red-500 text-red-400 bg-red-500/10",
                              };
                              const isActive = aiClassification.severity === sev;

                              return (
                                <button
                                  type="button"
                                  key={sev}
                                  onClick={() => setAiClassification({
                                    ...aiClassification,
                                    severity: sev as any,
                                  })}
                                  className={`px-3 py-1 text-[10px] font-bold rounded-lg border capitalize transition-all ${
                                    isActive
                                      ? colors[sev as keyof typeof colors]
                                      : "bg-void border-border-warm text-text-muted hover:text-text-primary"
                                  }`}
                                >
                                  {sev}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* AI CONFIDENCE READOUT */}
                        <div className="p-2.5 bg-void border border-border-warm rounded-xl flex justify-between items-center text-[10px] font-mono text-text-muted">
                          <span>Aerosol Optical Density Confidence:</span>
                          <span className="text-accent font-bold">{Math.round(aiClassification.confidence * 100)}% Match</span>
                        </div>

                        {/* CAPTION TEXT AREA WITH LIMIT COUNTER */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <label className="text-[9px] font-mono text-text-muted uppercase">Brief Observation Caption</label>
                            <span className="text-[9px] font-mono text-text-muted">{120 - caption.length} Left</span>
                          </div>
                          <textarea
                            maxLength={120}
                            rows={2}
                            value={caption}
                            onChange={(e) => setCaption(e.target.value)}
                            placeholder="e.g. Heavy black plastic fumes drifting near metro street crossing..."
                            className="w-full bg-void border border-border-warm rounded-xl text-xs text-text-primary p-2.5 focus:outline-none focus:border-accent resize-none"
                            required
                          />
                        </div>

                        {/* ACTIONS */}
                        <div className="grid grid-cols-2 gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() => setReportStep(1)}
                            className="py-2.5 bg-void hover:bg-surface-raised border border-border-warm text-text-primary font-bold text-xs rounded-xl uppercase tracking-widest transition-all"
                          >
                            ← Back
                          </button>
                          <button
                            type="button"
                            onClick={handlePublishReport}
                            disabled={isSubmitting}
                            className="py-2.5 bg-accent hover:brightness-110 text-void font-bold text-xs rounded-xl uppercase tracking-widest transition-all flex items-center justify-center gap-1.5"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{isSubmitting ? "Submitting..." : "Publish Report"}</span>
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}

                {/* STEP 3: SUBMIT SUCCESS TICKET */}
                {reportStep === 3 && (
                  <div className="text-center space-y-4 animate-fade-in py-2">
                    
                    {/* PULSING SUCCESS CHECKMARK */}
                    <div className="w-14 h-14 bg-green-500/10 border-2 border-green-500/40 rounded-full flex items-center justify-center mx-auto relative animate-bounce">
                      <div className="absolute inset-0 rounded-full bg-green-400/10 animate-ping" />
                      <CheckCircle className="w-7 h-7 text-green-400" />
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Report Authenticated</h3>
                      <p className="text-xs text-text-muted max-w-xs mx-auto leading-relaxed pt-1">
                        Report received. You just helped your city breathe a little easier — we're cross-checking it against satellite and sensor data now.
                      </p>
                    </div>

                    {/* COORDINATE TICKET SCHEMATIC */}
                    <div className="p-3 bg-void border border-border-warm rounded-xl text-left space-y-2">
                      <span className="text-[8px] font-mono text-accent uppercase font-bold tracking-widest block border-b border-border-warm pb-1">
                        ATMOSPHERIC INCIDENT DISPATCH TICKET
                      </span>
                      <div className="flex gap-3">
                        <div className="w-12 h-12 rounded-lg overflow-hidden border border-border-warm shrink-0 relative">
                          <img src={selectedPhotoPreset.image} className="w-full h-full object-cover" />
                        </div>
                        <div className="text-[10px] font-mono space-y-0.5 text-text-muted">
                          <div>TICKET ID: <span className="text-text-primary font-bold">{submittedReportId?.toUpperCase() || "PENDING"}</span></div>
                          <div>CLASS: <span className="text-accent font-bold uppercase">{selectedPhotoPreset.title}</span></div>
                          <div>LOCATION: <span className="text-text-primary">
                            {gpsCoordinates 
                              ? `${gpsCoordinates.latitude.toFixed(4)}°N, ${gpsCoordinates.longitude.toFixed(4)}°E` 
                              : `${fallbackLocation.lat.toFixed(4)}°N, ${fallbackLocation.lng.toFixed(4)}°E`
                            }
                          </span></div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReportStep(1);
                          setCaption("");
                        }}
                        className="py-2.5 bg-void hover:bg-surface-raised border border-border-warm text-text-primary font-bold text-xs rounded-xl uppercase tracking-widest transition-all"
                      >
                        Report New
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("my-reports");
                        }}
                        className="py-2.5 bg-accent hover:brightness-110 text-void font-bold text-xs rounded-xl uppercase tracking-widest transition-all"
                      >
                        My Submissions
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MY SUBMISSIONS (User history & Positively Framed Reporter Badge) */}
        {activeTab === "my-reports" && (
          <div className="space-y-4">
            {!currentUser ? (
              <div className="p-6 bg-surface rounded-2xl border border-border-warm text-center space-y-4 shadow-xl">
                <Clock className="w-12 h-12 text-text-muted mx-auto" />
                <h2 className="text-sm font-bold text-text-primary uppercase tracking-wider">Access Gated</h2>
                <p className="text-xs text-text-muted leading-relaxed">
                  Connect your citizen account to track verification states, verify AI optical analysis credits, and claim rewards for verified reports.
                </p>
                <button
                  id="submissions-login-btn"
                  onClick={() => onLogin("citizen")}
                  className="w-full py-2.5 bg-accent hover:brightness-110 text-white font-bold text-xs rounded-xl uppercase tracking-widest transition-all"
                >
                  Connect Firebase Account
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                
                {/* POSITIVELY FRAMED REPORTER BADGE */}
                {currentUser.trustScore >= 80 ? (
                  <div className="p-4 bg-gradient-to-br from-amber-500/10 via-[#26201A] to-amber-500/5 border border-amber-500/30 rounded-2xl shadow-xl flex items-center gap-3.5 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full pointer-events-none filter blur-xl" />
                    <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                      <Sparkles className="w-6 h-6 animate-pulse" />
                    </div>
                    <div>
                      <span className="text-[8px] bg-amber-400 text-void px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider">
                        ✓ Verified Trusted Reporter
                      </span>
                      <h2 className="text-xs font-bold text-text-primary mt-1">Air Guardian Priority status</h2>
                      <p className="text-[10px] text-text-muted leading-normal mt-0.5">
                        Your reports are processed with high-trust priority thanks to your reliable history of accurate air quality submissions.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-gradient-to-br from-accent/10 via-[#26201A] to-accent/5 border border-accent/30 rounded-2xl shadow-xl flex items-center gap-3.5 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-accent/5 rounded-full pointer-events-none filter blur-xl" />
                    <div className="w-11 h-11 rounded-xl bg-accent/10 border border-accent/30 flex items-center justify-center text-accent shrink-0">
                      <Shield className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[8px] bg-accent text-void px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider">
                        Citizen Air Quality Advocate
                      </span>
                      <h2 className="text-xs font-bold text-text-primary mt-1">Delhi Telemetry Partner</h2>
                      <p className="text-[10px] text-text-muted leading-normal mt-0.5">
                        You are an active contributor to citywide clean-air monitoring. Keep reporting to build priority validation status!
                      </p>
                    </div>
                  </div>
                )}

                {/* USER REPORTS HISTORY LIST */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider">
                    My Incident Reports ({userReports.length})
                  </h3>

                  {userReports.length === 0 ? (
                    <div className="p-8 bg-surface rounded-2xl border border-border-warm text-center text-text-muted text-xs leading-relaxed">
                      You haven't reported any clean air gaps yet. Tap the <strong>"Report Flow"</strong> tab to make your first atmospheric photo dispatch.
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {userReports.map((r) => {
                        const colors = {
                          received: "bg-blue-500/10 text-blue-400 border-blue-500/20",
                          clustered: "bg-amber-500/10 text-amber-400 border-amber-500/20",
                          actioned: "bg-green-500/10 text-green-400 border-green-500/20",
                        };

                        return (
                          <div key={r.id} className="p-3.5 bg-surface border border-border-warm rounded-2xl space-y-3 shadow-md relative">
                            <div className="flex justify-between items-start">
                              <div className="flex gap-2.5">
                                <div className="w-10 h-10 rounded-lg overflow-hidden border border-border-warm shrink-0">
                                  <img src={r.photoURL} className="w-full h-full object-cover" />
                                </div>
                                <div>
                                  <div className="text-xs font-bold text-text-primary capitalize leading-tight">
                                    {r.aiClassification.category.replace("_", " ")}
                                  </div>
                                  <span className="text-[8px] font-mono text-text-muted block mt-0.5">
                                    REF ID: {r.id.toUpperCase()}
                                  </span>
                                </div>
                              </div>

                              <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${colors[r.status]}`}>
                                {r.status.toUpperCase()}
                              </span>
                            </div>

                            <p className="text-xs text-text-primary leading-normal italic bg-void p-2 rounded-xl">
                              "{r.caption}"
                            </p>

                            <div className="flex justify-between items-center text-[9px] font-mono text-text-muted pt-2 border-t border-border-warm/40">
                              <span>Verified Trust Weight: {r.trustWeight}</span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5 text-accent" /> Just now
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ALERTS OPT-IN & NEIGHBORHOOD DRAWING PERIMETERS */}
        {activeTab === "alerts" && (
          <div className="space-y-4 max-w-md mx-auto">
            {!currentUser ? (
              <div className="p-6 bg-surface rounded-2xl border border-border-warm text-center space-y-4 shadow-xl">
                <Bell className="w-12 h-12 text-text-muted mx-auto" />
                <h2 className="text-sm font-bold text-text-primary uppercase tracking-wider">Authentication Required</h2>
                <p className="text-xs text-text-muted leading-relaxed">
                  Protect your household. Log in as a citizen to draw clean air alarm boundaries and configure SMS notifications for your sector.
                </p>
                <button
                  id="alerts-login-btn"
                  onClick={() => onLogin("citizen")}
                  className="w-full py-2.5 bg-accent hover:brightness-110 text-white font-bold text-xs rounded-xl uppercase tracking-widest transition-all"
                >
                  Connect Firebase Account
                </button>
              </div>
            ) : (
              <div className="bg-surface rounded-2xl border border-border-warm p-5 space-y-5 shadow-2xl relative">
                
                <div className="flex items-center gap-2 border-b border-border-warm pb-3">
                  <Bell className="w-5 h-5 text-accent animate-pulse" />
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-text-primary">Real-time Perimeter Alerts</h2>
                    <p className="text-[10px] text-text-muted">Configure SMS alarms for aerosol breaches in your sector</p>
                  </div>
                </div>

                {alertSaveSuccess && (
                  <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-xs flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    <span>Perimeter updated! Subscribed to live telemetry alerts for {selectedAlertSector}.</span>
                  </div>
                )}

                {/* DRAW NEIGHBORHOOD PERIMETER SELECTOR */}
                <div className="space-y-3">
                  <div>
                    <label className="text-[9px] font-mono text-text-muted uppercase">Select Alarm focal point</label>
                    <select
                      value={selectedAlertSector}
                      onChange={(e) => setSelectedAlertSector(e.target.value)}
                      className="w-full bg-void border border-border-warm rounded-xl text-xs text-text-primary p-2.5 focus:outline-none focus:border-accent mt-1"
                    >
                      {SAMPLE_LOCATIONS.map((loc) => (
                        <option key={loc.name} value={loc.neighborhood}>{loc.neighborhood}</option>
                      ))}
                    </select>
                  </div>

                  {/* ALARM RADIUS SLIDER */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-[9px] font-mono text-text-muted">
                      <span>ALARM TRIGGER PERIMETER</span>
                      <span className="text-accent font-bold">{alertRadiusKm} Kilometer Radius</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={alertRadiusKm}
                      onChange={(e) => setAlertRadiusKm(Number(e.target.value))}
                      className="w-full accent-accent bg-void h-1.5 rounded-lg appearance-none cursor-pointer border border-border-warm"
                    />
                    <div className="flex justify-between text-[8px] font-mono text-text-muted">
                      <span>1KM</span>
                      <span>3KM</span>
                      <span>5KM</span>
                    </div>
                  </div>

                  {/* TOGGLES */}
                  <div className="space-y-2.5 pt-2 border-t border-border-warm/40">
                    <label className="text-[9px] font-mono text-text-muted uppercase">Notification Channels</label>
                    
                    <div className="flex items-center justify-between p-2 bg-void border border-border-warm rounded-xl">
                      <div className="text-left">
                        <div className="text-[11px] font-bold text-text-primary">SMS Broadcast Alarms</div>
                        <div className="text-[9px] text-text-muted">Dispatches immediate safety warnings for severe spikes</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={smsOptIn}
                        onChange={(e) => setSmsOptIn(e.target.checked)}
                        className="w-4 h-4 rounded text-accent bg-void border-border-warm focus:ring-0 focus:ring-offset-0 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between p-2 bg-void border border-border-warm rounded-xl">
                      <div className="text-left">
                        <div className="text-[11px] font-bold text-text-primary">Dashboard Feed Alerts</div>
                        <div className="text-[9px] text-text-muted">Highlights telemetry alarms on connected screens</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={dashboardOptIn}
                        onChange={(e) => setDashboardOptIn(e.target.checked)}
                        className="w-4 h-4 rounded text-accent bg-void border-border-warm focus:ring-0 focus:ring-offset-0 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveAlerts}
                  className="w-full py-2.5 bg-accent hover:brightness-110 text-void font-bold text-xs rounded-xl uppercase tracking-widest transition-all mt-2"
                >
                  Update Alerts Subscription
                </button>

                {/* CURRENTLY SUBSCRIBED CHIPS */}
                <div className="space-y-2 pt-3 border-t border-border-warm/40">
                  <span className="text-[9px] font-mono text-text-muted uppercase">My Alarm Perimeters</span>
                  <div className="flex flex-wrap gap-1.5">
                    {currentUser.subscribedZones && currentUser.subscribedZones.length > 0 ? (
                      currentUser.subscribedZones.map((zone: string) => (
                        <span 
                          key={zone}
                          className="px-2 py-0.5 rounded-full bg-accent/10 border border-accent/20 text-accent font-mono text-[9px] flex items-center gap-1 font-bold"
                        >
                          <Compass className="w-2.5 h-2.5" />
                          <span>{zone} (1.5km)</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-text-muted">No perimeters subscribed yet.</span>
                    )}
                  </div>
                </div>

              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
