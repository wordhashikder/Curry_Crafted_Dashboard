/*
 * Finance section (Payments, Refunds, Reports): types and the browser calls to the FastAPI admin API.
 */
import { callApi, type ClientResult } from "./client-api";
import { query } from "./download";

type Res<T> = Promise<ClientResult<T>>;

export type StripeStatus = { connected: boolean; mode: "off" | "test" | "live" | string; webhookSecretSet: boolean };
export type PaymentRow = {
  id: number;
  orderId: number;
  orderRef: string;
  customer: string;
  method: string;
  amountPence: number;
  status: "pending" | "succeeded" | "failed" | "expired";
  refundedPence: number;
  refundState: "none" | "partial" | "full";
  webhook: "verified" | "confirmed_at_stripe" | "waiting";
  intent: string | null;
  createdAt: string | null;
  paidAt: string | null;
};
export type PaymentList = {
  payments: PaymentRow[];
  total: number;
  page: number;
  pages: number;
  summary: { collectedPence: number; collectedCount: number; refundedPence: number; pendingCount: number; problemCount: number };
  stripe: StripeStatus;
};
export type RefundRow = {
  id: number;
  ref: string;
  orderId: number;
  orderRef: string;
  customer: string;
  amountPence: number;
  reason: string;
  status: "pending" | "succeeded" | "failed";
  failure: string | null;
  issuedBy: string | null;
  createdAt: string | null;
};
export type RefundList = { refunds: RefundRow[]; total: number; page: number; pages: number; refundedPence: number; stripe: StripeStatus };
export type RefundableOrder = { id: number; reference: string; customer: string; totalPence: number; refundedPence: number; remainingPence: number; paidAt: string | null };

export type SalesReport = {
  days: number;
  from: string;
  to: string;
  kpis: { revenuePence: number; orders: number; averageOrderPence: number; refundedPence: number; netRevenuePence: number; discountPence: number };
  daily: { date: string; revenuePence: number; orders: number }[];
  weekly: { weekStart: string; revenuePence: number; orders: number; averagePence: number; refundedPence: number; discountPence: number }[];
  periods: number[];
};
export type ProductReport = {
  days: number;
  from: string;
  to: string;
  topProducts: { name: string; units: number; revenuePence: number }[];
  categories: { name: string; units: number; revenuePence: number }[];
  bundles: { name: string; units: number; revenuePence: number }[];
  mealPlans: { name: string; active: number; paused: number; cancelled: number; activeValuePence: number }[];
  totals: { units: number; products: number; bundlesSold: number };
  periods: number[];
};
export type OperationsReport = {
  days: number;
  from: string;
  to: string;
  fulfilment: { type: string; label: string; orders: number; revenuePence: number }[];
  slots: { label: string; type: string; orders: number }[];
  statuses: { status: string; label: string; orders: number }[];
  collectionLocations: { name: string; orders: number }[];
  production: { ordersToPack: number; awaiting: number; inProgress: number; packed: number; unitsOpen: number; distinctProducts: number };
  completed: number;
  periods: number[];
};
export type ReportKind = "sales" | "products" | "operations";

export const financeApi = {
  payments: (q: string, status: string, page: number): Res<PaymentList> => callApi<PaymentList>(`/api/admin/payments${query({ q: q.trim(), status, page })}`),
  refunds: (q: string, status: string, page: number): Res<RefundList> => callApi<RefundList>(`/api/admin/refunds${query({ q: q.trim(), status, page })}`),
  refundable: (q: string): Res<{ orders: RefundableOrder[] }> => callApi(`/api/admin/refunds/orders${query({ q: q.trim() })}`),
  refund: (orderId: number, amountPence: number | null, reason: string): Res<{ refund: RefundRow }> => callApi("/api/admin/refunds", "POST", { orderId, amountPence, reason }),
  report: <T>(kind: ReportKind, days: number): Res<T> => callApi<T>(`/api/admin/reports/${kind}${query({ days })}`),
};

export const PAYMENT_STATUS_BADGE: Record<string, string> = { succeeded: "b-green", pending: "b-amber", failed: "b-red", expired: "b-gray" };
export const PAYMENT_STATUS_LABEL: Record<string, string> = { succeeded: "Paid", pending: "Awaiting payment", failed: "Failed", expired: "Expired" };
export const REFUND_BADGE: Record<string, string> = { succeeded: "b-green", pending: "b-amber", failed: "b-red" };
export const REFUND_LABEL: Record<string, string> = { succeeded: "Refunded", pending: "Processing", failed: "Failed" };
export const WEBHOOK_LABEL: Record<string, string> = { verified: "Verified by webhook", confirmed_at_stripe: "Confirmed with Stripe", waiting: "Waiting for Stripe" };
export const WEBHOOK_BADGE: Record<string, string> = { verified: "b-green", confirmed_at_stripe: "b-blue", waiting: "b-amber" };

export function stripeModeLabel(s: StripeStatus): string {
  if (!s.connected) return "Not connected";
  return s.mode === "live" ? "Live" : s.mode === "test" ? "Test mode" : "Connected";
}
