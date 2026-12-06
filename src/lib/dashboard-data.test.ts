import { describe, expect, it } from "vitest";
import { addDays, nextWeekday } from "./dates";
import { type DashboardRaw, fmtNotificationTime, revenueCsv, toDashboardData } from "./dashboard-data";
import { NAV_ITEMS, navItemForPath } from "./nav";

const raw: DashboardRaw = {
  today: "2026-12-06",
  counts: {
    totalOrders: 3, newToday: 1, pending: 1, processing: 1, completed: 1, revenuePence: 6295, customers: 2, activeCustomers: 1,
    activePlans: 1, pausedPlans: 1, pendingEnquiries: 0, upcomingFulfilments: 2, awaitingProcessing: 1, inPreparation: 1, notPacked: 2, paymentsVerified: 3,
  },
  revenue: Array.from({ length: 14 }, (_, i) => ({ date: addDays("2026-12-06", i - 13), pence: i < 7 ? 1000 : 2000 })),
  orderStatus: [{ label: "Confirmed", value: 1 }, { label: "Preparing", value: 1 }, { label: "Completed", value: 1 }],
  nextDeliveryDate: "2026-12-11",
  deliveryDays: ["Friday", "Saturday"],
  deliverySlots: 4,
  demand: [{ name: "Chicken Tikka Masala", qty: 1 }],
  enquiries: [{ channel: "Contact form", ref: "CM-1", org: "Jo", status: "New", receivedDate: "2026-12-05", slug: "customers" }],
  recentOrders: [{ ref: "CC-1", customer: "Jo", type: "Delivery", fulfilmentDate: null, totalPence: 1999, payment: "Paid", status: "Confirmed" }],
  notifications: [{ event: "Order confirmation", to: "jo@example.com", at: "2026-07-01T11:04:00.000Z" }],
  notificationTotal: 1,
};

describe("dashboard data from the backend", () => {
  const d = toDashboardData(raw);
  it("converts pence to pounds and keeps the 10 statistic cards", () => {
    expect(d.kpis).toHaveLength(10);
    expect(d.kpis.find((k) => k.label === "Total revenue")?.value).toBe("£62.95");
    expect(d.revenue.at(-1)).toEqual({ date: "2026-12-06", sum: 20 });
  });
  it("computes the week-on-week change", () => {
    expect(d.revenueDelta).toBe(100);
  });
  it("formats operations, orders and enquiries", () => {
    expect(d.operations[2].title).toBe("Next delivery day: 11 Dec 2026");
    expect(d.operations[2].note).toBe("Friday · Saturday · 4 slots configured");
    expect(d.recentOrders[0]).toMatchObject({ total: "£19.99", fulfilment: "—" });
    expect(d.enquiries[0].received).toBe("5 Dec 2026");
  });
  it("shows notification times in UK time (BST in summer)", () => {
    expect(fmtNotificationTime("2026-07-01T11:04:00.000Z")).toBe("1 Jul 12:04");
  });
  it("exports CSV", () => {
    expect(revenueCsv(d.revenue).split("\n")[0]).toBe("date,revenue");
  });
});

describe("dates and nav", () => {
  it("handles month ends and weekdays", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(nextWeekday("2026-12-06", 5)).toBe("2026-12-11");
  });
  it("has every sidebar item and resolves paths", () => {
    expect(NAV_ITEMS).toHaveLength(28);
    expect(navItemForPath("/dashboard")?.slug).toBe("dashboard");
    expect(navItemForPath("/dashboard/orders")?.title).toBe("All Orders");
  });
});
