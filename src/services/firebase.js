import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Do not initialize Firebase Auth with missing build-time credentials.
// This keeps the rest of the ChatFree interface usable in mobile builds.
const hasFirebaseConfig = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

const app = hasFirebaseConfig
  ? (getApps().length ? getApps()[0] : initializeApp(firebaseConfig))
  : null;

export const auth = app ? getAuth(app) : null;

function requireFirebaseAuth() {
  if (!auth) {
    throw new Error(
      "Firebase sign-in is not configured in this build. Add the VITE_FIREBASE_* environment variables and rebuild."
    );
  }
  return auth;
}

let recaptchaVerifier = null;

export function getRecaptchaVerifier(containerId = "recaptcha-container") {
  const currentAuth = requireFirebaseAuth();
  if (recaptchaVerifier) {
    try { recaptchaVerifier.clear(); } catch {}
    recaptchaVerifier = null;
  }
  const el = document.getElementById(containerId);
  if (el) el.innerHTML = "";
  recaptchaVerifier = new RecaptchaVerifier(currentAuth, containerId, {
    size: "invisible",
  });
  return recaptchaVerifier;
}

export async function sendFirebasePhoneOtp(phoneNumberE164, containerId = "recaptcha-container") {
  const cleaned = String(phoneNumberE164 || "").replace(/[^\\d+]/g, "");
  const formatted = cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
  const currentAuth = requireFirebaseAuth();
  const verifier = getRecaptchaVerifier(containerId);
  return signInWithPhoneNumber(currentAuth, formatted, verifier);
}

export async function confirmFirebasePhoneOtp(confirmationResult, code) {
  requireFirebaseAuth();
  const cred = await confirmationResult.confirm(code);
  return cred.user.getIdToken();
}

export async function signInWithFirebaseGoogle() {
  const currentAuth = requireFirebaseAuth();
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(currentAuth, provider);
  return cred.user.getIdToken();
}

export async function firebaseSignOut() {
  const currentAuth = requireFirebaseAuth();
  await signOut(currentAuth);
}
