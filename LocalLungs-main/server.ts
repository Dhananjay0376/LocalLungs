/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { onSnapshot, collection, doc, updateDoc } from "firebase/firestore";
import { db } from "./src/firebase";
import fs from "fs";

// Load environment variables from .env
dotenv.config();

const app = express();
const PORT = 3000;

// Increase body parser limit for base64 image uploads
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb", extended: true }));

// Initialize Gemini SDK with User-Agent telemetry
let ai: GoogleGenAI | null = null;
const apiKey = process.env.GEMINI_API_KEY;

if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  console.log("Gemini API initialized successfully.");
} else {
  console.warn("GEMINI_API_KEY is not defined. Falling back to high-fidelity mock classification.");
}

// API endpoint for image classification
app.post("/api/classify", async (req, res) => {
  const { image, name } = req.body;

  if (!image) {
    return res.status(400).json({ error: "Missing image data" });
  }

  // Fallback if API Key is not set or SDK is not initialized
  if (!ai) {
    console.log("No Gemini API key configured. Executing fallback matching heuristics.");
    const imageNameLower = (name || "").toLowerCase();
    
    // Simple heuristic matcher
    let category = "other";
    let severity = "medium";
    let confidence = 0.85;
    let shortDescription = "Citizen uploaded photo of an atmospheric emission plume.";

    if (imageNameLower.includes("garbage") || imageNameLower.includes("dump") || imageNameLower.includes("trash") || imageNameLower.includes("fire")) {
      category = "garbage_fire";
      severity = "high";
      shortDescription = "Open-air polymer and household solid waste burning.";
    } else if (imageNameLower.includes("industrial") || imageNameLower.includes("factory") || imageNameLower.includes("smoke") || imageNameLower.includes("stack")) {
      category = "industrial_smoke";
      severity = "severe";
      shortDescription = "Dense toxic smelting emissions containing unburnt soot.";
    } else if (imageNameLower.includes("traffic") || imageNameLower.includes("dust") || imageNameLower.includes("road")) {
      category = "traffic_dust_haze";
      severity = "medium";
      shortDescription = "Suspended road dust mixed with vehicle emissions.";
    } else if (imageNameLower.includes("construct")) {
      category = "construction_dust";
      severity = "high";
      shortDescription = "Coarse construction material dust suspended in atmosphere.";
    }

    return res.json({
      category,
      severity,
      confidence,
      shortDescription,
    });
  }

  try {
    // Parse the data URL
    const matches = image.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
    let mimeType = "image/jpeg";
    let base64Data = image;

    if (matches && matches.length === 3) {
      mimeType = matches[1];
      base64Data = matches[2];
    }

    console.log(`Sending image of type ${mimeType} to Gemini for optical classification.`);

    const schema = {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description: "Must be one of: 'garbage_fire', 'industrial_smoke', 'traffic_dust_haze', 'construction_dust', or 'other'.",
        },
        severity: {
          type: Type.STRING,
          description: "Must be one of: 'low', 'medium', 'high', 'severe'.",
        },
        confidence: {
          type: Type.NUMBER,
          description: "Confidence level of classification between 0.0 and 1.0.",
        },
        shortDescription: {
          type: Type.STRING,
          description: "A professional and concise description of the air pollution, fire, or plume observed in the image (max 100 characters).",
        },
      },
      required: ["category", "severity", "confidence", "shortDescription"],
    };

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        {
          text: `You are an expert optical air quality classification model. Your job is to analyze this uploaded image and classify the primary air pollution event or source into exactly one of these five categories:

1. 'garbage_fire':
   - Any open-air or localized fire, trash burning, landfill fires, crop residue/stubble burning (biomass), burning of leaves, paper, plastics, or waste piles.
   - Look for flames, glowing embers, ground-level smoke plumes rising from open spaces, dumps, or backyards.

2. 'industrial_smoke':
   - Emissions, soot, steam/smoke plumes, or dark gases coming from industrial structures, factories, brick kilns, manufacturing chimneys, smokestacks, exhaust towers, or refineries.

3. 'traffic_dust_haze':
   - Smog, street-level haze, exhaust fumes, or suspended dust clouds caused by high vehicle traffic on roads, highways, intersections, or flyovers.
   - Look for streets, cars, buses, trucks, or motorcycles coupled with a hazy or dusty horizon.

4. 'construction_dust':
   - Masonry dust, earth excavation clouds, concrete cutting powder, demolition rubble clouds, or high-rise building construction activities creating suspended airborne particulates.

5. 'other':
   - Only choose this if the image has absolutely nothing to do with air pollution, smoke, smog, dust, fire, or emissions of any kind. If there is visible pollution, smoke, or fire, classify it into one of the 1-4 categories above.

Determine the severity level ('low', 'medium', 'high', 'severe') based on the density, volume, and visual opacity of the smoke, flame, or dust cloud. Give a high-fidelity confidence score (0.0 to 1.0) and write a short, objective, professional description of what is seen (max 100 characters).`,
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: schema,
      },
    });

    const jsonText = response.text?.trim() || "{}";
    console.log("Gemini optical classification result:", jsonText);
    const classificationResult = JSON.parse(jsonText);

    return res.json(classificationResult);
  } catch (err: any) {
    console.error("Gemini classification failed:", err);
    return res.status(500).json({
      error: "Failed to classify image",
      details: err.message,
    });
  }
});

