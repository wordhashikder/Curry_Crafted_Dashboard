import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { OrdersModule } from "@/components/orders/orders-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { OrderList } from "@/lib/orders";

export const metadata: Metadata = { title: "All Orders" };

/** All Orders module: every order from the database, moved through the workflow with the FastAPI orders API. */
export default async function OrdersPage() {
  const res = await apiRequest<OrderList & { error?: string }>("/api/admin/orders");
  if (res.status === 403) return <NoAccess module="All Orders" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <OrdersModule initial={res.data} />;
}
