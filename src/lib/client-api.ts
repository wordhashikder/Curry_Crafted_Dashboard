/*
 * Browser-side calls to the FastAPI backend. Requests go to this app's own /api/* address and are forwarded to
 * the backend by src/proxy.ts, so the session cookie stays first-party and httpOnly.
 */
export type ClientResult<T> = { ok: boolean; status: number; data: T & { error?: string; code?: string } };

export async function callApi<T = Record<string, unknown>>(path: string, method: "GET" | "POST" | "PUT" | "DELETE" = "GET", body?: unknown): Promise<ClientResult<T>> {
  try {
    const res = await fetch(path, {
      method,
      headers: body !== undefined ? { "content-type": "application/json", accept: "application/json" } : { accept: "application/json" },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({ error: "Something went wrong. Please try again." }));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Couldn't reach the server. Check your connection and try again." } as T & { error: string } };
  }
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
