import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { PromotionsModule } from "@/components/marketing/promotions-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { PromotionList } from "@/lib/marketing";

export const metadata: Metadata = { title: "Promotions" };

/** Promotions: read from the database and changed through the FastAPI admin API. */
export default async function Page() {
  const res = await apiRequest<PromotionList & { error?: string }>("/api/admin/promotions");
  if (res.status === 403) return <NoAccess module="Promotions" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <PromotionsModule initial={res.data} />;
}
