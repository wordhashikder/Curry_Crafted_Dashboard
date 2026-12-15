/*
 * Orders & Fulfilment modules (All Orders, Group Orders, Production, Packing Lists, Delivery operations): types,
 * helpers and the browser calls to the FastAPI admin API (/api/admin/*, forwarded to the backend by src/proxy.ts).
 */
import { callApi, type ClientResult } from "./client-api";
import { query } from "./download";

export type OrderStatus = "pending_payment" | "confirmed" | "preparing" | "dispatched" | "ready" | "delivered" | "collected" | "cancelled" | "refunded";
export type PackingStatus = "awaiting" | "in_progress" | "packed";

export type OrderRow = {
  id: number;
  reference: string;
  customer: { id: number | null; name: string; email: string; guest: boolean };
  fulfilment: "delivery" | "collection";
  date: string | null;
  slot: string;
  items: number;
  totalPence: number;
  status: OrderStatus;
  statusLabel: string;
  payment: "paid" | "unpaid" | "failed";
  paymentLabel: string;
  packingStatus: PackingStatus;
  packingLabel: string;
  nextStatus: OrderStatus | null;
  nextLabel: string | null;
  canCancel: boolean;
  createdAt: string | null;
};
export type OrderList = { orders: OrderRow[]; total: number; page: number; pages: number; today?: string; todaysOrders?: number; statuses: { value: string; label: string }[] };
export type OrderLine = { name: string; variant: string | null; kind: string; range: string; quantity: number; unitPence: number; totalPence: number; contents: { name: string; qty: number; included: boolean; surchargePence: number | null; addon: string | null }[] };
export type OrderDetail = OrderRow & {
  phone: string;
  address: { line1: string; line2: string; city: string; postcode: string };
  customerSince: string | null;
  frozenDispatchDate: string | null;
  frozenEstimate: string | null;
  chilledDate: string | null;
  collectionDate: string | null;
  lines: OrderLine[];
  pricing: { subtotalPence: number; discountPence: number; promoCode: string | null; rewardDiscountPence: number; chilledDeliveryPence: number; frozenDeliveryPence: number; totalPence: number };
  paidAt: string | null;
  history: { at: string | null; by: string; action: string; detail: Record<string, unknown> }[];
};
export type OrderFilters = { q: string; status: string; payment: string; fulfilment: string; date: string; page: number };
export const NO_ORDER_FILTERS: OrderFilters = { q: "", status: "all", payment: "all", fulfilment: "all", date: "all", page: 1 };

export type GroupOrder = { id: number; reference: string; name: string; code: string; owner: { id: number; name: string; email: string }; members: number; items: number; valuePence: number; status: "open" | "completed"; statusLabel: string; openedAt: string | null };
export type GroupOrderDetail = GroupOrder & { memberList: { name: string; items: number }[]; lines: { name: string; qty: number; unitPence: number }[] };
export type GroupOrderList = { groups: GroupOrder[]; total: number; page: number; pages: number; counts: Record<"open" | "completed", number> };
export type GroupFilters = { q: string; status: "all" | "open" | "completed"; page: number };
export const NO_GROUP_FILTERS: GroupFilters = { q: "", status: "all", page: 1 };

export type DayOption = { date: string; orders: number };
export type RunStatus = "planned" | "in_progress" | "completed" | "on_hold";
export type Production = {
  date: string;
  dateLabel: string;
  status: RunStatus;
  statusLabel: string;
  statusUpdatedBy: string | null;
  statusUpdatedAt: string | null;
  statuses: { value: RunStatus; label: string }[];
  kpis: { orders: number; products: number; portions: number };
  products: { productId: number; name: string; category: string; categoryLabel: string; qty: number; direct: number; viaBundles: number; orders: number; sku: string }[];
  bundles: { name: string; qty: number; orders: number; parts: { name: string; qty: number }[] }[];
  special: { kind: string; name: string; label: string; qty: number }[];
  days: DayOption[];
};

export type PackOrder = {
  orderId: number;
  reference: string;
  name: string;
  phone: string;
  postcode: string;
  slot: string;
  leg: "delivery" | "frozen" | "collection";
  status: OrderStatus;
  statusLabel: string;
  packingStatus: PackingStatus;
  packingLabel: string;
  units: number;
  lines: { name: string; variant: string | null; qty: number; contents: { name: string; qty: number; note: string }[] }[];
  canPack: boolean;
};
export type PackGroup = { orders: PackOrder[]; count: number; awaiting: number; inProgress: number; packed: number };
export type Packing = { date: string; dateLabel: string; delivery: PackGroup; collection: PackGroup; days: DayOption[] };

export type DeliveryStop = { orderId: number; reference: string; name: string; phone: string; address: string; postcode: string; slotId: string | null; slot: string; units: number; status: OrderStatus; statusLabel: string; packingStatus: PackingStatus; packingLabel: string; nextStatus: OrderStatus | null; nextLabel: string | null; leg: "delivery" | "frozen" };
export type DeliveryOps = {
  date: string;
  dateLabel: string;
  isDeliveryDay: boolean;
  kpis: { stops: number; outForDelivery: number; delivered: number; toDispatch: number; frozenDispatches: number; collections: number };
  slots: { id: string; label: string; orders: number; capacity: number }[];
  stops: DeliveryStop[];
  frozen: DeliveryStop[];
  days: DayOption[];
};
export type Postcode = { prefix: string; label: string; active: boolean };
export type PostcodeList = { postcodes: Postcode[]; active: number; total: number };

