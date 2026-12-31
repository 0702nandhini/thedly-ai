import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from 'firebase/auth';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const googleEnabled = Boolean(config.apiKey && config.authDomain);
const auth = googleEnabled ? getAuth(initializeApp(config)) : null;

/** Opens the Google popup and returns a Firebase ID token for the backend. */
export async function googleIdToken() {
  const result = await signInWithPopup(auth, new GoogleAuthProvider());
  const token = await result.user.getIdToken();
  await signOut(auth); // THEDLY keeps its own session (JWT)
  return token;
}
