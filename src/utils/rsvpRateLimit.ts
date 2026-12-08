import type { RSVP, RSVPInput } from "../types/rsvp";

export function modificationDelayMs(count: number): number {
  if (count < 3) return 0;
  if (count === 3) return 60_000;
  if (count === 4) return 300_000;
  if (count === 5) return 600_000;
  if (count === 6) return 3_600_000;
  return 36_000_000;
}

export function remainingWaitMs(record: RSVP | null, now: number): number {
  if (!record) return 0;
  const delay = modificationDelayMs(record.modificationCount);
  return delay === 0 ? 0 : Math.max(0, record.updatedAt.toMillis() + delay - now);
}

export function formatWait(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
}

export function sameResponse(a: RSVPInput, b: RSVPInput): boolean {
  return a.fullName === b.fullName && a.status === b.status &&
    a.companions.length === b.companions.length &&
    a.companions.every((name, index) => name === b.companions[index]);
}

export function sameRevision(a: RSVP, b: RSVP): boolean {
  return sameResponse(a, b) && a.modificationCount === b.modificationCount &&
    a.updatedAt.isEqual(b.updatedAt);
}
