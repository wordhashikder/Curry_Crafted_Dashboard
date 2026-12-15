import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { NewsletterModule } from "@/components/marketing/newsletter-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { SubscriberList } from "@/lib/marketing";

export const metadata: Metadata = { title: "Newsletter" };

/** Newsletter: read from the database and changed through the FastAPI admin API. */
export default async function Page() {
  const res = await apiRequest<SubscriberList & { error?: string }>("/api/admin/newsletter");
  if (res.status === 403) return <NoAccess module="Newsletter" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <NewsletterModule initial={res.data} />;
}
