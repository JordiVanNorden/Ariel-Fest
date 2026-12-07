import {
  doc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { z } from "zod";
import { db } from "../config/firebase";
import { EVENT } from "../config/event";
import { ensureAuthenticated } from "./auth.service";

import type {
  RSVP,
  RSVPInput,
} from "../types/rsvp";

const nameSchema = z
  .string()
  .trim()
  .min(2, "Ingresá un nombre válido.")
  .max(100, "El nombre es demasiado largo.");

const rsvpSchema = z.object({
  fullName: nameSchema,
  status: z.enum(["confirmed", "declined"]),
  companions: z
    .array(nameSchema)
    .max(EVENT.maxCompanions),
});

export async function getRSVP(): Promise<RSVP | null> {
  const user = await ensureAuthenticated();

  const reference = doc(db, "rsvps", user.uid);

  const snapshot = await getDocFromServer(reference);

  if (!snapshot.exists()) {
    return null;
  }

  return snapshot.data() as RSVP;
}

export async function saveRSVP(
  input: RSVPInput
): Promise<void> {
  const parsed = rsvpSchema.parse({
    ...input,
    companions:
      input.status === "confirmed"
        ? input.companions
        : [],
  });

  const user = await ensureAuthenticated();
  const token = await user.getIdTokenResult(true);

  console.log("[AUTH DEBUG]", {
    uid: user.uid,
    provider: token.signInProvider,
    emailVerified: user.emailVerified,
    projectId: db.app.options.projectId,
  });
  const companions = parsed.companions;

  const attendeeCount =
    parsed.status === "confirmed"
      ? 1 + companions.length
      : 0;

  await setDoc(doc(db, "rsvps", user.uid), {
    fullName: parsed.fullName,
    status: parsed.status,
    companions,
    attendeeCount,
    updatedAt: serverTimestamp(),
  });
}