// ==========================================
// BACKGROUND ENVIRONMENT ENGINE (AI TRIGGERS)
// ==========================================

// Helper to extract base64 data and MIME type from photoURL (supports uploads & local seed assets)
function getImageParts(photoURL: string) {
  if (!photoURL) return null;

  if (photoURL.startsWith("data:")) {
    const matches = photoURL.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
    if (matches && matches.length === 3) {
      return {
        mimeType: matches[1],
        base64Data: matches[2]
      };
    }
    return {
      mimeType: "image/jpeg",
      base64Data: photoURL
    };
  } else {
    // Local seed asset file path (e.g., "/src/assets/images/...")
    try {
      let normalizedPath = photoURL;
      if (normalizedPath.startsWith("/")) {
        normalizedPath = normalizedPath.substring(1);
      }
      const fullPath = path.join(process.cwd(), normalizedPath);
      if (fs.existsSync(fullPath)) {
        const fileBuffer = fs.readFileSync(fullPath);
        const base64Data = fileBuffer.toString("base64");
        
        let mimeType = "image/jpeg";
        if (photoURL.endsWith(".png")) mimeType = "image/png";
        else if (photoURL.endsWith(".webp")) mimeType = "image/webp";
        
        return { mimeType, base64Data };
      } else {
        console.warn(`[Image Helper] File not found on disk: ${fullPath}`);
      }
    } catch (err) {
      console.error("[Image Helper] Failed to read local image:", photoURL, err);
    }
  }
  return null;
}

// Memory caches to prevent duplicate/concurrent background processing of the same trigger event
const processedReports = new Set<string>();
const processedHotspots = new Set<string>();

/**
 * FUNCTION A: Gemini Image Classification
 * Triggered on every new reports document. Calls Gemini to determine if a visible pollution
 * source is present, classifies it, rates severity (integer 0-5), and writes results defensively back.
 */
