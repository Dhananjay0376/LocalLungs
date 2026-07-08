/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  query,
  where,
  limit,
} from "firebase/firestore";
import { db, auth } from "../firebase";
import {
  UserProfile,
  CitizenReport,
  SensorReading,
  SatelliteHit,
  Hotspot,
  Alert,
} from "../types";

// Firebase Integration Error Handling Support (as required by Section 3)
export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Helper to determine if we should fallback to LocalStorage (e.g. offline, firestore unprovisioned, or permissions issue)
let useLocalStorageFallback = false;

// Import high-fidelity seed datasets representing Delhi NCR signatures
import {
  SEED_USERS,
  SEED_REPORTS,
  SEED_SENSOR_READINGS,
  SEED_SATELLITE_HITS,
  SEED_HOTSPOTS,
  SEED_ALERTS,
  seedDelhiNCRSignatureData,
} from "./seed";

const MOCK_USERS: UserProfile[] = SEED_USERS;
const MOCK_REPORTS: CitizenReport[] = SEED_REPORTS;
const MOCK_SENSOR_READINGS: SensorReading[] = SEED_SENSOR_READINGS;
const MOCK_SATELLITE_HITS: SatelliteHit[] = SEED_SATELLITE_HITS;
const MOCK_ALERTS: Alert[] = SEED_ALERTS;

// Helper to generate 24 hour predicted AQI forecast
const generateForecast = (baseAqi: number): { hourOffset: number; predictedAQI: number }[] => {
  const forecast = [];
  for (let i = 0; i < 24; i++) {
    // Simulate ambient temperature drop and morning traffic surge
    const hour = (new Date().getHours() + i) % 24;
    let factor = 1.0;
    if (hour >= 20 || hour <= 4) factor = 1.15; // inversion layer trapping
    if (hour >= 8 && hour <= 10) factor = 1.25; // morning rush hour
    if (hour >= 17 && hour <= 19) factor = 1.20; // evening rush hour
    if (hour >= 12 && hour <= 15) factor = 0.85; // afternoon solar mixing
    
    forecast.push({
      hourOffset: i,
      predictedAQI: Math.round(Math.max(20, baseAqi * factor + Math.sin(i / 2) * 15)),
    });
  }
  return forecast;
};

const MOCK_HOTSPOTS: Hotspot[] = SEED_HOTSPOTS;

// Initialize LocalStorage with seeds if empty
function initializeLocalStorage() {
  if (!localStorage.getItem("vayu_users")) {
    localStorage.setItem("vayu_users", JSON.stringify(MOCK_USERS));
  }
  if (!localStorage.getItem("vayu_reports")) {
    localStorage.setItem("vayu_reports", JSON.stringify(MOCK_REPORTS));
  }
  if (!localStorage.getItem("vayu_sensors")) {
    localStorage.setItem("vayu_sensors", JSON.stringify(MOCK_SENSOR_READINGS));
  }
  if (!localStorage.getItem("vayu_satellites")) {
    localStorage.setItem("vayu_satellites", JSON.stringify(MOCK_SATELLITE_HITS));
  }
  if (!localStorage.getItem("vayu_hotspots")) {
    localStorage.setItem("vayu_hotspots", JSON.stringify(MOCK_HOTSPOTS));
  }
  if (!localStorage.getItem("vayu_alerts")) {
    localStorage.setItem("vayu_alerts", JSON.stringify(MOCK_ALERTS));
  }
}

initializeLocalStorage();

