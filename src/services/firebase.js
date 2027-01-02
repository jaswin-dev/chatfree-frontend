import { initializeApp } from "firebase/app";
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import {
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  GoogleAuthProvider,
  PhoneAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});

let recaptchaVerifier = null;

export function getRecaptchaVerifier(containerId = "recaptcha-container") {
  if (recaptchaVerifier) {
    try { recaptchaVerifier.clear(); } catch {}
    recaptchaVerifier = null;
  }
  const el = document.getElementById(containerId);
  if (el) el.innerHTML = "";
  recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
    size: "invisible",
  });
  return recaptchaVerifier;
}

export async function sendFirebasePhoneOtp(phoneNumberE164, containerId = "recaptcha-container") {
  const cleaned = String(phoneNumberE164 || "").replace(/[^\d+]/g, "");
  const formatted = cleaned.startsWith("+") ? cleaned : `+${cleaned}`;

  if (Capacitor.isNativePlatform()) {
    return new Promise((resolve, reject) => {
      let done = false;
      const cleanup = () => {
        FirebaseAuthentication.removeAllListeners().catch(() => {});
      };
      FirebaseAuthentication.addListener("phoneCodeSent", (ev) => {
        if (done) return;
        done = true;
        cleanup();
        resolve({
          confirm: async (code) => {
            const cred = PhoneAuthProvider.credential(ev.verificationId, code);
            return signInWithCredential(auth, cred);
          },
        });
      });
      FirebaseAuthentication.addListener("phoneVerificationFailed", (ev) => {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error(ev.message || "Phone verification failed"));
      });
      FirebaseAuthentication.signInWithPhoneNumber({ phoneNumber: formatted }).catch((err) => {
        if (!done) {
          done = true;
          cleanup();
          reject(err);
        }
      });
    });
  }

  const verifier = getRecaptchaVerifier(containerId);
  return signInWithPhoneNumber(auth, formatted, verifier);
}

export async function confirmFirebasePhoneOtp(confirmationResult, code) {
  const cred = await confirmationResult.confirm(code);
  return cred.user.getIdToken();
}

export async function signInWithFirebaseGoogle() {
  if (Capacitor.isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) throw new Error("Google sign-in did not return an ID token");
    const credential = GoogleAuthProvider.credential(idToken);
    const cred = await signInWithCredential(auth, credential);
    return cred.user.getIdToken();
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
  return cred.user.getIdToken();
}

export async function firebaseSignOut() {
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
  await signOut(auth);
}