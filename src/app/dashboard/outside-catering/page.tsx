import type { Metadata } from "next";
import { OutsideModule } from "@/components/business/outside-module";
import { NoAccess } from "@/components/common/modal";
import { can, CAN } from "@/lib/access";
import { getCurrentStaff } from "@/lib/api";
import { londonToday } from "@/lib/dates";
import { demoOutside } from "@/lib/outside";

export const metadata: Metadata = { title: "Outside Catering" };
export const dynamic = "force-dynamic";

/** Outside Catering. Runs on clearly labelled demo data until the enquiry API exists (see lib/outside.ts). Access follows the customer rules in lib/access.ts. */
export default async function Page() {
  const me = await getCurrentStaff();
  if (!me.staff) throw new Error(me.error);
  if (!can(me.staff.role, CAN.viewEnquiries)) return <NoAccess module="Outside Catering" />;
  const today = londonToday();
  return <OutsideModule initial={demoOutside(today)} today={today} canManage={can(me.staff.role, CAN.manageEnquiries)} />;
}
