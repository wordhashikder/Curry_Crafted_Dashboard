/** Date helpers. All dates are calendar days in the UK (Europe/London), held as YYYY-MM-DD strings. */

export function londonToday(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function toUTC(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function addDays(iso: string, n: number): string {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Next given weekday (0 = Sunday … 6 = Saturday), today included. */
export function nextWeekday(iso: string, dow: number): string {
  const diff = (dow - toUTC(iso).getUTCDay() + 7) % 7;
  return addDays(iso, diff);
}

/** "6 Dec 2026" */
export function fmtDate(iso: string): string {
  return toUTC(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "5 Dec 12:04" */
export function fmtDateTime(iso: string, time: string): string {
  return `${toUTC(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} ${time}`;
}

export function money(v: number): string {
  return `£${v.toFixed(2)}`;
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
