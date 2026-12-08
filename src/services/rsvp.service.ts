import {
  doc, getDocFromServer, runTransaction, serverTimestamp, Timestamp,
} from "firebase/firestore";
import { z } from "zod";
import { auth, db } from "../config/firebase";
import { ensureAuthenticated } from "./auth.service";
import { rsvpSchema } from "../schemas/rsvp.schema";
import { sameResponse, sameRevision } from "../utils/rsvpRateLimit";
import type { RSVP, RSVPInput } from "../types/rsvp";

// Old records are readable without a migration; new writes always include a counter.
const storedRSVPSchema = z.strictObject({
  fullName: z.string().min(2).max(100),
  status: z.enum(["confirmed", "declined"]),
  companions: z.array(z.string().min(2).max(100)).max(10),
  attendeeCount: z.number().int().min(0).max(11),
  modificationCount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0),
  updatedAt: z.instanceof(Timestamp),
}).refine((data) => data.status === "declined"
  ? data.attendeeCount === 0 && data.companions.length === 0
  : data.attendeeCount === 1 + data.companions.length);

function parseStored(data: unknown): RSVP {
  const result = storedRSVPSchema.safeParse(data);
  if (!result.success) throw new Error("INVALID_RSVP_DOCUMENT");
  return result.data;
}

export class RSVPConflictError extends Error {
  public readonly latest: RSVP | null;      

  constructor(latest: RSVP | null) {
    super("RSVP_CONFLICT");
    this.latest = latest;
  }
}

export class RSVPReadAfterSaveError extends Error {
  constructor() { super("RSVP_SAVED_READ_FAILED"); }
}

export async function getRSVP(): Promise<RSVP | null> {
  const user = await ensureAuthenticated();
  const snapshot = await getDocFromServer(doc(db, "rsvps", user.uid));
  return snapshot.exists() ? parseStored(snapshot.data()) : null;
}

export async function saveRSVP(input: RSVPInput, expected: RSVP | null): Promise<RSVP> {
  const parsed = rsvpSchema.parse(input);
  const user = await ensureAuthenticated();
  const reference = doc(db, "rsvps", user.uid);

  // No local clock is trusted for authorization: rules evaluate request.time.
  const outcome = await runTransaction(db, async (transaction) => {
    if (auth.currentUser?.uid !== user.uid) throw new Error("RSVP_SESSION_CHANGED");
    const snapshot = await transaction.get(reference);
    const current = snapshot.exists() ? parseStored(snapshot.data()) : null;

    // Refuse to overwrite changes made in another tab, even on automatic retries.
    if (current ? !expected || !sameRevision(current, expected) : expected !== null) {
      throw new RSVPConflictError(current);
    }
    if (current && sameResponse(current, parsed)) {
      return { existing: current, count: current.modificationCount };
    }
    const count = current ? current.modificationCount + 1 : 0;
    transaction.set(reference, {
      ...parsed,
      attendeeCount: parsed.status === "confirmed" ? 1 + parsed.companions.length : 0,
      modificationCount: count,
      updatedAt: serverTimestamp(),
    });
    return { existing: null, count };
  });
  if (outcome.existing) return outcome.existing;

  // Read the authoritative server timestamp after the commit. Never retry a write
  // just because this read failed; the UI asks the guest to recover the response.
  let latest: RSVP;
  try {
    const snapshot = await getDocFromServer(reference);
    if (!snapshot.exists()) throw new Error("RSVP_NOT_FOUND");
    latest = parseStored(snapshot.data());
  } catch {
    throw new RSVPReadAfterSaveError();
  }
  if (!sameResponse(latest, parsed) || latest.modificationCount !== outcome.count) {
    throw new RSVPConflictError(latest);
  }
  return latest;
}
