/** Downloads a CSV built by the backend (admin export endpoints). Returns the number of data rows, or an error message. */
export async function downloadCsv(path: string, fallbackName: string): Promise<{ ok: true; rows: number } | { ok: false; error: string }> {
  try {
    const res = await fetch(path, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { ok: false, error: data.error ?? "The export couldn't be created." };
    }
    const text = await res.text();
    const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? fallbackName;
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, rows: Math.max(0, text.trim().split(/\r\n/).length - 1) };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

/** Builds "?a=1&b=2" from the non-empty values (empty, "all" and page 1 are left out). */
export function query(params: Record<string, string | number | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === "" || v === "all" || (k === "page" && Number(v) <= 1)) continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** "12.50" or "£12.5" to 1250 pence; null when it isn't a money amount (negative, more than 2 decimals, letters). */
export function poundsToPence(input: string): number | null {
  const t = input.trim().replace(/^£/, "").replace(/,/g, "");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}

/** 1250 to "12.50" for an input box. */
export function penceToInput(pence: number | null | undefined): string {
  return pence === null || pence === undefined ? "" : (pence / 100).toFixed(2);
}

const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
/** "2026-12-18" to "Fri 18 Dec" (the date is a calendar day, so no time zone shifts it). */
export function dayLabel(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "—";
  return DAY.format(new Date(`${iso}T00:00:00Z`));
}

const STAMP = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
export function stamp(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : STAMP.format(d);
}
