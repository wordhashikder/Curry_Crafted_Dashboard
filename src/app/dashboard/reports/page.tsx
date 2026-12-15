import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { ReportsModule } from "@/components/finance/reports-module";
import { can, CAN } from "@/lib/access";
import { apiRequest, getCurrentStaff, OFFLINE_MESSAGE } from "@/lib/api";
import type { ReportKind } from "@/lib/finance";

export const metadata: Metadata = { title: "Reports" };

/** Reports: one page with Sales, Production and Operational sections. The sections shown follow the staff member's role; the backend checks each one. */
export default async function ReportsPage() {
  const me = await getCurrentStaff();
  const role = me.staff?.role;
  const allowed = (["sales", "products", "operations"] as ReportKind[]).filter((k) => can(role, CAN.reports[k]));
  if (allowed.length === 0) return <NoAccess module="Reports" />;
  const first = allowed[0];
  const res = await apiRequest<{ error?: string }>(`/api/admin/reports/${first}`);
  if (res.status === 403) return <NoAccess module="Reports" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <ReportsModule initial={{ [first]: res.data }} allowed={allowed} />;
}
