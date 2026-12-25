import type { Metadata } from "next";
import { WhiteLabelModule } from "@/components/business/whitelabel-module";
import { NoAccess } from "@/components/common/modal";
import { can, CAN } from "@/lib/access";
import { getCurrentStaff } from "@/lib/api";
import { londonToday } from "@/lib/dates";
import { demoWhiteLabel } from "@/lib/whitelabel";

export const metadata: Metadata = { title: "White-label Supply" };
export const dynamic = "force-dynamic";

/** White-label Supply. Runs on clearly labelled demo data until the enquiry API exists (see lib/whitelabel.ts). Access follows the customer rules in lib/access.ts. */
export default async function Page() {
  const me = await getCurrentStaff();
  if (!me.staff) throw new Error(me.error);
  if (!can(me.staff.role, CAN.viewEnquiries)) return <NoAccess module="White-label Supply" />;
  const today = londonToday();
  return <WhiteLabelModule initial={demoWhiteLabel(today)} today={today} canManage={can(me.staff.role, CAN.manageEnquiries)} />;
}
