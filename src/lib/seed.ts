/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { Hotspot, CitizenReport, SensorReading, SatelliteHit, Alert, UserProfile } from "../types";

// Seed images
const GARBAGE_FIRE_IMAGE = "/src/assets/images/garbage_fire_smoke_1783499156120.jpg";
const INDUSTRIAL_SMOKE_IMAGE = "/src/assets/images/industrial_smoke_smog_1783499189245.jpg";
const TRAFFIC_HAZE_IMAGE = "/src/assets/images/traffic_dust_haze_1783499208804.jpg";

// Custom forecast generators (smooth, non-random, scientifically plausible)
export const generateBhalswaForecast = (): { hourOffset: number; predictedAQI: number }[] => {
  const currentHour = new Date().getHours();
  const forecast = [];
  for (let i = 0; i < 24; i++) {
    const hourOfDay = (currentHour + i) % 24;
    // Peak at 3:00 AM due to thermal inversion capping.
    const diff = Math.min(Math.abs(hourOfDay - 3), 24 - Math.abs(hourOfDay - 3));
    const predictedAQI = Math.round(330 + 140 * Math.exp(-0.5 * Math.pow(diff / 4, 2)));
    forecast.push({ hourOffset: i, predictedAQI });
  }
  return forecast;
};

export const generateOkhlaForecast = (): { hourOffset: number; predictedAQI: number }[] => {
  const currentHour = new Date().getHours();
  const forecast = [];
  for (let i = 0; i < 24; i++) {
    const hourOfDay = (currentHour + i) % 24;
    // Peak at 1:00 AM due to night factory operation venting and low winds.
    const diff = Math.min(Math.abs(hourOfDay - 1), 24 - Math.abs(hourOfDay - 1));
    const predictedAQI = Math.round(340 + 130 * Math.exp(-0.5 * Math.pow(diff / 3.5, 2)));
    forecast.push({ hourOffset: i, predictedAQI });
  }
  return forecast;
};

export const generateAnandViharForecast = (): { hourOffset: number; predictedAQI: number }[] => {
  const currentHour = new Date().getHours();
  const forecast = [];
  for (let i = 0; i < 24; i++) {
    const hourOfDay = (currentHour + i) % 24;
    // Classic double peak for rush hours: 9:00 AM and 6:00 PM (18:00)
    const diffMorning = Math.min(Math.abs(hourOfDay - 9), 24 - Math.abs(hourOfDay - 9));
    const diffEvening = Math.min(Math.abs(hourOfDay - 18), 24 - Math.abs(hourOfDay - 18));
    
    const morningPeak = 150 * Math.exp(-0.5 * Math.pow(diffMorning / 2, 2));
    const eveningPeak = 140 * Math.exp(-0.5 * Math.pow(diffEvening / 2, 2));
    
    const predictedAQI = Math.round(230 + morningPeak + eveningPeak);
    forecast.push({ hourOffset: i, predictedAQI });
  }
  return forecast;
};

// Generates an ambient random-walk background forecast
export const generateAmbientForecast = (baseAqi: number): { hourOffset: number; predictedAQI: number }[] => {
  const currentHour = new Date().getHours();
  const forecast = [];
  for (let i = 0; i < 24; i++) {
    const hourOfDay = (currentHour + i) % 24;
    let factor = 1.0;
    if (hourOfDay >= 21 || hourOfDay <= 4) factor = 1.12; // inversion trapping
    if (hourOfDay >= 8 && hourOfDay <= 10) factor = 1.18; // morning rush hour
    if (hourOfDay >= 12 && hourOfDay <= 15) factor = 0.88; // afternoon mixing
    forecast.push({
      hourOffset: i,
      predictedAQI: Math.round(Math.max(40, baseAqi * factor + Math.sin(i / 1.5) * 12)),
    });
  }
  return forecast;
};

