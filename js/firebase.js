/* =========================================
   ONLYSMITH
   FIREBASE.JS — COMPLETE CONFIGURATION
   FIRESTORE + REALTIME DATABASE
========================================= */

// =========================================
// 1. FIREBASE SDK IMPORTS
// =========================================

import { initializeApp } from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
    getAuth,
    setPersistence,
    browserLocalPersistence
} from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    getFirestore
} from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
    getStorage
} from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

import {
    getFunctions
} from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js";

import {
    getDatabase
} from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";


// =========================================
// 2. FIREBASE PROJECT CONFIGURATION
// =========================================

const firebaseConfig = {

    apiKey: "AIzaSyBywEl-CzERmx9PJ8fwZg19m9jEKZrRsyk",

    authDomain: "onlysmith.firebaseapp.com",

    projectId: "onlysmith",

    storageBucket: "onlysmith.firebasestorage.app",

    messagingSenderId: "2962500651",

    appId: "1:2962500651:web:418a0996e4c3b972080e6e",

    databaseURL: "https://onlysmith-default-rtdb.firebaseio.com"

};


// =========================================
// 3. INITIALIZE FIREBASE APP
// =========================================

export const app = initializeApp(firebaseConfig);


// =========================================
// 4. FIREBASE AUTHENTICATION
// =========================================

export const auth = getAuth(app);

export const authReady = setPersistence(
    auth,
    browserLocalPersistence
);


// =========================================
// 5. FIRESTORE DATABASE
// =========================================

export const db = getFirestore(app);


// =========================================
// 6. FIREBASE REALTIME DATABASE
// =========================================

export const rtdb = getDatabase(app);


// =========================================
// 7. FIREBASE STORAGE
// =========================================

export const storage = getStorage(app);


// =========================================
// 8. FIREBASE CLOUD FUNCTIONS
// =========================================

export const functions = getFunctions(app);


// =========================================
// 9. FIREBASE CONNECTION STATUS
// =========================================

console.log("--------------------------------");

console.log("ONLYSMITH FIREBASE INITIALIZED");

console.log("Project ID:", firebaseConfig.projectId);

console.log("Authentication: Initialized");

console.log("Firestore: Initialized");

console.log("Realtime Database: Initialized");

console.log("Realtime Database URL:", firebaseConfig.databaseURL);

console.log("Storage: Initialized");

console.log("Cloud Functions: Initialized");

console.log("--------------------------------");
