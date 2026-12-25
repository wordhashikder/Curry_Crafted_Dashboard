import type { Metadata } from "next";
import { CorporateModule } from "@/components/business/corporate-module";
import { NoAccess } from "@/components/common/modal";
import { can, CAN } from "@/lib/access";
import { getCurrentStaff } from "@/lib/api";
import { demoCorporate } from "@/lib/corporate";
import { londonToday } from "@/lib/dates";

export const metadata: Metadata = { title: "Corporate Catering" };
export const dynamic = "force-dynamic";

/** Corporate Catering. Runs on clearly labelled demo data until the enquiry API exists (see lib/corporate.ts). Access follows the customer rules in lib/access.ts. */
export default async function Page() {
  const me = await getCurrentStaff();
  if (!me.staff) throw new Error(me.error);
  if (!can(me.staff.role, CAN.viewEnquiries)) return <NoAccess module="Corporate Catering" />;
  const today = londonToday();
  return <CorporateModule initial={demoCorporate(today)} today={today} canManage={can(me.staff.role, CAN.manageEnquiries)} />;
}
