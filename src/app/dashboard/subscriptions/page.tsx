import type { Metadata } from "next";
import { SubscriptionsModule } from "@/components/catalogue/subscriptions-module";
import { NoAccess } from "@/components/common/modal";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { SubscriptionList } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Subscriptions" };

/** Subscriptions module: customers' meal plans from the database, managed through the FastAPI subscriptions API. */
export default async function SubscriptionsPage() {
  const res = await apiRequest<SubscriptionList & { error?: string }>("/api/admin/subscriptions");
  if (res.status === 403) return <NoAccess module="Subscriptions" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <SubscriptionsModule initial={res.data} />;
}