async function runFunctionA(id: string, report: any) {
  try {
    if (!ai) {
      console.warn(`[Function A Fallback] Gemini SDK not initialized for report ${id}. Using high-fidelity mock.`);
      await updateReportClassification(id, {
        category: "other_smoke",
        severity: "medium",
        confidence: 0.3,
        shortDescription: "Optical classification fallback (API Key missing).",
        processedByFunctionA: true
      });
      return;
    }

    const imageParts = getImageParts(report.photoURL);
    if (!imageParts) {
      console.warn(`[Function A Fallback] Could not retrieve image data for report ${id}. Using fallback.`);
      await updateReportClassification(id, {
        category: "other_smoke",
        severity: "medium",
        confidence: 0.3,
        shortDescription: "Optical classification fallback (image load failed).",
        processedByFunctionA: true
      });
      return;
    }

    console.log(`[Function A] Analyzing photo for report ${id} with gemini-3.5-flash...`);

    const instruction = `You are an image classifier for a municipal air-quality alert system. Analyze the attached photo and determine whether it shows a visible pollution source. Respond with strictly valid JSON only, in exactly this shape: {"isPollutionRelated": boolean, "category": "garbage_fire" | "industrial_smoke" | "traffic_dust_haze" | "construction_dust" | "other_smoke" | "none", "severity": integer 0-5, "confidence": float 0-1, "shortDescription": string, max 15 words}. Severity guide: 1 = faint haze barely visible, 3 = clearly visible smoke or dust affecting local visibility, 5 = thick, opaque smoke or dust dominating the frame with likely severe local impact. If the image shows no pollution, set isPollutionRelated to false, category to "none", severity to 0.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: imageParts.mimeType,
            data: imageParts.base64Data,
          },
        },
        {
          text: instruction,
        },
      ],
      config: {
        responseMimeType: "application/json",
      },
    });

    const textOutput = response.text?.trim() || "{}";
    let parsed: any;
    try {
      parsed = JSON.parse(textOutput);
    } catch (parseErr) {
      console.error(`[Function A] Defensive parse error on report ${id}. Raw:`, textOutput);
      throw parseErr;
    }

    // Map properties defensively
    const category = parsed.category === "none" ? "other_smoke" : (parsed.category || "other_smoke");
    const severityVal = typeof parsed.severity === "number" ? parsed.severity : 2;
    
    // Map 0-5 integer severity back to our UI string types ("low" | "medium" | "high" | "severe")
    let severity: "low" | "medium" | "high" | "severe" = "medium";
    if (severityVal <= 1) severity = "low";
    else if (severityVal <= 3) severity = "medium";
    else if (severityVal === 4) severity = "high";
    else if (severityVal >= 5) severity = "severe";

    const confidence = typeof parsed.confidence === "number" ? parsed.confidence : 0.5;
    const shortDescription = parsed.shortDescription || "Atmospheric aerosol plume detected.";

    const aiClassification = {
      category,
      severity,
      confidence,
      shortDescription,
      processedByFunctionA: true
    };

    console.log(`[Function A] Classification complete for report ${id}:`, aiClassification);
    await updateReportClassification(id, aiClassification);

  } catch (err: any) {
    console.error(`[Function A Exception] Failed to analyze report ${id}:`, err);
    await updateReportClassification(id, {
      category: "other_smoke",
      severity: "medium",
      confidence: 0.3,
      shortDescription: "Optical classification fallback due to analysis interruption.",
      processedByFunctionA: true
    });
  }
}

async function updateReportClassification(id: string, aiClassification: any) {
  try {
    const reportRef = doc(db, "reports", id);
    await updateDoc(reportRef, { aiClassification });
    console.log(`[Function A] Successfully updated reports/${id}.aiClassification in Firestore.`);
  } catch (err) {
    console.error(`[Function A Database Error] Failed to write to reports/${id}:`, err);
  }
}

/**
 * FUNCTION B: Gemini Hotspot Briefing
 * Triggered when a hotspot's contributing signals change. Generates a plain-language briefing
 * and writes the result back into hotspot.plainLanguageBriefing in Firestore.
 */
async function runFunctionB(id: string, hotspot: any, signalsKey: string) {
  try {
    if (!ai) {
      console.warn(`[Function B Fallback] Gemini SDK not initialized for hotspot ${id}. Skipping.`);
      return;
    }

    const signalSummary = JSON.stringify({
      category: hotspot.primaryCategory,
      signalCounts: {
        reports: hotspot.contributingSignals?.reportIds?.length || 0,
        sensors: hotspot.contributingSignals?.sensorReadingIds?.length || 0,
        satelliteHits: hotspot.contributingSignals?.satelliteHitIds?.length || 0
      },
      severityScore: hotspot.severityScore,
      confidenceScore: hotspot.confidenceScore,
      location: {
        latitude: hotspot.center?.latitude,
        longitude: hotspot.center?.longitude
      }
    });

    console.log(`[Function B] Requesting briefing for hotspot ${id} with gemini-3.5-flash...`);

    const prompt = `You are writing a one-sentence briefing for a municipal air-quality response officer. Given this hotspot data: ${signalSummary}, write a single plain-language sentence, maximum 30 words, describing what is happening and why it was flagged. Avoid technical jargon like 'clustering' or 'confidence score' — explain it the way a field analyst would brief a busy official.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    const briefing = response.text?.trim() || "";
    if (briefing) {
      console.log(`[Function B] Generated briefing for hotspot ${id}: "${briefing}"`);
      const hotspotRef = doc(db, "hotspots", id);
      await updateDoc(hotspotRef, {
        plainLanguageBriefing: briefing,
        lastBriefedSignalsKey: signalsKey,
        updatedAt: new Date().toISOString()
      });
      console.log(`[Function B] Successfully wrote briefing to hotspots/${id} in Firestore.`);
    }

  } catch (err) {
    console.error(`[Function B Exception] Failed to briefing update for hotspot ${id}:`, err);
  }
}

// ----------------------------------------------------
// ACTIVATE LIVE BACKGROUND TRIGGER SNAPSHOT LISTENERS
// ----------------------------------------------------
console.log("Initializing server-side environmental background listeners...");

// 1. Report Trigger (Function A)
onSnapshot(collection(db, "reports"), (snapshot) => {
  snapshot.docChanges().forEach(async (change) => {
    if (change.type === "added" || change.type === "modified") {
      const report = change.doc.data();
      const id = change.doc.id;

      // Skip if already processed by Function A
      if (report.aiClassification && report.aiClassification.processedByFunctionA === true) {
        return;
      }
      if (processedReports.has(id)) {
        return;
      }

      processedReports.add(id);
      await runFunctionA(id, report);
    }
  });
});

// 2. Hotspot Trigger (Function B)
onSnapshot(collection(db, "hotspots"), (snapshot) => {
  snapshot.docChanges().forEach(async (change) => {
    if (change.type === "added" || change.type === "modified") {
      const hotspot = change.doc.data();
      const id = change.doc.id;

      // Generate key based on current contributing signals
      const currentSignalsKey = JSON.stringify(hotspot.contributingSignals || {});
      const previousSignalsKey = hotspot.lastBriefedSignalsKey;

      if (previousSignalsKey === currentSignalsKey && hotspot.plainLanguageBriefing) {
        return; // Already briefed for this signals combination
      }
      
      const lookupKey = `${id}_${currentSignalsKey}`;
      if (processedHotspots.has(lookupKey)) {
        return;
      }

      processedHotspots.add(lookupKey);
      await runFunctionB(id, hotspot, currentSignalsKey);
    }
  });
});

// Configure Vite or Static Asset Serving
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server middleware mounted.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static production assets from:", distPath);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Application server running on http://0.0.0.0:${PORT}`);
  });
}

setupVite().catch((err) => {
  console.error("Failed to start server:", err);
});
