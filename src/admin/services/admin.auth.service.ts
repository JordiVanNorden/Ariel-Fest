import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  getIdTokenResult,
} from "firebase/auth";

import type { User } from "firebase/auth";

import { adminAuth } from "./admin.firebase";

const ADMIN_EMAILS: ReadonlySet<string> = new Set(
  (import.meta.env.VITE_ADMIN_EMAILS ?? "")
    .split(",")
    .map((email: string) => email.trim().toLowerCase())
    .filter(Boolean)
);

export async function isAuthorizedAdmin(
  user: User
): Promise<boolean> {
  const token = await getIdTokenResult(user);

  const email = String(
    token.claims.email ?? ""
  ).trim().toLowerCase();

  return (
    ADMIN_EMAILS.has(email) &&
    token.claims.email_verified === true &&
    token.signInProvider === "google.com"
  );
}

export async function signInAdmin(): Promise<User> {
  const provider = new GoogleAuthProvider();

  provider.setCustomParameters({
    prompt: "select_account",
  });

  const result = await signInWithPopup(
    adminAuth,
    provider
  );

  const authorized = await isAuthorizedAdmin(
    result.user
  );

  if (!authorized) {
    await signOut(adminAuth);

    throw new Error("ADMIN_ACCESS_DENIED");
  }

  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(adminAuth);
}