import {
  collection,
  getDocs,
  Timestamp,
} from "firebase/firestore/lite";

import { z } from "zod";

import { adminAuth, adminDb } from "./admin.firebase";
import { isAuthorizedAdmin } from "./admin.auth.service";

import type {
  GuestDataset,
  RSVPRecord,
  ManualGuestRecord,
} from "../types/guest";

import {
  flattenRSVPs,
  flattenManualGuests,
  calculateGuestStats,
  sortGuests,
} from "../utils/guest.utils";

const nameSchema = z.string()
  .trim()
  .min(2)
  .max(100);

const statusSchema = z.enum([
  "confirmed",
  "declined",
]);

const timestampSchema = z
  .instanceof(Timestamp)
  .transform((value) => value.toDate());

const rsvpSchema = z.object({
  fullName: nameSchema,
  status: statusSchema,

  companions: z.array(nameSchema).max(10),

  attendeeCount: z.number()
    .int()
    .min(0)
    .max(11),

  updatedAt: timestampSchema,
}).refine(
  (record) => {
    if (record.status === "confirmed") {
      return (
        record.attendeeCount ===
        1 + record.companions.length
      );
    }

    return (
      record.attendeeCount === 0 &&
      record.companions.length === 0
    );
  },
  {
    message: "Cantidad de asistentes inconsistente",
  }
);

const manualGuestSchema = z.object({
  fullName: nameSchema,
  status: statusSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export async function getAdminGuests():
  Promise<GuestDataset> {

  await adminAuth.authStateReady();

  const user = adminAuth.currentUser;

  if (!user || !(await isAuthorizedAdmin(user))) {
    throw new Error("ADMIN_ACCESS_DENIED");
  }

  const [rsvpSnapshot, manualSnapshot] =
    await Promise.all([
      getDocs(collection(adminDb, "rsvps")),

      getDocs(collection(adminDb, "manualGuests")),
    ]);

  const rsvps: RSVPRecord[] =
    rsvpSnapshot.docs.map((document) => {
      const result = rsvpSchema.safeParse(
        document.data()
      );

      if (!result.success) {
        throw new Error(
          `INVALID_RSVP_DOCUMENT: ${document.id}`
        );
      }

      return {
        id: document.id,
        ...result.data,
      };
    });

  const manualGuests: ManualGuestRecord[] =
    manualSnapshot.docs.map((document) => {
      const result = manualGuestSchema.safeParse(
        document.data()
      );

      if (!result.success) {
        throw new Error(
          `INVALID_MANUAL_GUEST: ${document.id}`
        );
      }

      return {
        id: document.id,
        ...result.data,
      };
    });

  const guests = sortGuests([
    ...flattenRSVPs(rsvps),
    ...flattenManualGuests(manualGuests),
  ]);

  return {
    guests,
    stats: calculateGuestStats(guests, rsvps),
    fetchedAt: new Date(),
  };
}