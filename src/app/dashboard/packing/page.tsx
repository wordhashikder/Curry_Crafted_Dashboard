import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { PackingModule } from "@/components/orders/packing-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { Packing } from "@/lib/orders";

export const metadata: Metadata = { title: "Packing Lists" };

/** Packing Lists module: customer-by-customer packing sheets for a day, from the FastAPI packing API. */
export default async function PackingPage() {
  const res = await apiRequest<Packing & { error?: string }>("/api/admin/packing");
  if (res.status === 403) return <NoAccess module="Packing Lists" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <PackingModule initial={res.data} />;
}
