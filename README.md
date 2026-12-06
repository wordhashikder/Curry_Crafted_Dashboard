# Curry Crafted: Admin Dashboard

The staff Next.js app. Like the storefront, it has **no backend code**: no API routes, server actions or database
access. Sign-in, the Frozen range switch, the dashboard figures and media uploads all go through the FastAPI backend
(`../backend`), which is the single source of truth.

```
Curry_Crafted/
├── backend/     ← FastAPI + PostgreSQL (port 8000)
├── dashboard/   ← this app (port 3001 in development)
└── frontend/    ← the storefront (port 3000)
```

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Playfair Display + Manrope (self-hosted through
`@fontsource`), Biome (lint) and Vitest.

## Run it

Needs Node.js 22.12 or newer and the backend running (see `../backend/README.md`).

```bash
cd dashboard
npm install
copy .env.example .env.local     # macOS/Linux: cp .env.example .env.local   (set INTERNAL_API_KEY = backend's value)
npm run dev                      # http://localhost:3001
```

Production build: `npm run build && npm start` (also port 3001). Checks: `npm run check` (types, Biome lint, tests).

## Sign-in

- Staff sign in with **email and password**, checked by the backend (Argon2id). The session is an httpOnly cookie
  (`cc_admin_session`, 8 hours) set by the backend; this app never sees the password hash or the database.
- The first Super Admin is created by the backend seed from `SEED_SUPERADMIN_EMAIL` / `SEED_SUPERADMIN_PASSWORD` in the
  backend's environment. At first sign-in they are sent to **/change-password** and must choose a new password
  (at least 12 characters) before any dashboard page or API works.
- 5 wrong passwords lock the account for 15 minutes. Changing the password signs out other sessions.
- `src/proxy.ts` sends visitors without a session cookie to `/login` (a convenience only); the dashboard layout asks the
  backend who is signed in on every page load.

## What is built

| Route | What it is |
| --- | --- |
| `/login` | Staff sign-in (email + password) |
| `/change-password` | Set a new password (forced after the first sign-in) |
| `/dashboard` | Dashboard home: 10 statistic cards, 14-day revenue chart, orders-by-status donut, operations overview, product demand, alerts, enquiry overview and recent orders, all computed by the backend from the live database |
| `/dashboard/<module>` | The other 27 sidebar items, still "coming soon" placeholders |

The **Frozen range** switch saves through `PUT /api/v1/admin/settings/frozen-range` (Super Admin only, audit-logged); the
public website follows within a few seconds. The bell shows the latest customer notifications. **Simulate** and
**Export summary** (14-day revenue CSV) work as before; the top-bar search box is visual only.

## Where things are

| Path | What |
| --- | --- |
| `src/proxy.ts` | Forwards `/api/*` to the backend's `/api/v1/*`; sign-in redirect |
| `src/lib/backend.ts`, `src/lib/api.ts` | Backend address (`API_INTERNAL_URL`) and server-side calls (cookie + `INTERNAL_API_KEY`) |
| `src/lib/client-api.ts` | Browser calls (`/api/admin/...`) |
| `src/lib/dashboard-data.ts` | Turns the backend's dashboard response into what the screen shows |
| `src/app/login/`, `src/app/change-password/` | Sign-in and password screens |
| `src/app/dashboard/layout.tsx` | Session check + admin shell |
| `src/components/admin-shell.tsx` | Sidebar (Frozen switch, sign out), top bar, notifications, Simulate, toasts |
| `src/components/dashboard-home.tsx`, `charts.tsx` | Dashboard home content and charts |
| `src/lib/nav.ts` | Sidebar groups, items, page titles and descriptions |
| `src/app/globals.css` | Brand tokens and all admin styles |

## Deploying on Coolify

Create an application from this folder:

- **Build pack:** Dockerfile. **Port:** 3000 (inside the container). **Health check path:** `/robots.txt`.
- **Environment variables (runtime):** `API_INTERNAL_URL` (backend's internal address) and `INTERNAL_API_KEY` (same as the
  backend). See `.env.example`.
- Use its own domain, e.g. `admin.yourdomain.co.uk`, over https. The app sends `X-Robots-Tag: noindex` and `robots.txt`
  blocks all crawlers.