// Base Users
export const SEED_USERS: UserProfile[] = [
  {
    uid: "official_sandeep",
    role: "municipal_official",
    displayName: "Dr. Sandeep Kumar",
    phone: "+91 98765 43210",
    trustScore: 100,
    subscribedZones: ["North Delhi", "Southeast Delhi", "East Delhi"],
  },
  {
    uid: "demo_dhananjay",
    role: "citizen",
    displayName: "Dhananjay Narula",
    phone: "+91 98765 43210",
    trustScore: 95,
    subscribedZones: ["North Delhi", "Southeast Delhi"],
  },
  {
    uid: "citizen_aarav",
    role: "citizen",
    displayName: "Aarav Sharma",
    phone: "+91 91234 56789",
    trustScore: 85,
    subscribedZones: ["North Delhi"],
  },
];

// Reports
export const SEED_REPORTS: CitizenReport[] = [
  // Bhalswa Landfill (North Delhi)
  {
    id: "report_bhalswa_1",
    reporterUid: "demo_dhananjay",
    reporterName: "Dhananjay Narula",
    photoURL: GARBAGE_FIRE_IMAGE,
    geopoint: { latitude: 28.7415, longitude: 77.1625 },
    capturedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(), // 3h ago
    caption: "Thick, black toxic smoke rising from the Bhalswa Landfill slopes. Smells heavily of burning plastic!",
    aiClassification: {
      category: "garbage_fire",
      severity: "severe",
      confidence: 0.95,
      shortDescription: "Thick toxic smoke column from municipal solid waste.",
    },
    status: "clustered",
    trustWeight: 0.95,
  },
  {
    id: "report_bhalswa_2",
    reporterUid: "citizen_karan",
    reporterName: "Karan Singh",
    photoURL: GARBAGE_FIRE_IMAGE,
    geopoint: { latitude: 28.7398, longitude: 77.1650 },
    capturedAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(), // 1h ago
    caption: "Landfill is on fire again. Wind carrying plastic smell towards GT Karnal Road. Severe breathing issues.",
    aiClassification: {
      category: "garbage_fire",
      severity: "high",
      confidence: 0.92,
      shortDescription: "Open polymer and municipal refuse combustion.",
    },
    status: "clustered",
    trustWeight: 0.90,
  },
  // Okhla (Southeast Delhi)
  {
    id: "report_okhla_1",
    reporterUid: "citizen_neha",
    reporterName: "Neha Patel",
    photoURL: INDUSTRIAL_SMOKE_IMAGE,
    geopoint: { latitude: 28.5340, longitude: 77.2615 },
    capturedAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(), // 18h ago
    caption: "Unfiltered furnace soot pouring from Okhla stamping factories at night. Balconies covered in black grime.",
    aiClassification: {
      category: "industrial_smoke",
      severity: "severe",
      confidence: 0.93,
      shortDescription: "Unfiltered carbonaceous particulate plume from manufacturing unit.",
    },
    status: "clustered",
    trustWeight: 0.80,
  },
  {
    id: "report_okhla_2",
    reporterUid: "citizen_amit",
    reporterName: "Amit Verma",
    photoURL: INDUSTRIAL_SMOKE_IMAGE,
    geopoint: { latitude: 28.5365, longitude: 77.2650 },
    capturedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), // 6h ago
    caption: "Thick chemical haze hanging over Okhla Phase II. Constant metal/acid smell in the air.",
    aiClassification: {
      category: "industrial_smoke",
      severity: "high",
      confidence: 0.89,
      shortDescription: "Chemical exhaust emission plume.",
    },
    status: "clustered",
    trustWeight: 0.85,
  },
  // Anand Vihar (East Delhi)
  {
    id: "report_anand_vihar_1",
    reporterUid: "demo_dhananjay",
    reporterName: "Dhananjay Narula",
    photoURL: TRAFFIC_HAZE_IMAGE,
    geopoint: { latitude: 28.6482, longitude: 77.3150 },
    capturedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2h ago
    caption: "Severe diesel bus exhaust combined with road construction dust storm at Anand Vihar ISBT interchange.",
    aiClassification: {
      category: "traffic_dust_haze",
      severity: "high",
      confidence: 0.88,
      shortDescription: "Suspended road dust and heavy diesel particulates.",
    },
    status: "clustered",
    trustWeight: 0.95,
  },
  {
    id: "report_anand_vihar_2",
    reporterUid: "citizen_sneha",
    reporterName: "Sneha Sen",
    photoURL: TRAFFIC_HAZE_IMAGE,
    geopoint: { latitude: 28.6465, longitude: 77.3170 },
    capturedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(), // 45m ago
    caption: "Dust is unbearable near Anand Vihar Metro. Zero visibility. Constant coughing and throat irritation.",
    aiClassification: {
      category: "traffic_dust_haze",
      severity: "severe",
      confidence: 0.85,
      shortDescription: "Dense particulate traffic-dust smog trap.",
    },
    status: "clustered",
    trustWeight: 0.75,
  },
];

