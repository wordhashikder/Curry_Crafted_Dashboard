import { NextResponse, type NextRequest } from "next/server";
import { backendUrl } from "@/lib/backend";

/*
 * Runs before every matched request.
 * - /api/*: forwarded unchanged to the FastAPI backend (this app has no API code of its own). The browser keeps
 *   talking to the admin's own address, so the httpOnly session cookie stays first-party.
 * - Pages: visitors without a session cookie go to /login. This is a convenience only: the backend checks the
 *   session on every request, and the dashboard layout asks it who is signed in before showing anything.
 */
const SESSION_COOKIE = "cc_admin_session";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    const headers = new Headers(request.headers);
    headers.delete("x-internal-key"); // never accept the server-to-server key from a browser
    if (!headers.has("x-forwarded-host")) headers.set("x-forwarded-host", request.headers.get("host") ?? request.nextUrl.host);
    if (!headers.has("x-forwarded-proto")) headers.set("x-forwarded-proto", request.nextUrl.protocol.replace(":", ""));
    return NextResponse.rewrite(backendUrl(`${pathname}${search}`), { request: { headers } });
  }

  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  if (pathname === "/") return NextResponse.redirect(new URL(hasSession ? "/dashboard" : "/login", request.url));
  if ((pathname.startsWith("/dashboard") || pathname === "/change-password") && !hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/api/:path*", "/change-password", "/dashboard/:path*"],
};
