/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAEMB4D5UAtP8jHMvv-f6oczXlVh-wayHc",
  authDomain: "local-lungs.firebaseapp.com",
  projectId: "local-lungs",
  storageBucket: "local-lungs.firebasestorage.app",
  messagingSenderId: "561526603845",
  appId: "1:561526603845:web:19a9136e1d6c8d8b24632c",
  measurementId: "G-1KNC67YB5S"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);

// Initialize Firestore (default database)
export const db = getFirestore(app);

// Initialize Auth
export const auth = getAuth(app);
