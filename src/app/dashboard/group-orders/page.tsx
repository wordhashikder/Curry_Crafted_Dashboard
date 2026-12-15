import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { GroupOrdersModule } from "@/components/orders/group-orders-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { GroupOrderList } from "@/lib/orders";

export const metadata: Metadata = { title: "Group Orders" };

/** Group Orders module (read-only): shared baskets from the database. */
export default async function GroupOrdersPage() {
  const res = await apiRequest<GroupOrderList & { error?: string }>("/api/admin/group-orders");
  if (res.status === 403) return <NoAccess module="Group Orders" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <GroupOrdersModule initial={res.data} />;
}
