import type { Metadata } from "next";
import { WholesaleModule } from "@/components/business/wholesale-module";
import { NoAccess } from "@/components/common/modal";
import { can, CAN } from "@/lib/access";
import { getCurrentStaff } from "@/lib/api";
import { londonToday } from "@/lib/dates";
import { demoWholesale } from "@/lib/wholesale";

export const metadata: Metadata = { title: "Wholesale & Trade" };
export const dynamic = "force-dynamic";

/** Wholesale & Trade. Runs on clearly labelled demo data until the enquiry API exists (see lib/wholesale.ts). Access follows the customer rules in lib/access.ts. */
export default async function Page() {
  const me = await getCurrentStaff();
  if (!me.staff) throw new Error(me.error);
  if (!can(me.staff.role, CAN.viewEnquiries)) return <NoAccess module="Wholesale & Trade" />;
  const today = londonToday();
  return <WholesaleModule initial={demoWholesale(today)} today={today} canManage={can(me.staff.role, CAN.manageEnquiries)} />;
}
