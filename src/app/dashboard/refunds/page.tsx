import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { RefundsModule } from "@/components/finance/refunds-module";
import { can, CAN } from "@/lib/access";
import { apiRequest, getCurrentStaff, OFFLINE_MESSAGE } from "@/lib/api";
import type { RefundList } from "@/lib/finance";

export const metadata: Metadata = { title: "Refunds" };

/** Refunds: refunds issued through Stripe, with the permission-controlled "Initiate refund" action. */
export default async function RefundsPage() {
  const [res, me] = await Promise.all([apiRequest<RefundList & { error?: string }>("/api/admin/refunds"), getCurrentStaff()]);
  if (res.status === 403) return <NoAccess module="Refunds" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <RefundsModule initial={res.data} canRefund={can(me.staff?.role, CAN.manageRefunds)} />;
}
