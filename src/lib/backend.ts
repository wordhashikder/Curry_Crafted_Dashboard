/*
 * Where the FastAPI backend lives. The admin dashboard has no backend code of its own: every /api/* request is
 * forwarded to FastAPI (see src/proxy.ts), and server-rendered pages call it directly (see lib/api.ts).
 *
 * API_INTERNAL_URL: the backend's address as seen from this server, e.g. http://backend:8000 on Coolify's
 * internal network, or http://localhost:8000 in local development. Runtime variable.
 * INTERNAL_API_KEY: shared secret (same value on the backend) sent with server-side calls only (exempts them from per-visitor rate limits).
 */

export const API_VERSION_PREFIX = "/api/v1";

export function backendBase(): string {
  return (process.env.API_INTERNAL_URL ?? "http://localhost:8000").replace(/\/+$/, "");
}

/** Maps a website API path ("/api/cart/quote?x=1") to the backend URL ("http://backend:8000/api/v1/cart/quote?x=1"). */
export function backendUrl(path: string, base = backendBase()): string {
  if (!path.startsWith("/api/")) throw new Error(`Not an API path: ${path}`);
  return `${base}${API_VERSION_PREFIX}${path.slice(4)}`;
}
