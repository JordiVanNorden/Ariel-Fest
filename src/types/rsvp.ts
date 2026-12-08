import type { Timestamp } from "firebase/firestore";

export type AttendanceStatus = "confirmed" | "declined";
export interface RSVPInput {
  fullName: string;
  status: AttendanceStatus;
  companions: string[];
}
export interface RSVP extends RSVPInput {
  attendeeCount: number;
  updatedAt: Timestamp;
  modificationCount: number;
}