// Helper to scatter background elements across Delhi NCR
const getRandomInNCR = (minLat = 28.40, maxLat = 28.90, minLng = 76.85, maxLng = 77.40) => {
  const latitude = Number((Math.random() * (maxLat - minLat) + minLat).toFixed(4));
  const longitude = Number((Math.random() * (maxLng - minLng) + minLng).toFixed(4));
  return { latitude, longitude };
};

// Background Sensor Readings
const createBackgroundSensors = (): SensorReading[] => {
  const sensors: SensorReading[] = [];
  const stations = [
    { name: "Dwarka Sector 8 CPCB", code: "CPCB_DWARKA_8" },
    { name: "Rohini Sector 16 CPCB", code: "CPCB_ROHINI_16" },
    { name: "RK Puram Delhi CPCB", code: "CPCB_RK_PURAM" },
    { name: "Siri Fort Delhi CPCB", code: "CPCB_SIRI_FORT" },
    { name: "Mandir Marg OpenAQ Station", code: "OAQ_MANDIR_MARG" },
    { name: "Lodhi Road OpenAQ Station", code: "OAQ_LODHI_ROAD" },
    { name: "Bawana Industrial CPCB", code: "CPCB_BAWANA" },
    { name: "Narela Industrial CPCB", code: "CPCB_NARELA" },
    { name: "Gurugram Sector 51 OpenAQ", code: "OAQ_GURUGRAM_51" },
    { name: "Faridabad Sector 16 CPCB", code: "CPCB_FARIDABAD_16" }
  ];

  stations.forEach((station, idx) => {
    sensors.push({
      id: `sensor_bg_${idx}`,
      source: Math.random() > 0.4 ? "CPCB" : "OpenAQ",
      stationId: station.code,
      stationName: station.name,
      geopoint: getRandomInNCR(),
      pollutant: "PM2.5",
      value: Math.floor(Math.random() * (360 - 140) + 140), // Realistic Delhi AQI readings
      unit: "µg/m³",
      recordedAt: new Date(Date.now() - Math.random() * 4 * 60 * 60 * 1000).toISOString(),
      isMock: true,
    });
  });

  // Add the specific signature Anand Vihar CPCB station
  sensors.push({
    id: "sensor_anand_vihar_cpcb",
    source: "CPCB",
    stationId: "CPCB_ANAND_VIHAR",
    stationName: "Anand Vihar ISBT CPCB Monitor",
    geopoint: { latitude: 28.6468, longitude: 77.3160 },
    pollutant: "PM2.5",
    value: 425,
    unit: "µg/m³",
    recordedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    isMock: true,
  });

  return sensors;
};

