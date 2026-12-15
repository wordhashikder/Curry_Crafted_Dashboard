import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { LoyaltyModule } from "@/components/customers/loyalty-module";
import { can, CAN } from "@/lib/access";
import { apiRequest, getCurrentStaff, OFFLINE_MESSAGE } from "@/lib/api";
import type { LedgerList, LoyaltyOverview } from "@/lib/customers";

export const metadata: Metadata = { title: "Loyalty" };

/** Loyalty: rules, figures and the points ledger from the database, changed through the FastAPI loyalty API. */
export default async function LoyaltyPage() {
  const [ov, ledger, me] = await Promise.all([
    apiRequest<LoyaltyOverview & { error?: string }>("/api/admin/loyalty"),
    apiRequest<LedgerList & { error?: string }>("/api/admin/loyalty/transactions"),
    getCurrentStaff(),
  ]);
  if (ov.status === 403) return <NoAccess module="Loyalty" message={ov.data.error} />;
  if (!ov.ok) throw new Error(ov.data.error ?? OFFLINE_MESSAGE);
  if (!ledger.ok) throw new Error(ledger.data.error ?? OFFLINE_MESSAGE);
  return <LoyaltyModule overview={ov.data} ledger={ledger.data} canAdjust={can(me.staff?.role, CAN.adjustLoyalty)} />;
}
