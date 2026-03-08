import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Replace the following with your app's Firebase project configuration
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

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Auth with persistence
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
});

export default app;