// Background Satellite Hits
const createBackgroundSatellites = (): SatelliteHit[] => {
  const satellites: SatelliteHit[] = [];
  
  // Create 10 scattered background hits
  for (let i = 0; i < 10; i++) {
    const isThermal = Math.random() > 0.5;
    satellites.push({
      id: `sat_bg_${i}`,
      source: isThermal ? "FIRMS" : "Sentinel5P",
      geopoint: getRandomInNCR(),
      confidence: Number((Math.random() * (0.94 - 0.60) + 0.60).toFixed(2)),
      detectedAt: new Date(Date.now() - Math.random() * 12 * 60 * 60 * 1000).toISOString(),
      type: isThermal ? "thermal_anomaly" : "NO2_plume",
      isMock: true,
    });
  }

  // Add Bhalswa FIRMS Hit
  satellites.push({
    id: "sat_bhalswa_firms",
    source: "FIRMS",
    geopoint: { latitude: 28.7412, longitude: 77.1645 },
    confidence: 0.96,
    detectedAt: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString(),
    type: "thermal_anomaly",
    isMock: true,
  });

  // Add Okhla Sentinel-5P Hit
  satellites.push({
    id: "sat_okhla_s5p",
    source: "Sentinel5P",
    geopoint: { latitude: 28.5360, longitude: 77.2645 },
    confidence: 0.90,
    detectedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    type: "NO2_plume",
    isMock: true,
  });

  return satellites;
};

export const SEED_SENSOR_READINGS = createBackgroundSensors();
export const SEED_SATELLITE_HITS = createBackgroundSatellites();

