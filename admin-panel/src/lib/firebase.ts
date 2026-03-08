import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyDdElaFXwFY_puPVibOgghWiCOLN2yJ07Y",
    authDomain: "tailor-app-5e29d.firebaseapp.com",
    databaseURL: "https://tailor-app-5e29d-default-rtdb.firebaseio.com",
    projectId: "tailor-app-5e29d",
    storageBucket: "tailor-app-5e29d.firebasestorage.app",
    messagingSenderId: "163899431363",
    appId: "1:163899431363:web:d6c4616547cfda254a8576",
    measurementId: "G-SBYXH3C1Y6"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
export const auth = getAuth(app);
export const db = getFirestore(app);
export default app;