type Res<T> = Promise<ClientResult<T>>;
/** All Orders and Guest Orders share one screen; Guest Orders reads the same orders through its own endpoints. */
export type OrdersBase = "orders" | "guest-orders";

export function orderQuery(f: OrderFilters): string {
  return query({ q: f.q.trim(), status: f.status, payment: f.payment, fulfilment: f.fulfilment, date: f.date, page: f.page });
}

export const ordersApi = {
  list: (f: OrderFilters, base: OrdersBase = "orders"): Res<OrderList> => callApi<OrderList>(`/api/admin/${base}${orderQuery(f)}`),
  get: (id: number, base: OrdersBase = "orders"): Res<{ order: OrderDetail }> => callApi(`/api/admin/${base}/${id}`),
  advance: (id: number): Res<{ order: OrderDetail }> => callApi(`/api/admin/orders/${id}/advance`, "PUT", {}),
  cancel: (id: number, note: string): Res<{ order: OrderDetail }> => callApi(`/api/admin/orders/${id}/status`, "PUT", { status: "cancelled", note }),
  setPacking: (id: number, packing: PackingStatus): Res<{ order: OrderDetail }> => callApi(`/api/admin/orders/${id}/packing`, "PUT", { packing }),

  groups: (f: GroupFilters): Res<GroupOrderList> => callApi<GroupOrderList>(`/api/admin/group-orders${query({ q: f.q.trim(), status: f.status, page: f.page })}`),
  group: (id: number): Res<{ group: GroupOrderDetail }> => callApi(`/api/admin/group-orders/${id}`),

  production: (date: string): Res<Production> => callApi<Production>(`/api/admin/production${query({ date })}`),
  setRunStatus: (date: string, status: RunStatus): Res<Production> => callApi("/api/admin/production/status", "PUT", { date, status }),

  packing: (date: string): Res<Packing> => callApi<Packing>(`/api/admin/packing${query({ date })}`),
  startPacking: (date: string, group: "delivery" | "collection"): Res<Packing> => callApi("/api/admin/packing/start", "PUT", { date, group }),

  deliveryOps: (date: string): Res<DeliveryOps> => callApi<DeliveryOps>(`/api/admin/delivery/operations${query({ date })}`),
  postcodes: (): Res<PostcodeList> => callApi<PostcodeList>("/api/admin/delivery/postcodes"),
  addPostcode: (prefix: string, label: string): Res<{ postcode: Postcode }> => callApi("/api/admin/delivery/postcodes", "POST", { prefix, label }),
  setPostcodeActive: (prefix: string, active: boolean): Res<{ postcode: Postcode }> => callApi(`/api/admin/delivery/postcodes/${encodeURIComponent(prefix)}/active`, "PUT", { active }),
};

export const ORDER_BADGE: Record<string, string> = {
  pending_payment: "b-amber",
  confirmed: "b-blue",
  preparing: "b-gold",
  dispatched: "b-blue",
  ready: "b-blue",
  delivered: "b-green",
  collected: "b-green",
  cancelled: "b-red",
  refunded: "b-gray",
};
export const PAYMENT_BADGE: Record<string, string> = { paid: "b-green", unpaid: "b-amber", failed: "b-red" };
export const PACKING_BADGE: Record<string, string> = { awaiting: "b-gray", in_progress: "b-gold", packed: "b-green" };
export const RUN_BADGE: Record<string, string> = { planned: "b-gray", in_progress: "b-gold", completed: "b-green", on_hold: "b-amber" };

/** The order status a delivery or collection order moves to next; the wording of the button comes from the backend. */
export function actionLabel(o: Pick<OrderRow, "nextLabel">): string {
  return o.nextLabel ?? "";
}

/** Today's date in London as YYYY-MM-DD, used to pick the first day shown. */
export function todayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Escapes text for the print window (the printed sheets are built as HTML strings). */
export function esc(s: string | number | null | undefined): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

/** Opens a clean print view of the given body HTML (already escaped by `esc`) and prints it. */
export function printHtml(title: string, body: string): boolean {
  const w = window.open("", "_blank", "width=900,height=700");
  if (!w) return false;
  w.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
      body{font:13px/1.45 system-ui,sans-serif;color:#17251b;margin:24px}
      h1{font-size:20px;margin:0 0 2px} h2{font-size:15px;margin:22px 0 6px} .muted{color:#667}
      table{width:100%;border-collapse:collapse;margin-top:8px} th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ddd;vertical-align:top} th{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#556}
      .order{page-break-inside:avoid;border:1px solid #ccc;border-radius:8px;padding:10px 12px;margin:10px 0} .order h3{margin:0 0 4px;font-size:14px}
      ul{margin:4px 0 0;padding-left:18px} .box{display:inline-block;width:12px;height:12px;border:1.5px solid #333;margin-right:6px;vertical-align:-2px}
    </style></head><body>${body}</body></html>`,
  );
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
  return true;
}
