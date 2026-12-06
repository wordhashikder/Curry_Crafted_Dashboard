import { fmtDate, money, plural } from "./dates";

/*
 * Dashboard home figures. Everything is computed by the FastAPI backend from the live database
 * (GET /api/v1/admin/dashboard); this file only turns that response into what the screen shows.
 */

export type Kpi = { label: string; value: string; sub: string };
export type Segment = { label: string; value: number };

/** The backend's response for GET /api/v1/admin/dashboard. Money is in pence, dates are UK calendar days (YYYY-MM-DD). */
export type DashboardRaw = {
  today: string;
  counts: {
    totalOrders: number;
    newToday: number;
    pending: number;
    processing: number;
    completed: number;
    revenuePence: number;
    customers: number;
    activeCustomers: number;
    activePlans: number;
    pausedPlans: number;
    pendingEnquiries: number;
    upcomingFulfilments: number;
    awaitingProcessing: number;
    inPreparation: number;
    notPacked: number;
    paymentsVerified: number;
  };
  revenue: { date: string; pence: number }[];
  orderStatus: Segment[];
  nextDeliveryDate: string | null;
  deliveryDays: string[];
  deliverySlots: number;
  demand: { name: string; qty: number }[];
  enquiries: { channel: string; ref: string; org: string; status: string; receivedDate: string; slug: string }[];
  recentOrders: { ref: string; customer: string; type: string; fulfilmentDate: string | null; totalPence: number; payment: string; status: string }[];
  notifications: { event: string; to: string; at: string }[];
  notificationTotal: number;
};

const pounds = (pence: number) => pence / 100;

/** "5 Dec 12:04" in UK time. */
export function fmtNotificationTime(isoTime: string): string {
  const d = new Date(isoTime);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/London" });
  return `${day} ${time}`;
}

export function toNotifications(raw: Pick<DashboardRaw, "notifications">) {
  return raw.notifications.map((n) => ({ event: n.event, to: n.to, at: fmtNotificationTime(n.at) }));
}

export function toDashboardData(raw: DashboardRaw) {
  const c = raw.counts;
  const revenue = raw.revenue.map((r) => ({ date: r.date, sum: pounds(r.pence) }));
  const last7 = revenue.slice(7).reduce((a, b) => a + b.sum, 0);
  const prev7 = revenue.slice(0, 7).reduce((a, b) => a + b.sum, 0);
  const delta = prev7 ? Math.round(((last7 - prev7) / prev7) * 100) : 0;

  const kpis: Kpi[] = [
    { label: "Total orders", value: String(c.totalOrders), sub: "all time" },
    { label: "New orders", value: String(c.newToday), sub: "received today" },
    { label: "Pending orders", value: String(c.pending), sub: "awaiting action" },
    { label: "Processing orders", value: String(c.processing), sub: "in the kitchen" },
    { label: "Completed orders", value: String(c.completed), sub: "fulfilled" },
    { label: "Total revenue", value: money(pounds(c.revenuePence)), sub: "paid orders" },
    { label: "Total customers", value: String(c.customers), sub: `${c.activeCustomers} active` },
    { label: "Active subscriptions", value: String(c.activePlans), sub: `${c.pausedPlans} paused` },
    { label: "Pending enquiries", value: String(c.pendingEnquiries), sub: "contact form messages" },
    { label: "Upcoming deliveries", value: String(c.upcomingFulfilments), sub: "next 7 days" },
  ];

  const days = raw.deliveryDays.join(" · ");
  return {
    today: raw.today,
    todayLabel: fmtDate(raw.today),
    kpis,
    revenue,
    revenueDelta: delta,
    orderStatus: raw.orderStatus,
    operations: [
      { icon: "clock" as const, title: `${plural(c.awaitingProcessing, "order")} awaiting processing`, note: "Confirmed orders enter the production plan automatically" },
      { icon: "cloche" as const, title: `${plural(c.inPreparation, "order")} in preparation`, note: `Packing workload: ${plural(c.notPacked, "order")} not yet packed` },
      {
        icon: "truck" as const,
        title: raw.nextDeliveryDate ? `Next delivery day: ${fmtDate(raw.nextDeliveryDate)}` : "No delivery day in the next two weeks",
        note: `${days || "No delivery days set"} · ${plural(raw.deliverySlots, "slot")} configured`,
      },
    ],
    demand: raw.demand.map((d) => ({ name: d.name, qty: d.qty, note: plural(d.qty, "portion") })),
    paymentsVerified: c.paymentsVerified,
    enquiries: raw.enquiries.map((e) => ({ channel: e.channel, ref: e.ref, org: e.org, status: e.status, received: fmtDate(e.receivedDate), slug: e.slug })),
    recentOrders: raw.recentOrders.map((o) => ({
      ref: o.ref,
      customer: o.customer,
      type: o.type,
      fulfilment: o.fulfilmentDate ? fmtDate(o.fulfilmentDate) : "—",
      total: money(pounds(o.totalPence)),
      payment: o.payment,
      status: o.status,
    })),
  };
}

export type DashboardData = ReturnType<typeof toDashboardData>;

export function revenueCsv(rows: { date: string; sum: number }[]): string {
  return `date,revenue\n${rows.map((r) => `${r.date},${r.sum.toFixed(2)}`).join("\n")}`;
}
