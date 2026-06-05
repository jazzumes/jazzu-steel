// Display in Asia/Kolkata (R7). Storage is UTC; we never persist a
// formatted string back to the DB.
const TZ = "Asia/Kolkata";

const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: TZ,
  year: "numeric", month: "short", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hour12: false,
});

const timeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: TZ,
  hour: "2-digit", minute: "2-digit", hour12: false,
});

export function fmtDateTime(isoOrNull: string | Date | null | undefined): string {
  if (!isoOrNull) return "—";
  const d = typeof isoOrNull === "string" ? new Date(isoOrNull) : isoOrNull;
  return dateTimeFmt.format(d) + " IST";
}

export function fmtTime(isoOrNull: string | Date | null | undefined): string {
  if (!isoOrNull) return "—";
  const d = typeof isoOrNull === "string" ? new Date(isoOrNull) : isoOrNull;
  return timeFmt.format(d);
}

export function fmtKg(kg: number | string | null | undefined): string {
  if (kg === null || kg === undefined) return "—";
  const n = typeof kg === "string" ? Number(kg) : kg;
  return `${n.toLocaleString("en-IN")} kg`;
}

// Display tonnes only as a derived display value — never persisted.
export function fmtKgAsTonnes(kg: number | string | null | undefined): string {
  if (kg === null || kg === undefined) return "—";
  const n = typeof kg === "string" ? Number(kg) : kg;
  return `${(n / 1000).toFixed(2)} MT`;
}
