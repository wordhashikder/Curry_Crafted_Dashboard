import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { FaqsModule } from "@/components/marketing/faqs-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { FaqList } from "@/lib/marketing";

export const metadata: Metadata = { title: "FAQs" };

/** FAQs: read from the database and changed through the FastAPI admin API. */
export default async function Page() {
  const res = await apiRequest<FaqList & { error?: string }>("/api/admin/faqs");
  if (res.status === 403) return <NoAccess module="FAQs" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <FaqsModule initial={res.data} />;
}
