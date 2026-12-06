import { headers } from "next/headers";
import { cache } from "react";
import { backendUrl } from "./backend";

/*
 * Server-side client for the FastAPI backend, used by server components. The staff member's cookies (and their
 * address, for fair rate limiting) are passed along so the backend can identify the session.
 * The browser itself calls the same endpoints through /api/* (forwarded by src/proxy.ts).
 */

export type ApiResult<T> = { ok: boolean; status: number; data: T };

const FORWARDED = ["x-forwarded-for", "x-real-ip", "x-forwarded-proto", "x-forwarded-host", "user-agent"];
export const OFFLINE_MESSAGE = "The Curry Crafted server can't be reached right now. Please try again shortly.";

export async function apiRequest<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  const incoming = await headers();
  const outgoing = new Headers({ accept: "application/json" });
  for (const name of FORWARDED) {
    const value = incoming.get(name);
    if (value) outgoing.set(name, value);
  }
  if (!outgoing.has("x-forwarded-host") && incoming.get("host")) outgoing.set("x-forwarded-host", incoming.get("host")!);
  const cookie = incoming.get("cookie");
  if (cookie) outgoing.set("cookie", cookie);
  if (init.body !== undefined) outgoing.set("content-type", "application/json");
  if (process.env.INTERNAL_API_KEY) outgoing.set("x-internal-key", process.env.INTERNAL_API_KEY);

  let res: Response;
  try {
    res = await fetch(backendUrl(path), {
      method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
      headers: outgoing,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
  } catch (error) {
    console.error("[api] backend unreachable:", (error as Error).message);
    return { ok: false, status: 503, data: { error: OFFLINE_MESSAGE } as T };
  }
  const data = (await res.json().catch(() => ({ error: "Something went wrong. Please try again." }))) as T;
  return { ok: res.ok, status: res.status, data };
}

export type StaffUser = { id: number; name: string; email: string; role: string; mustChangePassword: boolean; lastLoginAt: string | null };
export type FrozenRangeState = { enabled: boolean; updatedAt: string | null; updatedBy: string | null };
export type FrozenRangeRead = { ok: true; state: FrozenRangeState } | { ok: false; error: string };

/** The signed-in staff member, or why there isn't one. Cached for the length of one page request. */
export const getCurrentStaff = cache(async (): Promise<{ staff: StaffUser } | { staff: null; status: number; error: string }> => {
  const res = await apiRequest<{ staff?: StaffUser; error?: string }>("/api/admin/auth/me");
  if (res.ok && res.data.staff) return { staff: res.data.staff };
  return { staff: null, status: res.status, error: res.data.error ?? OFFLINE_MESSAGE };
});

export async function getFrozenRange(): Promise<FrozenRangeRead> {
  const res = await apiRequest<{ state?: FrozenRangeState; error?: string }>("/api/admin/settings/frozen-range");
  return res.ok && res.data.state ? { ok: true, state: res.data.state } : { ok: false, error: res.data.error ?? OFFLINE_MESSAGE };
}

/** Raw dashboard figures from the backend. Cached per request so the layout (bell) and the page share one call. */
export const getDashboardRaw = cache(async () => apiRequest<import("./dashboard-data").DashboardRaw & { error?: string }>("/api/admin/dashboard"));
