export type GuestStatus =
  | "confirmed"
  | "declined";

export type GuestSource =
  | "web"
  | "manual";

export type GuestRole =
  | "primary"
  | "companion"
  | "manual";

export interface Guest {
  id: string;
  fullName: string;

  status: GuestStatus;
  source: GuestSource;
  role: GuestRole;

  groupId: string | null;
  groupName: string | null;

  updatedAt: Date | null;
}

export interface RSVPRecord {
  id: string;
  fullName: string;
  status: GuestStatus;
  companions: string[];
  attendeeCount: number;
  updatedAt: Date | null;
}

export interface ManualGuestRecord {
  id: string;
  fullName: string;
  status: GuestStatus;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface GuestStats {
  totalGuests: number;
  confirmedGuests: number;
  declinedGuests: number;

  totalResponses: number;
  confirmedResponses: number;
  declinedResponses: number;

  primaryGuests: number;
  companionGuests: number;

  webGuests: number;
  manualGuests: number;

  confirmedWebGuests: number;
  confirmedManualGuests: number;
}

export interface GuestDataset {
  guests: Guest[];
  stats: GuestStats;
  fetchedAt: Date;
}