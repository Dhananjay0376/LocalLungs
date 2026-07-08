/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo } from "react";
import {
  Play,
  Pause,
  Calendar,
  History,
  Activity,
  Flame,
  Radio,
  Orbit,
  ArrowRight,
  Sparkles,
  Map,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Wind
} from "lucide-react";

interface MuniReplayProps {
  onRefreshData: () => void;
}

export default function MuniReplay({ onRefreshData }: MuniReplayProps) {
  const [selectedIncident, setSelectedIncident] = useState<"nov5" | "jan12" | "mar22">("nov5");
  const [replayHour, setReplayHour] = useState<number>(15);
  const [isReplayPlaying, setIsReplayPlaying] = useState<boolean>(false);

  // Automated clock advancement interval loop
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

  // Seeding historical dates & descriptions
  const incidents = {
    nov5: {
      date: "Nov 5, 2025",
      title: "Crop Residue Burn Front",
      category: "Agricultural Smoke",
      baseAQI: "485 (Severe)",
      description: "Severe transboundary drift from stubble-burning centers carried by northwest winds. Auto-clustering fusions completed within 20 mins of satellite updates.",
      windSpeed: "NW at 18 km/h",
      activePoints: [
        { hour: 8, type: "sat", lat: 35, lng: 40, label: "FIRMS Crop Fire detected", value: "Conf: 78%" },
        { hour: 9, type: "sensor", lat: 60, lng: 30, label: "Sector 62 ground CPCB", value: "PM2.5: 220 µg" },
        { hour: 10, type: "citizen", lat: 45, lng: 55, label: "Citizen Photo: Aarav S.", value: "Verified optical" },
        { hour: 12, type: "sat", lat: 25, lng: 70, label: "FIRMS fire line front", value: "Conf: 89%" },
        { hour: 12, type: "sensor", lat: 30, lng: 25, label: "Okhla CPCB ground station", value: "PM2.5: 310 µg" },
        { hour: 14, type: "sat", lat: 50, lng: 60, label: "Sentinel-5P NO2 Plume", value: "Dense trace" },
        { hour: 15, type: "cluster", lat: 40, lng: 45, label: "FUSED HOTSPOT CLUSTER", value: "Severity 98% · Conf 95%" },
        { hour: 16, type: "dispatch", lat: 40, lng: 45, label: "Water cannons dispatched", value: "Command active" },
        { hour: 18, type: "resolve", lat: 40, lng: 45, label: "Cluster status: RESOLVED", value: "PM2.5 under 250" },
      ]
    },
    jan12: {
      date: "Jan 12, 2026",
      title: "Winter Temperature Inversion",
      category: "Industrial Haze",
      baseAQI: "410 (Severe)",
      description: "Severe ground smog trapped by cold air inversion and calm wind conditions. Ground sensors spiked at Noida 52 and Lajpat Nagar.",
      windSpeed: "Calm/Variable",
      activePoints: [
        { hour: 4, type: "sensor", lat: 30, lng: 25, label: "Okhla CPCB sensor spike", value: "PM2.5: 280 µg" },
        { hour: 6, type: "sensor", lat: 60, lng: 30, label: "Sector 52 Ground Station", value: "PM2.5: 320 µg" },
        { hour: 8, type: "citizen", lat: 20, lng: 65, label: "Citizen Photo: Tanya R.", value: "Verified smog" },
        { hour: 10, type: "sat", lat: 45, lng: 55, label: "Sentinel-5P Haze Density", value: "High particulate" },
        { hour: 13, type: "cluster", lat: 42, lng: 40, label: "TEMP INVERSION CLUSTER", value: "Severity 92% · Conf 91%" },
        { hour: 15, type: "dispatch", lat: 42, lng: 40, label: "Anti-smog gun activated", value: "Station 3 active" },
        { hour: 20, type: "resolve", lat: 42, lng: 40, label: "Inversion Layer lifted", value: "Clearer horizon" },
      ]
    },
    mar22: {
      date: "Mar 22, 2026",
      title: "Construction Zone Spike",
      category: "Construction Dust",
      baseAQI: "320 (Very Poor)",
      description: "Heavy localized fugitive dust emissions at building corridor border. Verified primarily through citizen geotagged photos.",
      windSpeed: "SE at 12 km/h",
      activePoints: [
        { hour: 10, type: "citizen", lat: 55, lng: 45, label: "Citizen Photo: Rahul V.", value: "Heavy construction" },
        { hour: 11, type: "citizen", lat: 65, lng: 50, label: "Citizen Photo: Neha K.", value: "Demolition dust" },
        { hour: 12, type: "sensor", lat: 60, lng: 30, label: "Sector 62 Ground Sensor", value: "PM2.5: 195 µg" },
        { hour: 13, type: "sat", lat: 50, lng: 60, label: "Sentinel Coarse Aerosols", value: "PM10 trace" },
        { hour: 14, type: "cluster", lat: 58, lng: 48, label: "DUST PLUME FUSION CLUSTER", value: "Severity 84% · Conf 88%" },
        { hour: 15, type: "dispatch", lat: 58, lng: 48, label: "Water sprinking truck", value: "Dispatched squad" },
        { hour: 18, type: "resolve", lat: 58, lng: 48, label: "Dust settles, squad complete", value: "AQI moderate" },
      ]
    },
  };

  const selectedData = incidents[selectedIncident];

  // Feed logs to show up to the selected replayHour
  const activeFeedLogs = useMemo(() => {
    return selectedData.activePoints
      .filter((p) => p.hour <= replayHour)
      .sort((a, b) => b.hour - a.hour);
  }, [selectedIncident, replayHour]);

  // Current status description computed from the clock hour
  const currentOverallStatus = useMemo(() => {
    if (replayHour < 8) return "Pre-fusion monitoring. Baseline atmospheric telemetry intact.";
    if (replayHour < 13) return "Incidental telemetry spikes observed. Fusing spatial sensor streams.";
    if (replayHour < 15) return "Nitrogen/Carbon plumes confirmed. Clustered neural models compiling.";
    if (replayHour < 16) return "CRITICAL CLUSTER DETECTED. Automatic warnings dispatched.";
    if (replayHour < 18) return "Response squads active on location. Suppression routines executing.";
    return "Atmospheric threat mitigated. Command team stand-down model active.";
  }, [replayHour]);

  const formattedHour = (h: number) => {
    const period = h >= 12 ? "PM" : "AM";
    const displayH = h % 12 === 0 ? 12 : h % 12;
    return `${displayH.toString().padStart(2, "0")}:00 ${period}`;
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0 select-none bg-void text-text-primary text-left">
      
      {/* LEFT MODULE: CYBERNETRIC MAP & scrub timeline */}
      <div className="flex-1 flex flex-col p-5 border-r border-border-warm/50 overflow-y-auto space-y-4">
        
        {/* Header Replay indicators */}
        <div className="flex justify-between items-center bg-surface p-3 rounded-xl border border-border-warm shadow-sm">
          <div>
            <h2 className="text-sm font-bold text-text-primary flex items-center gap-1.5 font-mono">
              <History className="w-4 h-4 text-accent animate-pulse" />
              Retrospective Timeline Replay
            </h2>
            <p className="text-[10px] text-text-muted mt-0.5">
              Replay historic atmospheric crisis datasets through LocalLungs's sensor fusion clustering models.
            </p>
          </div>
          <div className="bg-void/50 border border-border-warm px-2.5 py-1 rounded font-mono text-[9px] font-bold text-accent flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-ping" />
            TIME TRAVEL ENHANCED
          </div>
        </div>

        {/* TIME TRAVEL VISUAL MAP OVERLAY (High Fidelity Vector Schematic Map) */}
        <div className="flex-1 min-h-[260px] bg-black/60 rounded-xl border border-border-warm/60 relative overflow-hidden flex flex-col items-center justify-center p-3 shadow-inner">
          
          {/* Schematic city grid lines */}
          <svg className="absolute inset-0 w-full h-full text-[#1b1c20]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="cityGrid" width="30" height="30" patternUnits="userSpaceOnUse">
                <path d="M 30 0 L 0 0 0 30" fill="none" stroke="currentColor" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#cityGrid)" />
            
            {/* Wind flow lines animation matching incident NW/SE directions */}
            {selectedData.windSpeed.includes("NW") && (
              <g className="text-accent/20">
                <path d="M 0 0 L 400 400" stroke="currentColor" strokeWidth="1" strokeDasharray="5,5" className="animate-[pulse_2s_infinite]" />
                <path d="M 100 0 L 500 400" stroke="currentColor" strokeWidth="1" strokeDasharray="5,5" className="animate-[pulse_3s_infinite]" />
                <path d="M 200 0 L 600 400" stroke="currentColor" strokeWidth="1" strokeDasharray="5,5" className="animate-[pulse_1.5s_infinite]" />
              </g>
            )}
            {selectedData.windSpeed.includes("SE") && (
              <g className="text-accent/20">
                <path d="M 400 400 L 0 0" stroke="currentColor" strokeWidth="1" strokeDasharray="5,5" className="animate-[pulse_2s_infinite]" />
                <path d="M 500 400 L 100 0" stroke="currentColor" strokeWidth="1" strokeDasharray="5,5" className="animate-[pulse_3s_infinite]" />
                <path d="M 600 400 L 200 0" stroke="currentColor" strokeWidth="1" strokeDasharray="5,5" className="animate-[pulse_1.5s_infinite]" />
              </g>
            )}
          </svg>

          {/* Coordinate readings */}
          <div className="absolute top-2 left-2 text-[7.5px] font-mono text-text-muted select-none">
            LAT SECTOR GRID RANGE: 28.540°N · 28.680°N <br />
            LNG SECTOR GRID RANGE: 77.220°E · 77.420°E
          </div>

          <div className="absolute top-2 right-2 text-[7.5px] font-mono text-text-muted text-right">
            WIND VECTORS: <span className="text-accent font-bold">{selectedData.windSpeed}</span> <br />
            HAZE DENSITY: <span className="text-red-400 font-bold">{selectedData.baseAQI}</span>
          </div>

          {/* Dynamic Plot Markers of Historical Points */}
          <div className="absolute inset-0 z-10">
            {selectedData.activePoints
              .filter((p) => p.hour <= replayHour)
              .map((p, idx) => {
                const colors = {
                  sat: "bg-rose-500 shadow-[0_0_8px_#ef4444]",
                  sensor: "bg-indigo-400 shadow-[0_0_8px_#818cf8]",
                  citizen: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
                  cluster: "bg-red-500 scale-[1.4] animate-pulse border-2 border-white shadow-[0_0_15px_#ef4444]",
                  dispatch: "bg-green-500 scale-[1.1] shadow-[0_0_8px_#22c55e]",
                  resolve: "bg-green-600 scale-[1.2] shadow-[0_0_8px_#16a34a] border border-white",
                };

                const icons = {
                  sat: "🛰️",
                  sensor: "📟",
                  citizen: "📸",
                  cluster: "🚨",
                  dispatch: "🚒",
                  resolve: "✅",
                };

                return (
                  <div
                    key={`${p.hour}-${idx}`}
                    className={`absolute rounded-full w-4 h-4 flex items-center justify-center text-[8px] border border-void transition-all duration-500 cursor-help ${colors[p.type]}`}
                    style={{ left: `${p.lat}%`, top: `${p.lng}%` }}
                    title={`${p.label}: ${p.value}`}
                  >
                    <span>{icons[p.type]}</span>
                  </div>
                );
              })}
          </div>

          {/* Center visual watermarked logo */}
          <div className="pointer-events-none opacity-10 flex flex-col items-center">
            <Map className="w-16 h-16 text-text-primary" />
            <span className="text-xs font-mono font-bold tracking-widest mt-2">LOCAL-LUNGS RETRO MAP v2</span>
          </div>
        </div>

        {/* DYNAMIC METRIC TIMER CONTROLS & TIMELINE SCRUBBER */}
        <div className="bg-surface border border-border-warm p-4 rounded-xl space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsReplayPlaying(!isReplayPlaying)}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-all shadow ${
                  isReplayPlaying 
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20" 
                    : "bg-accent border-accent text-void hover:bg-accent/90"
                }`}
                title={isReplayPlaying ? "Pause Replay Cycle" : "Play Timeline Replay"}
              >
                {isReplayPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-void" />}
              </button>
              
              <div className="text-left">
                <span className="text-[8px] font-mono text-text-muted uppercase tracking-wider block font-bold leading-none">Simulation Hour</span>
                <span className="text-lg font-black text-text-primary font-mono tracking-tight mt-1 block leading-none">
                  {formattedHour(replayHour)}
                </span>
              </div>
            </div>

            <div className="text-left sm:text-right max-w-xs">
              <span className="text-[8px] font-mono text-text-muted uppercase tracking-wider block font-bold leading-none">Command Cycle Status</span>
              <p className="text-[10px] text-accent font-medium mt-1 leading-relaxed">
                {currentOverallStatus}
              </p>
            </div>
          </div>

          {/* Scrub Slider */}
          <div className="space-y-1.5 pt-1">
            <div className="relative w-full h-1.5 bg-void rounded-full overflow-hidden border border-border-warm/30">
              <div className="absolute top-0 bottom-0 left-0 bg-accent transition-all duration-300" style={{ width: `${(replayHour / 23) * 100}%` }} />
              <input
                type="range"
                min="0"
                max="23"
                value={replayHour}
                onChange={(e) => {
                  setReplayHour(parseInt(e.target.value));
                  setIsReplayPlaying(false);
                }}
                className="absolute inset-0 w-full opacity-0 cursor-pointer z-20"
              />
            </div>
            <div className="flex justify-between text-[7px] font-mono text-text-muted uppercase font-bold leading-none pt-0.5">
              <span>00:00 AM</span>
              <span>06:00 AM</span>
              <span>12:00 PM</span>
              <span>18:00 PM</span>
              <span>23:59 PM</span>
            </div>
          </div>
        </div>

      </div>

      {/* RIGHT PANEL: HISTORICAL SESSIONS & STREAM LOG */}
      <div className="w-full md:w-80 shrink-0 p-5 flex flex-col bg-surface/30 border-t md:border-t-0 border-border-warm/40 overflow-hidden">
        
        {/* Incident Selectors */}
        <div className="space-y-2 shrink-0">
          <div className="text-[9px] font-mono text-text-muted uppercase tracking-wider font-bold">
            Select Archived Crisis Sessions
          </div>
          <div className="space-y-2">
            
            {/* Nov 5 Session */}
            <button
              onClick={() => {
                setSelectedIncident("nov5");
                setReplayHour(15);
                setIsReplayPlaying(false);
              }}
              className={`w-full text-left p-3 rounded-xl border transition-all space-y-1 flex justify-between items-start gap-2 ${
                selectedIncident === "nov5"
                  ? "bg-accent/10 border-accent/40 shadow-sm"
                  : "bg-surface/50 border-border-warm hover:bg-surface"
              }`}
            >
              <div className="space-y-1">
                <span className="text-[8px] font-mono bg-red-500/15 border border-red-500/30 text-red-400 px-1.5 py-0.5 rounded uppercase font-bold">
                  Nov 5, 2025
                </span>
                <span className="font-bold text-xs text-text-primary block mt-1 leading-tight">Crop Residue Burn Front</span>
              </div>
              <span className="text-[8.5px] font-mono text-text-muted mt-0.5 font-bold">AQI 485</span>
            </button>

            {/* Jan 12 Session */}
            <button
              onClick={() => {
                setSelectedIncident("jan12");
                setReplayHour(13);
                setIsReplayPlaying(false);
              }}
              className={`w-full text-left p-3 rounded-xl border transition-all space-y-1 flex justify-between items-start gap-2 ${
                selectedIncident === "jan12"
                  ? "bg-accent/10 border-accent/40 shadow-sm"
                  : "bg-surface/50 border-border-warm hover:bg-surface"
              }`}
            >
              <div className="space-y-1">
                <span className="text-[8px] font-mono bg-purple-500/15 border border-purple-500/30 text-purple-400 px-1.5 py-0.5 rounded uppercase font-bold">
                  Jan 12, 2026
                </span>
                <span className="font-bold text-xs text-text-primary block mt-1 leading-tight">Winter Temp Inversion</span>
              </div>
              <span className="text-[8.5px] font-mono text-text-muted mt-0.5 font-bold">AQI 410</span>
            </button>

            {/* Mar 22 Session */}
            <button
              onClick={() => {
                setSelectedIncident("mar22");
                setReplayHour(14);
                setIsReplayPlaying(false);
              }}
              className={`w-full text-left p-3 rounded-xl border transition-all space-y-1 flex justify-between items-start gap-2 ${
                selectedIncident === "mar22"
                  ? "bg-accent/10 border-accent/40 shadow-sm"
                  : "bg-surface/50 border-border-warm hover:bg-surface"
              }`}
            >
              <div className="space-y-1">
                <span className="text-[8px] font-mono bg-amber-500/15 border border-amber-500/30 text-amber-400 px-1.5 py-0.5 rounded uppercase font-bold">
                  Mar 22, 2026
                </span>
                <span className="font-bold text-xs text-text-primary block mt-1 leading-tight">Construction Dust Spike</span>
              </div>
              <span className="text-[8.5px] font-mono text-text-muted mt-0.5 font-bold">AQI 320</span>
            </button>
          </div>
        </div>

        {/* Dynamic Telemetry Event stream Log Feed */}
        <div className="flex-1 overflow-hidden flex flex-col mt-4 border-t border-border-warm/30 pt-4">
          <div className="text-[9px] font-mono text-text-muted uppercase tracking-wider font-bold mb-2 shrink-0">
            Telemetry Fusion Stream Logs ({activeFeedLogs.length})
          </div>
          
          <div className="flex-1 overflow-y-auto space-y-3 min-h-0 text-xs pr-1">
            {activeFeedLogs.length === 0 ? (
              <div className="text-center py-12 text-text-muted font-mono text-[10px]">
                Pre-simulation calibration. Scrub forward to initialize event logs.
              </div>
            ) : (
              activeFeedLogs.map((log, index) => {
                const badgeStyle = {
                  sat: "bg-rose-950/20 text-rose-400 border-rose-500/20",
                  sensor: "bg-indigo-950/20 text-indigo-400 border-indigo-500/20",
                  citizen: "bg-amber-950/20 text-amber-300 border-amber-500/20",
                  cluster: "bg-red-950/45 text-red-400 border-red-500/40 font-black",
                  dispatch: "bg-green-950/20 text-green-400 border-green-500/20",
                  resolve: "bg-green-950/25 text-green-400 border-green-500/30 font-bold",
                };

                return (
                  <div key={index} className="p-2.5 bg-void border border-border-warm/60 rounded-xl space-y-1 shadow-sm text-left">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[8px] text-accent font-bold">
                        {formattedHour(log.hour)}
                      </span>
                      <span className={`font-mono text-[7px] px-1.5 py-0.5 rounded border uppercase tracking-wider ${badgeStyle[log.type]}`}>
                        {log.type}
                      </span>
                    </div>
                    <div className="text-text-primary font-semibold leading-snug">
                      {log.label}
                    </div>
                    <p className="text-[9.5px] text-text-muted leading-relaxed font-mono">
                      {log.value}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
