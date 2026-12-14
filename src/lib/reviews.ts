/*
 * Reviews module: types, helpers and the browser calls to the FastAPI reviews API
 * (/api/admin/reviews/*, forwarded to the backend by src/proxy.ts).
 */
import { callApi, type ClientResult } from "./client-api";

export type ReviewStatus = "pending" | "approved" | "rejected";
export type StatusFilter = ReviewStatus | "all";

export type AdminReview = {
  id: number;
  rating: number;
  headline: string;
  reflections: string;
  status: ReviewStatus;
  customerName: string;
  /** How the customer's name appears on the website: first name and last initial only. */
  shownAs: string;
  orderReference: string;
  createdAt: string | null;
  moderatedAt: string | null;
  moderatedBy: string | null;
};

export type HomepageSwitch = { enabled: boolean; updatedAt: string | null; updatedBy: string | null };

export type ReviewList = {
  reviews: AdminReview[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
  counts: Record<ReviewStatus, number>;
  homepage: HomepageSwitch;
};

export type ReviewFilters = { status: StatusFilter; q: string; page: number };
export const NO_FILTERS: ReviewFilters = { status: "pending", q: "", page: 1 };

export const STATUS_LABEL: Record<ReviewStatus, string> = { pending: "Pending", approved: "Approved", rejected: "Rejected" };
export const STATUS_BADGE: Record<ReviewStatus, string> = { pending: "b-amber", approved: "b-green", rejected: "b-red" };

/** The list query string; "all" and empty values are left out, so the default request is just /api/admin/reviews. */
export function filterQuery(f: ReviewFilters): string {
  const p = new URLSearchParams();
  if (f.status !== "all") p.set("status", f.status);
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.page > 1) p.set("page", String(f.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Rating as "★★★★☆" for the table; clamped to 0–5 so a bad value never breaks the layout. */
export function stars(rating: number): string {
  const n = Math.max(0, Math.min(5, Math.round(rating)));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });
export function reviewDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : DATE.format(d);
}

export const reviewsApi = {
  list: (f: ReviewFilters): Promise<ClientResult<ReviewList>> => callApi<ReviewList>(`/api/admin/reviews${filterQuery(f)}`),
  setStatus: (id: number, status: ReviewStatus): Promise<ClientResult<{ review: AdminReview }>> => callApi<{ review: AdminReview }>(`/api/admin/reviews/${id}/status`, "PUT", { status }),
  setHomepage: (enabled: boolean): Promise<ClientResult<{ homepage: HomepageSwitch }>> => callApi<{ homepage: HomepageSwitch }>("/api/admin/reviews/homepage", "PUT", { enabled }),
};