// Hotspots
export const SEED_HOTSPOTS: Hotspot[] = [
  {
    id: "hotspot_bhalswa",
    center: { latitude: 28.7408, longitude: 77.1638 },
    radiusMeters: 550,
    severityScore: 88,
    confidenceScore: 0.94,
    primaryCategory: "garbage_fire",
    contributingSignals: {
      reportIds: ["report_bhalswa_1", "report_bhalswa_2"],
      sensorReadingIds: [],
      satelliteHitIds: ["sat_bhalswa_firms"],
    },
    forecast24h: generateBhalswaForecast(),
    status: "new",
    suggestedAction: "Mobilize North Delhi fire tenders equipped with chemical fire-retardant foam to landfill Sector 4; deploy localized misting sprays.",
    plainLanguageBriefing: "Active hazardous landfill combustion at Bhalswa Landfill in North Delhi. Flagged via Sentinel thermal anomaly (96% confidence) and multiple urgent citizen smoke reports. PM2.5 levels downwind are critical.",
    firstDetectedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "hotspot_okhla",
    center: { latitude: 28.5352, longitude: 77.2630 },
    radiusMeters: 650,
    severityScore: 92,
    confidenceScore: 0.89,
    primaryCategory: "industrial_smoke",
    contributingSignals: {
      reportIds: ["report_okhla_1", "report_okhla_2"],
      sensorReadingIds: [],
      satelliteHitIds: ["sat_okhla_s5p"],
    },
    forecast24h: generateOkhlaForecast(),
    status: "acknowledged",
    suggestedAction: "Dispatch DPCC compliance inspectors to Okhla Phase II metal stamping units. Audit exhaust scrubbers on Plot 45 and issue stop-work citations if filters are offline.",
    plainLanguageBriefing: "Active industrial emission cluster near Okhla Industrial Area Phase II. Validated via persistent Sentinel-5P NO2 satellite plume index and repeated neighborhood complaints over several days.",
    firstDetectedAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "hotspot_anand_vihar",
    center: { latitude: 28.6475, longitude: 77.3158 },
    radiusMeters: 450,
    severityScore: 78,
    confidenceScore: 0.82,
    primaryCategory: "traffic_dust_haze",
    contributingSignals: {
      reportIds: ["report_anand_vihar_1", "report_anand_vihar_2"],
      sensorReadingIds: ["sensor_anand_vihar_cpcb"],
      satelliteHitIds: [],
    },
    forecast24h: generateAnandViharForecast(),
    status: "dispatched",
    suggestedAction: "Deploy three mechanical sweeper trucks and direct environmental enforcement to turn on the primary anti-smog water guns around ISBT circle.",
    plainLanguageBriefing: "Severe junction smog trap near Anand Vihar ISBT interchange. Driven by local CPCB ground station reporting a PM2.5 spike of 425 µg/m³ coupled with geolocated citizen dust-photo reports of bus fumes.",
    firstDetectedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

// Alerts
export const SEED_ALERTS: Alert[] = [
  {
    id: "alert_bhalswa_1",
    hotspotId: "hotspot_bhalswa",
    channel: "sms",
    recipient: "GT Karnal Road Resident Welfare Association",
    sentAt: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString(),
    deliveryStatus: "delivered",
  },
  {
    id: "alert_okhla_1",
    hotspotId: "hotspot_okhla",
    channel: "dashboard",
    recipient: "DPCC Inspector Zone 5 (Southeast)",
    sentAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    deliveryStatus: "delivered",
  },
  {
    id: "alert_anand_vihar_1",
    hotspotId: "hotspot_anand_vihar",
    channel: "whatsapp",
    recipient: "ISBT Delhi Transit Authority Control",
    sentAt: new Date(Date.now() - 1.5 * 60 * 60 * 1000).toISOString(),
    deliveryStatus: "delivered",
  },
];

// Seeding engine function (runnable in client AND server)
export async function seedDelhiNCRSignatureData() {
  console.log("[Seeding Engine] Clearing and seeding signature Delhi NCR dataset...");

  try {
    // 1. Clean existing records defensively (to avoid duplicates or mixing with stale generic mock data)
    const collectionsToClean = ["users", "reports", "sensorReadings", "satelliteHits", "hotspots", "alerts"];
    for (const colName of collectionsToClean) {
      const snap = await getDocs(collection(db, colName));
      for (const d of snap.docs) {
        await deleteDoc(doc(db, colName, d.id));
      }
    }
    console.log("[Seeding Engine] Cleared all existing Firestore collections.");

    // 2. Upload Seed Users
    for (const u of SEED_USERS) {
      await setDoc(doc(db, "users", u.uid), u);
    }
    console.log(`[Seeding Engine] Seeded ${SEED_USERS.length} users.`);

    // 3. Upload Seed Reports
    for (const r of SEED_REPORTS) {
      await setDoc(doc(db, "reports", r.id), r);
    }
    console.log(`[Seeding Engine] Seeded ${SEED_REPORTS.length} citizen reports.`);

    // 4. Upload Sensor Readings
    for (const s of SEED_SENSOR_READINGS) {
      await setDoc(doc(db, "sensorReadings", s.id), s);
    }
    console.log(`[Seeding Engine] Seeded ${SEED_SENSOR_READINGS.length} sensor readings.`);

    // 5. Upload Satellite Hits
    for (const sat of SEED_SATELLITE_HITS) {
      await setDoc(doc(db, "satelliteHits", sat.id), sat);
    }
    console.log(`[Seeding Engine] Seeded ${SEED_SATELLITE_HITS.length} satellite hits.`);

    // 6. Upload Hotspots
    for (const h of SEED_HOTSPOTS) {
      await setDoc(doc(db, "hotspots", h.id), h);
    }
    console.log(`[Seeding Engine] Seeded ${SEED_HOTSPOTS.length} signature hotspots with smooth forecast curves.`);

    // 7. Upload Alerts
    for (const a of SEED_ALERTS) {
      await setDoc(doc(db, "alerts", a.id), a);
    }
    console.log(`[Seeding Engine] Seeded ${SEED_ALERTS.length} alerts.`);

    console.log("[Seeding Engine] Database seeding complete! Signature Delhi NCR demo data is active.");
  } catch (error) {
    console.error("[Seeding Engine Failure] Error seeding Firestore:", error);
    throw error;
  }
}

// Node.js executable context check
if (typeof process !== "undefined" && process.argv && process.argv[1]?.endsWith("seed.ts")) {
  console.log("[Seeding Engine] Invoking seed script from command-line execution...");
  seedDelhiNCRSignatureData()
    .then(() => {
      console.log("[Seeding Engine] CLI Seeding completed successfully. Exiting.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("[Seeding Engine] CLI Seeding failed:", err);
      process.exit(1);
    });
}
