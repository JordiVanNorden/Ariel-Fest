import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";

import { auth } from "../config/firebase";

const provider = new GoogleAuthProvider();

provider.setCustomParameters({
  prompt: "select_account",
});

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, provider);

  return result.user;
}

export async function ensureAuthenticated(): Promise<User> {
  await auth.authStateReady();

  if (!auth.currentUser) {
    throw new Error("Debés iniciar sesión con Google.");
  }

  return auth.currentUser;
}

export async function logout(): Promise<void> {
  await signOut(auth);
}