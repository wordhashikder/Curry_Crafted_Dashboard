import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { ReferralsModule } from "@/components/customers/referrals-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { ReferralList } from "@/lib/customers";

export const metadata: Metadata = { title: "Referrals" };

/** Referrals: codes, activity and reward rules from the database. */
export default async function ReferralsPage() {
  const res = await apiRequest<ReferralList & { error?: string }>("/api/admin/referrals");
  if (res.status === 403) return <NoAccess module="Referrals" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <ReferralsModule initial={res.data} />;
}
