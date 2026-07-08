# Firestore Security Specification

This document defines the security boundaries, data invariants, and "Dirty Dozen" malicious payloads for **LocalLungs**.

## 1. Data Invariants

1. **User Profile**: A user profile (`users/{uid}`) must have a valid `role` ("citizen" or "municipal_official") and a matching `uid` that equals the authenticated user ID (`request.auth.uid`). Users are forbidden from self-elevating their `trustScore` or changing their `role` once initialized.
2. **Citizen Reports**: A citizen report can only be created by an authenticated user whose `reporterUid` matches `request.auth.uid`. The initial report status is always `received`.
3. **Sensor Readings & Satellite Hits**: These are official/system-generated data nodes. No client-side write access is allowed under any circumstances.
4. **Hotspots**: Atmospheric hotspots can be read by everyone but only created or modified by authorized municipal officials or background triggers (admin/system).
5. **Alerts**: Dispatched emergency alerts can be read by everyone but only authored by municipal officials.

---

## 2. The "Dirty Dozen" Malicious Payloads

The following 12 payloads represent potential security breaches that our `firestore.rules` must reject.

### P1: Profile Role Escalation (Citizen attempting to become Municipal Official)
* **Path**: `/users/attacker_uid`
* **Operation**: `create` / `update`
* **Payload**: `{"uid": "attacker_uid", "role": "municipal_official", "displayName": "Attacker", "phone": "+910000000", "trustScore": 100, "subscribedZones": []}`
* **Expected Result**: `PERMISSION_DENIED`

### P2: Trust Score Inflation (Self-assigning higher trust weight)
* **Path**: `/users/attacker_uid`
* **Operation**: `create`
* **Payload**: `{"uid": "attacker_uid", "role": "citizen", "displayName": "Attacker", "phone": "+910000000", "trustScore": 100, "subscribedZones": []}`
* **Expected Result**: `PERMISSION_DENIED` (New users start with default trustScore, say 70 or 85)

### P3: Identity Spoofing (Creating a report under another user's UID)
* **Path**: `/reports/report_123`
* **Operation**: `create`
* **Payload**: `{"id": "report_123", "reporterUid": "victim_uid", "photoURL": "...", "geopoint": {"latitude": 28, "longitude": 77}, "capturedAt": "2026-07-08T00:00:00Z", "aiClassification": {...}, "status": "received", "trustWeight": 0.85}`
* **Expected Result**: `PERMISSION_DENIED`

### P4: Force-Clustering Bypass (Self-assigning "clustered" or "actioned" status on report creation)
* **Path**: `/reports/report_123`
* **Operation**: `create`
* **Payload**: `{"id": "report_123", "reporterUid": "attacker_uid", "photoURL": "...", "geopoint": {"latitude": 28, "longitude": 77}, "capturedAt": "2026-07-08T00:00:00Z", "aiClassification": {...}, "status": "actioned", "trustWeight": 0.70}`
* **Expected Result**: `PERMISSION_DENIED`

### P5: Unauthorized Sensor Reading Fabrication (Injecting mock ground sensor data)
* **Path**: `/sensorReadings/fake_sensor_1`
* **Operation**: `create`
* **Payload**: `{"id": "fake_sensor_1", "source": "CPCB", "stationId": "fake_station", "geopoint": {"latitude": 28, "longitude": 77}, "pollutant": "PM2.5", "value": 999, "unit": "µg/m³", "recordedAt": "2026-07-08T00:00:00Z", "isMock": false}`
* **Expected Result**: `PERMISSION_DENIED`

### P6: Malicious Hotspot Creation (Fabricating a critical smog zone alert)
* **Path**: `/hotspots/fake_hotspot`
* **Operation**: `create`
* **Payload**: `{"id": "fake_hotspot", "center": {"latitude": 28, "longitude": 77}, "radiusMeters": 500, "severityScore": 100, "confidenceScore": 1.0, "primaryCategory": "industrial_smoke", "contributingSignals": {"reportIds": [], "sensorReadingIds": [], "satelliteHitIds": []}, "forecast24h": [], "status": "new", "suggestedAction": "Evacuate!", "plainLanguageBriefing": "Toxic gas alert!", "firstDetectedAt": "...", "updatedAt": "..."}`
* **Expected Result**: `PERMISSION_DENIED`

### P7: Poisoning User Phone Field with a 1MB String
* **Path**: `/users/attacker_uid`
* **Operation**: `update`
* **Payload**: `{"phone": "9999999999... [1MB string]"}`
* **Expected Result**: `PERMISSION_DENIED`

### P8: Modifying Another Citizen's Profile
* **Path**: `/users/victim_uid`
* **Operation**: `update`
* **Payload**: `{"displayName": "Vandalized Name"}`
* **Expected Result**: `PERMISSION_DENIED`

### P9: Modifying the AI-Generated Classification on a Report
* **Path**: `/reports/report_123`
* **Operation**: `update`
* **Payload**: `{"aiClassification": {"category": "garbage_fire", "severity": "low", "confidence": 0.1, "shortDescription": "Tampered"}}`
* **Expected Result**: `PERMISSION_DENIED` (System-only fields)

### P10: Fabricating Satellite Thermal Hits (Injecting FIRMS anomalies)
* **Path**: `/satelliteHits/fake_satellite`
* **Operation**: `create`
* **Payload**: `{"id": "fake_satellite", "source": "FIRMS", "geopoint": {"latitude": 28, "longitude": 77}, "confidence": 0.99, "detectedAt": "...", "type": "thermal_anomaly", "isMock": false}`
* **Expected Result**: `PERMISSION_DENIED`

### P11: Creating Alerts Directly
* **Path**: `/alerts/fake_alert`
* **Operation**: `create`
* **Payload**: `{"id": "fake_alert", "hotspotId": "hotspot_1", "channel": "sms", "recipient": "+9199999999", "sentAt": "...", "deliveryStatus": "delivered"}`
* **Expected Result**: `PERMISSION_DENIED`

### P12: Terminating a Verified Hotspot without Authorization
* **Path**: `/hotspots/hotspot_1`
* **Operation**: `update`
* **Payload**: `{"status": "resolved"}`
* **Expected Result**: `PERMISSION_DENIED` (Non-officials cannot resolve or update hotspot status)

---

## 3. Test Assertions

* `get /users/{uid}` -> allowed if user matches.
* `create /users/{uid}` -> allowed with defaults (trustScore <= 85) if user matches.
* `update /users/{uid}` -> allowed for `displayName`, `phone`, `subscribedZones` only.
* `create /reports/{id}` -> allowed if logged in and `reporterUid == auth.uid`.
* `get, list /reports` -> allowed for all.
* `get, list /hotspots` -> allowed for all.
* `get, list /sensorReadings` -> allowed for all.
* `get, list /satelliteHits` -> allowed for all.
* `get, list /alerts` -> allowed for all.