// DATABASE SERVICE
export const DbService = {
  // Check if we are connected or if we should fallback
  async checkConnectionAndSeed() {
    // If no Firebase Auth user is active (e.g. demo mode), skip Firestore entirely.
    // Use local mock data so the demo experience is instant and permission-error free.
    if (!auth.currentUser) {
      console.log("No Firebase Auth user detected. Running in demo mode with local mock data.");
      useLocalStorageFallback = true;
      return;
    }

    try {
      // Perform a fast server-side fetch to verify actual connectivity to Firestore backend.
      // If we are completely offline or firestore is unreachable, this throws instantly.
      await getDocFromServer(doc(db, "hotspots", "connection_test"));
      
      // If we reach here, we are online. Proceed with checking/seeding.
      const testSnap = await getDocs(query(collection(db, "hotspots"), limit(1)));
      
      // If Firestore is completely empty, let's write our seeds!
      if (testSnap.empty) {
        console.log("Firestore database is empty. Seeding initial environmental data...");
        
        // Seed Users
        for (const user of MOCK_USERS) {
          await setDoc(doc(db, "users", user.uid), user);
        }
        // Seed Reports
        for (const report of MOCK_REPORTS) {
          await setDoc(doc(db, "reports", report.id), report);
        }
        // Seed Sensors
        for (const r of MOCK_SENSOR_READINGS) {
          await setDoc(doc(db, "sensorReadings", r.id), r);
        }
        // Seed Satellite
        for (const s of MOCK_SATELLITE_HITS) {
          await setDoc(doc(db, "satelliteHits", s.id), s);
        }
        // Seed Hotspots
        for (const h of MOCK_HOTSPOTS) {
          await setDoc(doc(db, "hotspots", h.id), h);
        }
        // Seed Alerts
        for (const a of MOCK_ALERTS) {
          await setDoc(doc(db, "alerts", a.id), a);
        }
        console.log("Firestore database successfully seeded!");
      }
      useLocalStorageFallback = false;
    } catch (err) {
      console.warn("Firestore connection failed, unprovisioned, or unreachable. Switching to robust client-side LocalStorage fallback:", err);
      useLocalStorageFallback = true;
    }
  },

  // USERS
  async getUserProfile(uid: string): Promise<UserProfile | null> {
    // Always serve from local mock data for the demo user or when in fallback mode
    if (useLocalStorageFallback || uid === "demo_dhananjay") {
      const users: UserProfile[] = JSON.parse(localStorage.getItem("vayu_users") || "[]");
      return users.find((u) => u.uid === uid) || null;
    }
    try {
      const docRef = doc(db, "users", uid);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return snap.data() as UserProfile;
      }
      return null;
    } catch {
      const users: UserProfile[] = JSON.parse(localStorage.getItem("vayu_users") || "[]");
      return users.find((u) => u.uid === uid) || null;
    }
  },

  async createUserProfile(uid: string, profile: Omit<UserProfile, "uid">): Promise<UserProfile> {
    const fullProfile = { uid, ...profile };
    if (useLocalStorageFallback) {
      const users: UserProfile[] = JSON.parse(localStorage.getItem("vayu_users") || "[]");
      // Remove duplicates
      const filtered = users.filter((u) => u.uid !== uid);
      filtered.push(fullProfile);
      localStorage.setItem("vayu_users", JSON.stringify(filtered));
      return fullProfile;
    }
    try {
      await setDoc(doc(db, "users", uid), fullProfile);
      return fullProfile;
    } catch {
      const users: UserProfile[] = JSON.parse(localStorage.getItem("vayu_users") || "[]");
      const filtered = users.filter((u) => u.uid !== uid);
      filtered.push(fullProfile);
      localStorage.setItem("vayu_users", JSON.stringify(filtered));
      return fullProfile;
    }
  },

  // CITIZEN REPORTS
  async getReports(): Promise<CitizenReport[]> {
    if (useLocalStorageFallback) {
      return JSON.parse(localStorage.getItem("vayu_reports") || "[]");
    }
    try {
      const snap = await getDocs(collection(db, "reports"));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CitizenReport);
    } catch {
      return JSON.parse(localStorage.getItem("vayu_reports") || "[]");
    }
  },

  async addReport(report: Omit<CitizenReport, "id">): Promise<CitizenReport> {
    const id = `report_${Date.now()}`;
    const newReport = { id, ...report };
    if (useLocalStorageFallback) {
      const reports = JSON.parse(localStorage.getItem("vayu_reports") || "[]");
      reports.unshift(newReport);
      localStorage.setItem("vayu_reports", JSON.stringify(reports));
      
      // Auto trigger smart background clustering to create/update hotspots!
      await this.recalculateHotspots();
      return newReport;
    }
    try {
      await setDoc(doc(db, "reports", id), newReport);
      await this.recalculateHotspots();
      return newReport;
    } catch {
      const reports = JSON.parse(localStorage.getItem("vayu_reports") || "[]");
      reports.unshift(newReport);
      localStorage.setItem("vayu_reports", JSON.stringify(reports));
      await this.recalculateHotspots();
      return newReport;
    }
  },

  async updateReportStatus(reportId: string, status: "received" | "clustered" | "actioned"): Promise<void> {
    if (useLocalStorageFallback) {
      const reports: CitizenReport[] = JSON.parse(localStorage.getItem("vayu_reports") || "[]");
      const r = reports.find((rep) => rep.id === reportId);
      if (r) {
        r.status = status;
        localStorage.setItem("vayu_reports", JSON.stringify(reports));
      }
      return;
    }
    try {
      await updateDoc(doc(db, "reports", reportId), { status });
    } catch {
      const reports: CitizenReport[] = JSON.parse(localStorage.getItem("vayu_reports") || "[]");
      const r = reports.find((rep) => rep.id === reportId);
      if (r) {
        r.status = status;
        localStorage.setItem("vayu_reports", JSON.stringify(reports));
      }
    }
  },

  // HOTSPOTS
  async getHotspots(): Promise<Hotspot[]> {
    if (useLocalStorageFallback) {
      return JSON.parse(localStorage.getItem("vayu_hotspots") || "[]");
    }
    try {
      const snap = await getDocs(collection(db, "hotspots"));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Hotspot);
    } catch {
      return JSON.parse(localStorage.getItem("vayu_hotspots") || "[]");
    }
  },

  async updateHotspotStatus(hotspotId: string, status: Hotspot["status"]): Promise<void> {
    if (useLocalStorageFallback) {
      const hotspots: Hotspot[] = JSON.parse(localStorage.getItem("vayu_hotspots") || "[]");
      const h = hotspots.find((hot) => hot.id === hotspotId);
      if (h) {
        h.status = status;
        h.updatedAt = new Date().toISOString();
        localStorage.setItem("vayu_hotspots", JSON.stringify(hotspots));
      }
      return;
    }
    try {
      await updateDoc(doc(db, "hotspots", hotspotId), {
        status,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      const hotspots: Hotspot[] = JSON.parse(localStorage.getItem("vayu_hotspots") || "[]");
      const h = hotspots.find((hot) => hot.id === hotspotId);
      if (h) {
        h.status = status;
        h.updatedAt = new Date().toISOString();
        localStorage.setItem("vayu_hotspots", JSON.stringify(hotspots));
      }
    }
  },

  // SENSORS & SATELLITE
  async getSensorReadings(): Promise<SensorReading[]> {
    if (useLocalStorageFallback) {
      return JSON.parse(localStorage.getItem("vayu_sensors") || "[]");
    }
    try {
      const snap = await getDocs(collection(db, "sensorReadings"));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SensorReading);
    } catch {
      return JSON.parse(localStorage.getItem("vayu_sensors") || "[]");
    }
  },

  async getSatelliteHits(): Promise<SatelliteHit[]> {
    if (useLocalStorageFallback) {
      return JSON.parse(localStorage.getItem("vayu_satellites") || "[]");
    }
    try {
      const snap = await getDocs(collection(db, "satelliteHits"));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SatelliteHit);
    } catch {
      return JSON.parse(localStorage.getItem("vayu_satellites") || "[]");
    }
  },

  // ALERTS
  async getAlerts(): Promise<Alert[]> {
    if (useLocalStorageFallback) {
      return JSON.parse(localStorage.getItem("vayu_alerts") || "[]");
    }
    try {
      const snap = await getDocs(collection(db, "alerts"));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Alert);
    } catch {
      return JSON.parse(localStorage.getItem("vayu_alerts") || "[]");
    }
  },

  async addAlert(alert: Omit<Alert, "id">): Promise<Alert> {
    const id = `alert_${Date.now()}`;
    const newAlert = { id, ...alert };
    if (useLocalStorageFallback) {
      const alerts = JSON.parse(localStorage.getItem("vayu_alerts") || "[]");
      alerts.unshift(newAlert);
      localStorage.setItem("vayu_alerts", JSON.stringify(alerts));
      return newAlert;
    }
    try {
      await setDoc(doc(db, "alerts", id), newAlert);
      return newAlert;
    } catch {
      const alerts = JSON.parse(localStorage.getItem("vayu_alerts") || "[]");
      alerts.unshift(newAlert);
      localStorage.setItem("vayu_alerts", JSON.stringify(alerts));
      return newAlert;
    }
  },

  // Simple background AI pipeline simulations to keep the app highly active and realistic
  async recalculateHotspots(): Promise<void> {
    let reports: CitizenReport[];
    let hotspots: Hotspot[];
    let alerts: Alert[];

    if (useLocalStorageFallback) {
      reports = JSON.parse(localStorage.getItem("vayu_reports") || "[]");
      hotspots = JSON.parse(localStorage.getItem("vayu_hotspots") || "[]");
      alerts = JSON.parse(localStorage.getItem("vayu_alerts") || "[]");
    } else {
      try {
        const rSnap = await getDocs(collection(db, "reports"));
        reports = rSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as CitizenReport);

        const hSnap = await getDocs(collection(db, "hotspots"));
        hotspots = hSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Hotspot);

        const aSnap = await getDocs(collection(db, "alerts"));
        alerts = aSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Alert);
      } catch (err) {
        console.warn("Firestore error in recalculateHotspots, falling back:", err);
        reports = JSON.parse(localStorage.getItem("vayu_reports") || "[]");
        hotspots = JSON.parse(localStorage.getItem("vayu_hotspots") || "[]");
        alerts = JSON.parse(localStorage.getItem("vayu_alerts") || "[]");
      }
    }

    // Check if any report is newly created and not yet clustered
    const unclustered = reports.filter((r) => r.status === "received");
    if (unclustered.length === 0) return;

    const updatedReports = [...reports];
    const updatedHotspots = [...hotspots];
    const updatedAlerts = [...alerts];

    unclustered.forEach((r) => {
      // Find if there is an existing hotspot within 1.5km (0.015 lat/lng units approx)
      const nearbyHotspot = updatedHotspots.find((h) => {
        const latDiff = Math.abs(h.center.latitude - r.geopoint.latitude);
        const lngDiff = Math.abs(h.center.longitude - r.geopoint.longitude);
        return latDiff < 0.015 && lngDiff < 0.015;
      });

      // Find the index of this report in updatedReports to change its status
      const repIdx = updatedReports.findIndex((u) => u.id === r.id);

      if (nearbyHotspot) {
        // Add report to existing hotspot
        if (!nearbyHotspot.contributingSignals.reportIds.includes(r.id)) {
          nearbyHotspot.contributingSignals.reportIds.push(r.id);
          // Increase severity and confidence
          nearbyHotspot.severityScore = Math.min(100, nearbyHotspot.severityScore + 8);
          nearbyHotspot.confidenceScore = Math.min(1.0, nearbyHotspot.confidenceScore + 0.08);
          nearbyHotspot.updatedAt = new Date().toISOString();
          nearbyHotspot.plainLanguageBriefing += `\n- Multi-report cluster update: verified by subsequent citizen report with trust weight ${r.trustWeight}.`;
        }
        if (repIdx !== -1) updatedReports[repIdx].status = "clustered";
      } else {
        // Create a new hotspot from this report
        const newHotspotId = `hotspot_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const newHotspot: Hotspot = {
          id: newHotspotId,
          center: r.geopoint,
          radiusMeters: 300,
          severityScore: r.aiClassification.severity === "severe" ? 90 : r.aiClassification.severity === "high" ? 75 : 50,
          confidenceScore: r.aiClassification.confidence,
          primaryCategory: (r.aiClassification.category as any) || "other",
          contributingSignals: {
            reportIds: [r.id],
            sensorReadingIds: [],
            satelliteHitIds: [],
          },
          forecast24h: generateForecast(r.aiClassification.severity === "severe" ? 350 : 220),
          status: "new",
          suggestedAction: r.aiClassification.category === "garbage_fire"
            ? "Dispatch municipal chemical extinguisher and issue a solid waste burning penalty ticket."
            : r.aiClassification.category === "industrial_smoke"
            ? "Deploy inspector team to audit factory compliance and check emission scrubbers."
            : "Deploy anti-smog water sprinklers and vacuum cleaners.",
          plainLanguageBriefing: `New hotspot identified via citizen-reported photo (${Math.round(r.aiClassification.confidence * 100)}% AI confidence) in nearby neighborhood. Ground reports state: "${r.caption || "No caption provided"}". Environmental risk is set to ${r.aiClassification.severity.toUpperCase()}.`,
          firstDetectedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        updatedHotspots.unshift(newHotspot);
        if (repIdx !== -1) updatedReports[repIdx].status = "clustered";

        // Auto trigger a system alert in the database
        const newAlert: Alert = {
          id: `alert_${Date.now()}`,
          hotspotId: newHotspot.id,
          channel: "dashboard",
          recipient: "Municipal Control Room Dispatcher",
          sentAt: new Date().toISOString(),
          deliveryStatus: "delivered",
        };
        updatedAlerts.unshift(newAlert);
      }
    });

    // Write updated state to the active storage system
    if (useLocalStorageFallback) {
      localStorage.setItem("vayu_reports", JSON.stringify(updatedReports));
      localStorage.setItem("vayu_hotspots", JSON.stringify(updatedHotspots));
      localStorage.setItem("vayu_alerts", JSON.stringify(updatedAlerts));
    } else {
      try {
        const promises: Promise<any>[] = [];
        // Save reports whose status changed to clustered
        for (const r of updatedReports) {
          promises.push(setDoc(doc(db, "reports", r.id), r));
        }
        // Save hotspots (which include new/modified ones)
        for (const h of updatedHotspots) {
          promises.push(setDoc(doc(db, "hotspots", h.id), h));
        }
        // Save alerts
        for (const a of updatedAlerts) {
          promises.push(setDoc(doc(db, "alerts", a.id), a));
        }
        await Promise.all(promises);
      } catch (err) {
        console.error("Failed writing clustered hotspots to Firestore, falling back to localStorage:", err);
        localStorage.setItem("vayu_reports", JSON.stringify(updatedReports));
        localStorage.setItem("vayu_hotspots", JSON.stringify(updatedHotspots));
        localStorage.setItem("vayu_alerts", JSON.stringify(updatedAlerts));
      }
    }
  },

  // Reset and force-seed the 3 high-fidelity signature Delhi NCR hotspots across both storage channels
  async forceSeedSignatureDelhiNCR() {
    console.log("[DbService] Force seeding signature Delhi NCR dataset across client and cloud storage...");
    
    // Clear and overwrite LocalStorage
    localStorage.setItem("vayu_users", JSON.stringify(SEED_USERS));
    localStorage.setItem("vayu_reports", JSON.stringify(SEED_REPORTS));
    localStorage.setItem("vayu_sensors", JSON.stringify(SEED_SENSOR_READINGS));
    localStorage.setItem("vayu_satellites", JSON.stringify(SEED_SATELLITE_HITS));
    localStorage.setItem("vayu_hotspots", JSON.stringify(SEED_HOTSPOTS));
    localStorage.setItem("vayu_alerts", JSON.stringify(SEED_ALERTS));
    
    if (!useLocalStorageFallback) {
      try {
        await seedDelhiNCRSignatureData();
      } catch (err) {
        console.error("[DbService] Firestore seeding failed in force seed, falls back to LocalStorage-only seed:", err);
      }
    }
  },
};
