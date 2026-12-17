import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim()
};

function isConfiguredValue(value) {
  return Boolean(value) && value !== "replace_me" && !value.startsWith("your-project");
}

const configured = Object.values(config).every(isConfiguredValue);
const app = configured ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null;
export const firebaseConfigured = configured;
