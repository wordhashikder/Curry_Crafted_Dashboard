import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { OrdersModule } from "@/components/orders/orders-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { OrderList } from "@/lib/orders";

export const metadata: Metadata = { title: "Guest Orders" };

/** Guest Orders: orders placed without an account. Same table and order view as All Orders, read through the guest endpoints. */
export default async function GuestOrdersPage() {
  const res = await apiRequest<OrderList & { error?: string }>("/api/admin/guest-orders");
  if (res.status === 403) return <NoAccess module="Guest Orders" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <OrdersModule initial={res.data} base="guest-orders" />;
}
