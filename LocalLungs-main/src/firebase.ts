/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyChvvIO7FkAB2J6xws3Eektl0ksZivKAec",
  authDomain: "janalok-dhananjay.firebaseapp.com",
  projectId: "janalok-dhananjay",
  storageBucket: "janalok-dhananjay.firebasestorage.app",
  messagingSenderId: "31903742746",
  appId: "1:31903742746:web:aa1c2be95fca083f4a4aa3",
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);

// Initialize Firestore with custom databaseId
export const db = getFirestore(app, "ai-studio-vayudrishti-c7a6dc0f-403a-4c75-8103-b306077fc7d3");

// Initialize Auth
export const auth = getAuth(app);
