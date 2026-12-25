import type { Metadata } from "next";
import { PartnershipsModule } from "@/components/business/partnerships-module";
import { NoAccess } from "@/components/common/modal";
import { can, CAN } from "@/lib/access";
import { getCurrentStaff } from "@/lib/api";
import { londonToday } from "@/lib/dates";
import { demoPartnerships } from "@/lib/partnerships";

export const metadata: Metadata = { title: "Partnerships" };
export const dynamic = "force-dynamic";

/** Partnerships. Runs on clearly labelled demo data until the enquiry API exists (see lib/partnerships.ts). Access follows the customer rules in lib/access.ts. */
export default async function Page() {
  const me = await getCurrentStaff();
  if (!me.staff) throw new Error(me.error);
  if (!can(me.staff.role, CAN.viewEnquiries)) return <NoAccess module="Partnerships" />;
  const today = londonToday();
  return <PartnershipsModule initial={demoPartnerships(today)} today={today} canManage={can(me.staff.role, CAN.manageEnquiries)} />;
}
