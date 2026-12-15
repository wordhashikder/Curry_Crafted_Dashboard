import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { PaymentsModule } from "@/components/finance/payments-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { PaymentList } from "@/lib/finance";

export const metadata: Metadata = { title: "Payments" };

/** Payments: Stripe payment records from the database, confirmed by Stripe's signed webhooks. */
export default async function PaymentsPage() {
  const res = await apiRequest<PaymentList & { error?: string }>("/api/admin/payments");
  if (res.status === 403) return <NoAccess module="Payments" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <PaymentsModule initial={res.data} />;
}
