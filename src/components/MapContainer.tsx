/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useMemo } from "react";
import L from "leaflet";
import { Hotspot, SensorReading, SatelliteHit, CitizenReport, getAQILevel } from "../types";
import { AlertTriangle, Shield, Layers, Radio, Orbit, FileText, Crosshair, Search, X } from "lucide-react";

interface MapContainerProps {
  hotspots: Hotspot[];
  selectedHotspot: Hotspot | null;
  onSelectHotspot: (hotspot: Hotspot | null) => void;
  sensorReadings: SensorReading[];
  satelliteHits: SatelliteHit[];
  reports: CitizenReport[];
  showWindPlume?: boolean;
}

const getWindForCategory = (category: string) => {
  if (category === "garbage_fire") return { angle: 45, speedKmh: 12, color: "rgba(193, 68, 14, 0.5)" };
  if (category === "industrial_smoke") return { angle: 135, speedKmh: 18, color: "rgba(138, 63, 166, 0.5)" };
  if (category === "traffic_dust_haze" || category === "construction_dust") return { angle: 225, speedKmh: 8, color: "rgba(79, 168, 216, 0.5)" };
  return { angle: 315, speedKmh: 10, color: "rgba(140, 131, 117, 0.5)" };
};

const LOCAL_PLACES = [
  { name: "Noida Sector 52 Metro Station", lat: 28.5785, lng: 77.3782 },
  { name: "Okhla Industrial Area Phase III", lat: 28.5352, lng: 77.2831 },
  { name: "Lajpat Nagar Flyover Zone", lat: 28.5712, lng: 77.2435 },
  { name: "Noida Sector 62", lat: 28.6212, lng: 77.3638 },
  { name: "Mayur Vihar Phase 1", lat: 28.6015, lng: 77.2910 },
  { name: "Connaught Place", lat: 28.6304, lng: 77.2177 },
  { name: "Indirapuram", lat: 28.6342, lng: 77.3734 },
  { name: "South Extension", lat: 28.5684, lng: 77.2188 },
  { name: "Dwarka Sector 10", lat: 28.5810, lng: 77.0585 },
  { name: "Saket District Centre", lat: 28.5244, lng: 77.2066 },
];

