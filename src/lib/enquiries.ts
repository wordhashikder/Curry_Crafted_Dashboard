/*
 * Shared building blocks for the Business enquiry modules (Wholesale & Trade, Corporate Catering, Outside Catering, Partnerships, White-label).
 * Everything here is plain functions over plain data, so each module can later swap its demo data for the real API without touching the screens.
 */
import { addDays, londonToday } from "./dates";
import { dayLabel } from "./download";

export type ActivityKind = "received" | "status" | "note" | "sample" | "followup" | "quotation" | "checklist";
export type ActivityEntry = { id: string; kind: ActivityKind; text: string; by: string; at: string };

export type FollowUpState = "none" | "overdue" | "today" | "upcoming";

/** Where a follow-up date stands against today (both are YYYY-MM-DD London calendar days). */
export function followUpState(date: string | null | undefined, today: string): FollowUpState {
  if (!date) return "none";
  if (date < today) return "overdue";
  return date === today ? "today" : "upcoming";
}

/** "Overdue · Mon 21 Dec", "Today", "Mon 28 Dec" or "—". */
export function followUpText(date: string | null | undefined, today: string): string {
  const state = followUpState(date, today);
  if (state === "none") return "—";
  if (state === "today") return "Today";
  return state === "overdue" ? `Overdue · ${dayLabel(date)}` : dayLabel(date);
}

let counter = 0;
/** A new history entry. `at` is an ISO timestamp. */
export function activity(kind: ActivityKind, text: string, by: string, at: string): ActivityEntry {
  counter += 1;
  return { id: `a-${Date.now().toString(36)}-${counter}`, kind, text, by, at };
}

/** A note is trimmed and limited to 2,000 characters; an empty one is refused. */
export function cleanNote(input: string): string | null {
  const t = input.trim().slice(0, 2000);
  return t.length > 0 ? t : null;
}

/** mailto: link with a subject. Everything typed by an applicant is encoded. */
export function mailtoHref(email: string, subject: string): string {
  return `mailto:${encodeURIComponent(email).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}`;
}

/** tel: link with only digits and a leading plus. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** One CSV cell. Always quoted, and a cell that starts with = + - @ is defused so a spreadsheet can't run it as a formula. */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function csvText(header: string[], rows: (string | number | null | undefined)[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
}

/** Saves text as a CSV file from the browser. Used while the modules run on demo data (there is no export endpoint yet). */
export function saveCsv(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A London calendar day and a time on it, as an ISO timestamp (demo data only; British Summer Time is ignored, which is fine for fixtures). */
export function demoStamp(daysAgo: number, time: string, today: string = londonToday()): string {
  return `${addDays(today, -daysAgo)}T${time}:00Z`;
}
