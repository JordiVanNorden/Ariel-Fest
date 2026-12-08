import type {
  Guest,
  GuestStats,
  RSVPRecord,
  ManualGuestRecord,
} from "../types/guest";

export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("es-AR");
}

export function flattenRSVPs(
  records: RSVPRecord[]
): Guest[] {
  return records.flatMap((record) => {
    const primary: Guest = {
      id: `web:${record.id}:primary`,
      fullName: record.fullName,
      status: record.status,
      source: "web",
      role: "primary",
      groupId: record.id,
      groupName: record.fullName,
      updatedAt: record.updatedAt,
    };

    if (record.status === "declined") {
      return [primary];
    }

    const companions: Guest[] =
      record.companions.map((name, index) => ({
        id: `web:${record.id}:companion:${index}`,
        fullName: name,
        status: "confirmed",
        source: "web",
        role: "companion",
        groupId: record.id,
        groupName: record.fullName,
        updatedAt: record.updatedAt,
      }));

    return [primary, ...companions];
  });
}

export function flattenManualGuests(
  records: ManualGuestRecord[]
): Guest[] {
  return records.map((record) => ({
    id: `manual:${record.id}`,
    fullName: record.fullName,
    status: record.status,
    source: "manual",
    role: "manual",
    groupId: null,
    groupName: null,
    updatedAt: record.updatedAt,
  }));
}

export function calculateGuestStats(
  guests: Guest[],
  rsvps: RSVPRecord[]
): GuestStats {
  return {
    totalGuests: guests.length,

    confirmedGuests: guests.filter(
      (guest) => guest.status === "confirmed"
    ).length,

    declinedGuests: guests.filter(
      (guest) => guest.status === "declined"
    ).length,

    totalResponses: rsvps.length,

    confirmedResponses: rsvps.filter(
      (record) => record.status === "confirmed"
    ).length,

    declinedResponses: rsvps.filter(
      (record) => record.status === "declined"
    ).length,

    primaryGuests: guests.filter(
      (guest) => guest.role === "primary"
    ).length,

    companionGuests: guests.filter(
      (guest) => guest.role === "companion"
    ).length,

    webGuests: guests.filter(
      (guest) => guest.source === "web"
    ).length,

    manualGuests: guests.filter(
      (guest) => guest.source === "manual"
    ).length,

    confirmedWebGuests: guests.filter(
      (guest) =>
        guest.source === "web" &&
        guest.status === "confirmed"
    ).length,

    confirmedManualGuests: guests.filter(
      (guest) =>
        guest.source === "manual" &&
        guest.status === "confirmed"
    ).length,
  };
}

export function sortGuests(
  guests: Guest[]
): Guest[] {
  return [...guests].sort((a, b) =>
    a.fullName.localeCompare(
      b.fullName,
      "es-AR",
      {
        sensitivity: "base",
      }
    )
  );
}