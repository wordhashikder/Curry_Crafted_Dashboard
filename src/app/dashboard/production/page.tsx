import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { ProductionModule } from "@/components/orders/production-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { Production } from "@/lib/orders";

export const metadata: Metadata = { title: "Production" };

/** Production module: quantities for a day, added up from paid orders by the FastAPI production API. */
export default async function ProductionPage() {
  const res = await apiRequest<Production & { error?: string }>("/api/admin/production");
  if (res.status === 403) return <NoAccess module="Production" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <ProductionModule initial={res.data} />;
}