export default function MapContainer({
  hotspots,
  selectedHotspot,
  onSelectHotspot,
  sensorReadings,
  satelliteHits,
  reports,
  showWindPlume = true,
}: MapContainerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<Record<string, L.LayerGroup>>({});
  const searchRef = useRef<HTMLDivElement>(null);

  // Layer toggles
  const [showHotspots, setShowHotspots] = useState(true);
  const [showSensors, setShowSensors] = useState(true);
  const [showSatellite, setShowSatellite] = useState(true);
  const [showReports, setShowReports] = useState(true);

  // Map Zoom & Search states
  const [zoomLevel, setZoomLevel] = useState(12);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchedLocation, setSearchedLocation] = useState<{ name: string; lat: number; lng: number } | null>(null);

  // Auto-close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Dynamically compute searchable locations including active hotspots and reports
  const searchableLocations = useMemo(() => {
    const list = [...LOCAL_PLACES];
    
    hotspots.forEach((h) => {
      const categoryName = h.primaryCategory.replace("_", " ");
      const name = `Active Hotspot: ${categoryName.charAt(0).toUpperCase() + categoryName.slice(1)}`;
      if (!list.some(item => Math.abs(item.lat - h.center.latitude) < 0.0015 && Math.abs(item.lng - h.center.longitude) < 0.0015)) {
        list.push({
          name: name,
          lat: h.center.latitude,
          lng: h.center.longitude,
          hotspot: h,
        } as any);
      }
    });

    reports.forEach((r) => {
      const name = `Citizen Photo: ${r.caption ? (r.caption.length > 25 ? r.caption.substring(0, 25) + "..." : r.caption) : "Contaminant Observation"}`;
      if (!list.some(item => Math.abs(item.lat - r.geopoint.latitude) < 0.0015 && Math.abs(item.lng - r.geopoint.longitude) < 0.0015)) {
        list.push({
          name: name,
          lat: r.geopoint.latitude,
          lng: r.geopoint.longitude,
        });
      }
    });

    return list;
  }, [hotspots, reports]);

  const filteredPlaces = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase();
    return searchableLocations.filter(place => 
      place.name.toLowerCase().includes(query)
    ).slice(0, 5);
  }, [searchQuery, searchableLocations]);

  const handleSelectPlace = (place: any) => {
    setSearchQuery(place.name);
    setShowSuggestions(false);
    setSearchedLocation({ name: place.name, lat: place.lat, lng: place.lng });
    
    const map = mapRef.current;
    if (map) {
      map.setView([place.lat, place.lng], 14, { animate: true });
    }
    
    if (place.hotspot) {
      onSelectHotspot(place.hotspot);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setSearchedLocation(null);
    setShowSuggestions(false);
  };

  // Helper to get signal-type specific radial gradients
  // Severity (0-100) dictates color depth, Confidence (0-1) dictates sharpness
  const getBloomStyle = (hotspot: Hotspot) => {
    const { primaryCategory, severityScore, confidenceScore } = hotspot;
    
    let colorStart = "#FFE9B0";
    let colorMiddle = "#F2A93B";
    let colorEnd = "#4A1607";
    
    if (primaryCategory === "garbage_fire") {
      // Thermal Ramp: #4A1607 (low) -> #C1440E -> #F2A93B -> #FFE9B0 (severe)
      if (severityScore > 80) {
        colorStart = "#FFE9B0"; colorMiddle = "#F2A93B"; colorEnd = "#C1440E";
      } else if (severityScore > 50) {
        colorStart = "#F2A93B"; colorMiddle = "#C1440E"; colorEnd = "#4A1607";
      } else {
        colorStart = "#C1440E"; colorMiddle = "#4A1607"; colorEnd = "transparent";
      }
    } else if (primaryCategory === "industrial_smoke") {
      // Spectral Ramp: #2E1A47 (low) -> #8A3FA6 -> #D9A441 (severe)
      if (severityScore > 80) {
        colorStart = "#D9A441"; colorMiddle = "#8A3FA6"; colorEnd = "#2E1A47";
      } else if (severityScore > 50) {
        colorStart = "#8A3FA6"; colorMiddle = "#2E1A47"; colorEnd = "transparent";
      } else {
        colorStart = "#2E1A47"; colorMiddle = "rgba(46,26,71,0.5)"; colorEnd = "transparent";
      }
    } else {
      // Haze/Particulate Ramp: #7C93A8 -> #9C8B74 -> #6B5D4D
      if (severityScore > 80) {
        colorStart = "#7C93A8"; colorMiddle = "#9C8B74"; colorEnd = "#6B5D4D";
      } else if (severityScore > 50) {
        colorStart = "#9C8B74"; colorMiddle = "#6B5D4D"; colorEnd = "transparent";
      } else {
        colorStart = "#6B5D4D"; colorMiddle = "rgba(107,93,77,0.5)"; colorEnd = "transparent";
      }
    }

    // Pulse speed based on severity
    const isSevere = severityScore > 75;
    const pulseClass = isSevere ? "pulse-bloom-fast" : "pulse-bloom-slow";

    // Confidence controls sharpness (high confidence = crisp edge, low confidence = diffuse edge)
    const midPoint = Math.round(confidenceScore * 40) + 10; // 10% to 50%
    const endPoint = Math.round(confidenceScore * 60) + 30; // 30% to 90%
    const gradient = `radial-gradient(circle, ${colorStart} 0%, ${colorMiddle} ${midPoint}%, rgba(0,0,0,0) ${endPoint}%)`;

    return { gradient, pulseClass };
  };

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Noida & Delhi NCR Centered base view
    const initialMap = L.map(mapContainerRef.current, {
      center: [28.56, 77.30], // Noida/Okhla/South Delhi center
      zoom: 12,
      minZoom: 10,
      maxZoom: 16,
      zoomControl: false,
    });

    // Register zoom end listener to trigger scale re-renders
    initialMap.on("zoomend", () => {
      setZoomLevel(initialMap.getZoom());
    });

    // Dark Matter basemap (CartoDB free tiles)
    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: "abcd",
      maxZoom: 20,
    }).addTo(initialMap);

    // Custom Zoom controls at bottom right
    L.control.zoom({ position: "bottomright" }).addTo(initialMap);

    // Initialize layer groups
    layersRef.current = {
      hotspots: L.layerGroup().addTo(initialMap),
      sensors: L.layerGroup().addTo(initialMap),
      satellite: L.layerGroup().addTo(initialMap),
      reports: L.layerGroup().addTo(initialMap),
    };

    mapRef.current = initialMap;

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update map markers when data or layer visibility changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !layersRef.current) return;

    // Clear existing layer content
    layersRef.current.hotspots.clearLayers();
    layersRef.current.sensors.clearLayers();
    layersRef.current.satellite.clearLayers();
    layersRef.current.reports.clearLayers();

    // 1. RENDER HOTSPOTS (Soft radial blooms with severity pulse, scaled dynamically by zoom)
    if (showHotspots) {
      hotspots.forEach((hotspot) => {
        const { gradient, pulseClass } = getBloomStyle(hotspot);
        
        // Calculate zoom-scaled radius to keep circles compact when zoomed out
        const zoomFactor = Math.pow(1.2, zoomLevel - 12);
        const radius = Math.round(Math.max(12, (hotspot.radiusMeters / 15) * zoomFactor));

        // Get wind details for real streakline overlay
        const wind = getWindForCategory(hotspot.primaryCategory);

        // Wind plume HTML template
        const windHtml = showWindPlume 
          ? `
            <div class="absolute inset-0 flex items-center justify-center pointer-events-none animate-pulse" style="transform: rotate(${wind.angle}deg); width: ${radius * 2}px; height: ${radius * 2}px;">
              <svg class="overflow-visible absolute" style="width: 100%; height: 100%;" viewBox="0 0 100 100">
                <!-- Main flow streakline -->
                <path d="M 50,50 L 95,50" fill="none" stroke="${wind.color}" stroke-width="2" stroke-linecap="round" stroke-dasharray="8,16" stroke-dashoffset="0">
                  <animate attributeName="stroke-dashoffset" values="24;0" dur="${1.8 / (wind.speedKmh / 10)}s" repeatCount="indefinite" />
                </path>
                <!-- Upper offset flow line -->
                <path d="M 50,40 L 85,40" fill="none" stroke="${wind.color}" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="6,12" stroke-dashoffset="0">
                  <animate attributeName="stroke-dashoffset" values="18;0" dur="${2.4 / (wind.speedKmh / 10)}s" repeatCount="indefinite" />
                </path>
                <!-- Lower offset flow line -->
                <path d="M 50,60 L 88,60" fill="none" stroke="${wind.color}" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="6,12" stroke-dashoffset="0">
                  <animate attributeName="stroke-dashoffset" values="18;0" dur="${1.4 / (wind.speedKmh / 10)}s" repeatCount="indefinite" />
                </path>
              </svg>
            </div>
          `
          : "";

        // Render bloom div icon
        const icon = L.divIcon({
          html: `
            <div class="relative flex items-center justify-center w-full h-full">
              <!-- Radial Glow Bloom -->
              <div class="absolute rounded-full ${pulseClass}" style="
                width: ${radius}px; 
                height: ${radius}px; 
                background: ${gradient};
                transform-origin: center;
              "></div>
              
              <!-- Real Animated Wind Plumes (streaklines) -->
              ${windHtml}

              <!-- Core center indicator -->
              <div class="w-2.5 h-2.5 rounded-full bg-white shadow-lg border border-void z-10"></div>
            </div>
          `,
          className: "custom-hotspot-marker",
          iconSize: [radius, radius],
          iconAnchor: [radius / 2, radius / 2],
        });

        const marker = L.marker([hotspot.center.latitude, hotspot.center.longitude], { icon })
          .on("click", () => {
            onSelectHotspot(hotspot);
          });

        // Add Tooltip
        marker.bindTooltip(
          `<div class="p-1 font-sans text-xs bg-void text-primary rounded border border-border-warm">
            <span class="font-bold text-accent uppercase tracking-wider text-[10px]">Hotspot</span>
            <div class="font-medium">${hotspot.primaryCategory.replace("_", " ").toUpperCase()}</div>
            <div class="text-[10px] text-text-muted font-mono">SEV: ${hotspot.severityScore}% · CONF: ${Math.round(hotspot.confidenceScore * 100)}%</div>
          </div>`,
          { direction: "top", permanent: false, opacity: 0.95 }
        );

        layersRef.current.hotspots.addLayer(marker);
      });
    }

    // 2. RENDER GROUND SENSORS (Square, tech-styled chips)
    if (showSensors) {
      sensorReadings.forEach((sensor) => {
        const aqiLevel = getAQILevel(sensor.value);
        const icon = L.divIcon({
          html: `
            <div class="flex items-center justify-center font-mono text-[10px] font-bold text-void rounded px-1.5 py-0.5 border border-white/20 transition-all shadow-md" style="
              background-color: ${aqiLevel.color};
            ">
              ${sensor.value}
            </div>
          `,
          className: "custom-sensor-marker",
          iconSize: [32, 18],
          iconAnchor: [16, 9],
        });

        const marker = L.marker([sensor.geopoint.latitude, sensor.geopoint.longitude], { icon });
        marker.bindTooltip(
          `<div class="p-1.5 font-sans text-xs">
            <span class="font-bold tracking-wider text-[10px]" style="color: ${aqiLevel.color}">${sensor.source} SENSOR</span>
            <div class="font-medium text-text-primary">${sensor.stationName || "Monitoring Station"}</div>
            <div class="font-mono text-[11px] mt-0.5 text-text-muted">PM2.5: <span class="text-text-primary font-bold">${sensor.value} µg/m³</span> (${aqiLevel.label})</div>
          </div>`,
          { direction: "top" }
        );

        layersRef.current.sensors.addLayer(marker);
      });
    }

    // 3. RENDER SATELLITE HITS (Crosshair-type radar pings)
    if (showSatellite) {
      satelliteHits.forEach((hit) => {
        const isThermal = hit.type === "thermal_anomaly";
        const color = isThermal ? "#F2A93B" : "#8A3FA6";
        const icon = L.divIcon({
          html: `
            <div class="relative flex items-center justify-center w-6 h-6">
              <div class="absolute w-5 h-5 border border-[${color}]/40 rounded-full animate-ping opacity-70"></div>
              <div class="absolute w-3 h-3 border-2 border-[${color}] rounded-full"></div>
              <div class="w-1.5 h-1.5 rounded-full" style="background-color: ${color}"></div>
            </div>
          `,
          className: "custom-satellite-marker",
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });

        const marker = L.marker([hit.geopoint.latitude, hit.geopoint.longitude], { icon });
        marker.bindTooltip(
          `<div class="p-1.5 font-sans text-xs">
            <span class="font-bold tracking-wider text-[10px] text-accent font-mono">${hit.source} SATELLITE</span>
            <div class="font-medium text-text-primary">${hit.type.replace("_", " ").toUpperCase()}</div>
            <div class="font-mono text-[10px] text-text-muted">Confidence: ${Math.round(hit.confidence * 100)}%</div>
          </div>`,
          { direction: "top" }
        );

        layersRef.current.satellite.addLayer(marker);
      });
    }

    // 4. RENDER CITIZEN REPORTS (Camera shutter dots)
    if (showReports) {
      reports.forEach((report) => {
        const icon = L.divIcon({
          html: `
            <div class="relative flex items-center justify-center w-6 h-6 group">
              <div class="absolute w-4 h-4 bg-accent/20 rounded-full border border-accent"></div>
              <div class="w-2 h-2 rounded-full bg-accent"></div>
            </div>
          `,
          className: "custom-report-marker",
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });

        const marker = L.marker([report.geopoint.latitude, report.geopoint.longitude], { icon });
        marker.bindTooltip(
          `<div class="p-1.5 font-sans text-xs max-w-[200px]">
            <span class="font-bold tracking-wider text-[10px] text-[#4FA8D8]">CITIZEN REPORT</span>
            <div class="font-medium text-text-primary line-clamp-2">${report.caption || "No caption"}</div>
            <div class="font-mono text-[9px] text-text-muted mt-1">By: ${report.reporterName || "Anonymous"}</div>
          </div>`,
          { direction: "top" }
        );

        layersRef.current.reports.addLayer(marker);
      });
    }

    // 5. RENDER SEARCHED LOCATION HIGHLIGHT (If search pin exists)
    if (searchedLocation) {
      const icon = L.divIcon({
        html: `
          <div class="relative flex items-center justify-center w-8 h-8">
            <div class="absolute w-8 h-8 bg-rose-500/30 rounded-full border border-rose-500 animate-ping"></div>
            <div class="w-4.5 h-4.5 rounded-full bg-rose-500 border-2 border-white shadow-xl flex items-center justify-center text-white text-[10px] font-sans font-bold">
              ★
            </div>
          </div>
        `,
        className: "custom-search-marker",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([searchedLocation.lat, searchedLocation.lng], { icon });
      marker.bindTooltip(
        `<div class="p-1.5 font-sans text-xs bg-void text-text-primary rounded border border-border-warm shadow-xl">
          <span class="font-bold text-rose-400 uppercase tracking-wider text-[10px] font-mono">Searched Target</span>
          <div class="font-semibold text-text-primary mt-0.5">${searchedLocation.name}</div>
          <div class="text-[9px] text-text-muted font-mono mt-1">${searchedLocation.lat.toFixed(4)}°N, ${searchedLocation.lng.toFixed(4)}°E</div>
        </div>`,
        { direction: "top", permanent: false, opacity: 0.95 }
      );

      layersRef.current.hotspots.addLayer(marker);
    }
  }, [showHotspots, showSensors, showSatellite, showReports, hotspots, sensorReadings, satelliteHits, reports, zoomLevel, searchedLocation, showWindPlume]);

  // Handle map centering and panning when a hotspot is selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedHotspot) return;

    map.panTo([selectedHotspot.center.latitude, selectedHotspot.center.longitude], {
      animate: true,
      duration: 0.8,
    });
  }, [selectedHotspot]);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-border-warm bg-white">
      {/* MAP MOUNT ELEMENT */}
      <div id="vayu-leaflet-map" ref={mapContainerRef} className="w-full h-full z-0" />

      {/* PLACE SEARCH OVERLAY (Top Right) */}
      <div ref={searchRef} className="absolute top-4 right-4 z-10 w-64 md:w-80 font-sans">
        <div className="relative flex items-center bg-white/95 backdrop-blur-md border border-border-warm rounded-2xl shadow-2xl p-1.5 gap-1">
          <Search className="w-4 h-4 text-text-muted ml-2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            placeholder="Search hotspots, photos, regions..."
            className="flex-1 bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none py-1.5 px-1 font-sans"
          />
          {searchQuery && (
            <button
              onClick={handleClearSearch}
              className="p-1 hover:bg-surface-raised rounded-lg text-text-muted hover:text-text-primary transition-all"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Dropdown Auto-Complete Suggestions */}
        {showSuggestions && filteredPlaces.length > 0 && (
          <div className="absolute left-0 right-0 mt-1.5 bg-surface/95 backdrop-blur-md border border-border-warm rounded-xl shadow-2xl max-h-56 overflow-y-auto overflow-x-hidden p-1 z-20 animate-fade-in divide-y divide-border-warm/20">
            {filteredPlaces.map((place, idx) => (
              <button
                key={`${place.name}-${idx}`}
                onClick={() => handleSelectPlace(place)}
                className="w-full text-left px-3 py-2 text-xs hover:bg-surface-raised/80 text-text-primary transition-all flex flex-col gap-0.5"
              >
                <span className="font-semibold">{place.name}</span>
                <span className="text-[9px] text-text-muted font-mono leading-none">
                  {place.lat.toFixed(4)}°N, {place.lng.toFixed(4)}°E
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* FLOATING INSTRUMENT OVERLAYS */}
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-2 max-w-[260px] md:max-w-xs">
        {/* APP IDENTITY COMPONENT */}
          <div className="p-3 bg-white/95 border border-border-warm rounded-2xl backdrop-blur-md shadow-2xl flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center text-accent">
            <Shield className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="font-sans font-bold text-sm tracking-tight text-text-primary flex items-center gap-1.5">
              LocalLungs
              <span className="text-[9px] bg-accent/20 text-accent font-mono px-1 py-0.5 rounded uppercase tracking-widest font-normal">Active</span>
            </div>
            <div className="text-[10px] font-sans text-text-muted font-medium mt-0.5">Telemetry Core · Delhi NCR</div>
          </div>
        </div>

        {/* LAYER CONTROLLER / INSTRUMENT TOGGLES */}
        <div className="p-3 bg-white/95 border border-border-warm rounded-2xl backdrop-blur-md shadow-2xl flex flex-col gap-2.5">
          <div className="text-[10px] font-sans text-text-muted uppercase tracking-wider font-bold flex items-center gap-1.5 border-b border-border-warm pb-1.5">
            <Layers className="w-3.5 h-3.5" /> Environmental Sensors & Layers
          </div>

          <div className="flex flex-col gap-2">
            {/* HOTSPOTS TOGGLE */}
            <button
              id="toggle-hotspots-btn"
              onClick={() => setShowHotspots(!showHotspots)}
              className={`flex items-center justify-between text-left text-xs p-1.5 rounded-lg transition-all ${
                showHotspots ? "bg-surface-raised/55 text-text-primary" : "text-text-muted opacity-60 hover:opacity-100"
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span className="font-sans font-medium">Confidence Hotspots</span>
              </div>
              <span className="font-mono text-[10px] bg-void border border-border-warm px-1.5 py-0.5 rounded text-text-muted">
                {hotspots.length}
              </span>
            </button>

            {/* SENSORS TOGGLE */}
            <button
              id="toggle-sensors-btn"
              onClick={() => setShowSensors(!showSensors)}
              className={`flex items-center justify-between text-left text-xs p-1.5 rounded-lg transition-all ${
                showSensors ? "bg-surface-raised/55 text-text-primary" : "text-text-muted opacity-60 hover:opacity-100"
              }`}
            >
              <div className="flex items-center gap-2">
                <Radio className="w-3.5 h-3.5 text-[#5FBF7A]" />
                <span className="font-sans font-medium">Ground CPCB/OpenAQ</span>
              </div>
              <span className="font-mono text-[10px] bg-void border border-border-warm px-1.5 py-0.5 rounded text-text-muted">
                {sensorReadings.length}
              </span>
            </button>

            {/* SATELLITE TOGGLE */}
            <button
              id="toggle-satellite-btn"
              onClick={() => setShowSatellite(!showSatellite)}
              className={`flex items-center justify-between text-left text-xs p-1.5 rounded-lg transition-all ${
                showSatellite ? "bg-surface-raised/55 text-text-primary" : "text-text-muted opacity-60 hover:opacity-100"
              }`}
            >
              <div className="flex items-center gap-2">
                <Orbit className="w-3.5 h-3.5 text-purple-400" />
                <span className="font-sans font-medium">NASA FIRMS / Sentinel</span>
              </div>
              <span className="font-mono text-[10px] bg-void border border-border-warm px-1.5 py-0.5 rounded text-text-muted">
                {satelliteHits.length}
              </span>
            </button>

            {/* REPORTS TOGGLE */}
            <button
              id="toggle-reports-btn"
              onClick={() => setShowReports(!showReports)}
              className={`flex items-center justify-between text-left text-xs p-1.5 rounded-lg transition-all ${
                showReports ? "bg-surface-raised/55 text-text-primary" : "text-text-muted opacity-60 hover:opacity-100"
              }`}
            >
              <div className="flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-accent" />
                <span className="font-sans font-medium">Citizen Photos</span>
              </div>
              <span className="font-mono text-[10px] bg-void border border-border-warm px-1.5 py-0.5 rounded text-text-muted">
                {reports.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* MAP LEGEND (Bottom Left) */}
      <div className="absolute bottom-4 left-4 z-10 hidden sm:flex flex-col gap-2 p-3 bg-white/95 border border-border-warm rounded-2xl backdrop-blur-md shadow-2xl">
        <div className="text-[9px] font-sans text-text-muted uppercase tracking-wider font-bold pb-1 border-b border-border-warm mb-1">
          Hotspot Signal Palettes
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <div className="w-5 h-2.5 rounded bg-gradient-to-r from-[#4A1607] via-[#C1440E] to-[#FFE9B0] border border-white/10" />
            <span className="text-[10px] text-text-primary font-sans font-medium">Thermal / Fire</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-5 h-2.5 rounded bg-gradient-to-r from-[#2E1A47] via-[#8A3FA6] to-[#D9A441] border border-white/10" />
            <span className="text-[10px] text-text-primary font-sans font-medium">Spectral / Industrial</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-5 h-2.5 rounded bg-gradient-to-r from-[#6B5D4D] via-[#9C8B74] to-[#7C93A8] border border-white/10" />
            <span className="text-[10px] text-text-primary font-sans font-medium">Haze / Particulates</span>
          </div>
        </div>
      </div>

      {/* QUICK STATUS DISPLAY */}
      <div className="absolute bottom-4 right-14 z-10 hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-white/90 border border-border-warm rounded-2xl backdrop-blur-md shadow-xl text-[10px] font-mono text-text-muted">
        <Crosshair className="w-3 h-3 text-accent" /> Center:
        <span className="text-text-primary">28.560°N, 77.300°E</span>
      </div>

      {/* Real Empty State overlay on the Map when there are no hotspots */}
      {hotspots.length === 0 && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6 bg-void/50 backdrop-blur-sm pointer-events-none">
          <div className="bg-white/95 border border-border-warm p-6 rounded-3xl max-w-sm text-center space-y-4 shadow-2xl pointer-events-auto">
            <div className="w-12 h-12 bg-green-500/10 border border-green-500/20 rounded-xl flex items-center justify-center text-green-400 mx-auto">
              <Shield className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-text-primary uppercase tracking-wider font-mono">Air Quality Clear</h4>
              <p className="text-xs text-text-muted leading-relaxed">
                No hotspots yet — the city's air is holding steady. Ground sensors report baseline particulates.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
