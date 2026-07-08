/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface GeoLocation {
  latitude: number;
  longitude: number;
}

export interface UserProfile {
  uid: string;
  role: "citizen" | "municipal_official";
  displayName: string;
  phone: string;
  trustScore: number; // 0-100, default 70
  subscribedZones: string[]; // List of neighborhood or sector names
}

export interface AIClassification {
  category: string; // e.g., "garbage_fire", "industrial_smoke", "construction_dust"
  severity: "low" | "medium" | "high" | "severe";
  confidence: number; // 0 to 1
  shortDescription: string;
}

export interface CitizenReport {
  id: string;
  reporterUid: string;
  reporterName?: string;
  photoURL: string;
  geopoint: GeoLocation;
  capturedAt: string; // ISO date string
  caption?: string; // Max 120 chars
  aiClassification: AIClassification;
  userCorrectedCategory?: string;
  status: "received" | "clustered" | "actioned";
  trustWeight: number; // calculated from user's trustScore
}

export interface SensorReading {
  id: string;
  source: "CPCB" | "OpenAQ";
  stationId: string;
  stationName?: string;
  geopoint: GeoLocation;
  pollutant: "PM2.5" | "PM10" | "NO2" | "SO2" | "CO" | "O3";
  value: number;
  unit: string; // e.g., "µg/m³" or "ppb"
  recordedAt: string; // ISO date string
  isMock: boolean;
}

export interface SatelliteHit {
  id: string;
  source: "FIRMS" | "Sentinel5P";
  geopoint: GeoLocation;
  confidence: number; // 0 to 1
  detectedAt: string; // ISO date string
  type: "thermal_anomaly" | "NO2_plume";
  isMock: boolean;
}

export interface ForecastEntry {
  hourOffset: number; // 0 to 23
  predictedAQI: number;
}

export interface Hotspot {
  id: string;
  center: GeoLocation;
  radiusMeters: number;
  severityScore: number; // 0-100
  confidenceScore: number; // 0-1
  primaryCategory: "garbage_fire" | "industrial_smoke" | "traffic_dust_haze" | "construction_dust" | "other";
  contributingSignals: {
    reportIds: string[];
    sensorReadingIds: string[];
    satelliteHitIds: string[];
  };
  forecast24h: ForecastEntry[];
  status: "new" | "acknowledged" | "dispatched" | "resolved";
  suggestedAction: string;
  plainLanguageBriefing: string;
  firstDetectedAt: string; // ISO date
  updatedAt: string; // ISO date
}

export interface Alert {
  id: string;
  hotspotId: string;
  channel: "dashboard" | "sms" | "whatsapp" | "email";
  recipient: string;
  sentAt: string; // ISO date string
  deliveryStatus: "pending" | "sent" | "failed" | "delivered";
}

// AQI Levels & Color Bands
export interface AQILevel {
  label: "Good" | "Satisfactory" | "Moderate" | "Poor" | "Very Poor" | "Severe";
  color: string;
  min: number;
  max: number;
}

export const AQI_RAMP: AQILevel[] = [
  { label: "Good", color: "#5FBF7A", min: 0, max: 50 },
  { label: "Satisfactory", color: "#A8CC5A", min: 51, max: 100 },
  { label: "Moderate", color: "#E8C547", min: 101, max: 200 },
  { label: "Poor", color: "#F0924A", min: 201, max: 300 },
  { label: "Very Poor", color: "#E15252", min: 301, max: 400 },
  { label: "Severe", color: "#8A1F3B", min: 401, max: 500 },
];

export function getAQILevel(aqi: number): AQILevel {
  return AQI_RAMP.find((level) => aqi <= level.max) || AQI_RAMP[AQI_RAMP.length - 1];
}
