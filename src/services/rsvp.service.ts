import {
  doc,
  getDocFromServer,
  setDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

import { z } from "zod";
import { db } from "../config/firebase";
import { ensureAuthenticated } from "./auth.service";
import { rsvpSchema } from "../schemas/rsvp.schema";
import type { RSVP, RSVPInput } from "../types/rsvp";

// Keep historical names readable even if the new input policy rejects them.
const storedRSVPSchema = z.strictObject({
  fullName: z.string().min(2).max(100),
  status: z.enum(["confirmed", "declined"]),
  companions: z.array(z.string().min(2).max(100)).max(10),
  attendeeCount: z.number().int().min(0).max(11),
  updatedAt: z.instanceof(Timestamp),
}).refine((data) => data.status === "declined"
  ? data.attendeeCount === 0 && data.companions.length === 0
  : data.attendeeCount === 1 + data.companions.length);

export async function getRSVP(): Promise<RSVP | null> {
  const user = await ensureAuthenticated();
  const snapshot = await getDocFromServer(doc(db, "rsvps", user.uid));
  if (!snapshot.exists()) return null;

  const result = storedRSVPSchema.safeParse(snapshot.data());
  if (!result.success) throw new Error("INVALID_RSVP_DOCUMENT");
  return result.data;
}

export async function saveRSVP(input: RSVPInput): Promise<void> {
  const parsed = rsvpSchema.parse(input);
  const user = await ensureAuthenticated();
  const attendeeCount = parsed.status === "confirmed" ? 1 + parsed.companions.length : 0;

  await setDoc(doc(db, "rsvps", user.uid), {
    fullName: parsed.fullName,
    status: parsed.status,
    companions: parsed.companions,
    attendeeCount,
    updatedAt: serverTimestamp(),
  });
}
