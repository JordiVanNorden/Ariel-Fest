import type { Guest } from "../types/guest";
import { sortGuests } from "./guest.utils";

export function confirmedGuests(guests: Guest[]): Guest[] {
  return sortGuests(guests.filter(g => g.status === "confirmed"));
}

// Quote every cell and neutralize spreadsheet formula prefixes, including legacy data.
export function csvCell(value: string): string {
  const clean = value.replace(/[\r\n\t\u0000-\u001f\u007f]/g, " ");
  const safe = /^[\s\p{Cf}]*[=+\-@＝＋－＠]/u.test(clean) ? "'" + clean : clean;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildGuestCsv(guests: Guest[]): string {
  const rows = [["N.º", "Nombre y apellido", "Estado", "Origen", "Tipo", "Grupo"],
    ...sortGuests(guests).map((g, i) => [String(i + 1), g.fullName,
      g.status === "confirmed" ? "Confirmado" : "No asiste",
      g.source === "web" ? "Web" : "Manual",
      g.role === "primary" ? "Titular" : g.role === "companion" ? "Acompañante" : "Manual",
      g.groupName ?? ""]),
  ];
  return "\uFEFF" + rows.map(row => row.map(csvCell).join(";")).join("\r\n");
}

export function downloadGuestCsv(guests: Guest[]): void {
  const blob = new Blob([buildGuestCsv(guests)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ARIEL-FEST-invitados-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  try { a.click(); } finally { a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 30000); }
}

export function guestNames(guests: Guest[]): string {
  return confirmedGuests(guests).map(g => g.fullName.replace(/[\r\n]/g, " ")).join("\n");
}
