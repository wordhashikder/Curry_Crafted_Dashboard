/** Small helpers shared by the Customers, Marketing, Finance and Administration screens. */
import { firstError } from "./catalogue";

export type ApiFailure = { error?: string; fields?: Record<string, string> };

/** Field messages from a 422 response, plus one line to show at the top of the form. */
export function failure(data: ApiFailure): { fields: Record<string, string>; message: string } {
  return { fields: data.fields ?? {}, message: firstError(data) };
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
}

export function whole(input: string): number | null {
  const t = input.trim();
  return /^\d{1,9}$/.test(t) ? Number(t) : null;
}

export function ratio(part: number, total: number): number {
  return total > 0 ? Math.max(0, Math.min(100, Math.round((part / total) * 100))) : 0;
}

export function points(n: number): string {
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("en-GB")}`;
}
