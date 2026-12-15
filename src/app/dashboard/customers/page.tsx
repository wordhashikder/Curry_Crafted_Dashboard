import type { Metadata } from "next";
import { NoAccess } from "@/components/common/modal";
import { CustomersModule } from "@/components/customers/customers-module";
import { can, CAN } from "@/lib/access";
import { apiRequest, getCurrentStaff, OFFLINE_MESSAGE } from "@/lib/api";
import type { CustomerList } from "@/lib/customers";

export const metadata: Metadata = { title: "Customer List" };

/** Customer List: registered customers from the database, read and managed through the FastAPI customers API. */
export default async function CustomersPage() {
  const [res, me] = await Promise.all([apiRequest<CustomerList & { error?: string }>("/api/admin/customers"), getCurrentStaff()]);
  if (res.status === 403) return <NoAccess module="Customer List" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <CustomersModule initial={res.data} canManage={can(me.staff?.role, CAN.manageCustomers)} />;
}
