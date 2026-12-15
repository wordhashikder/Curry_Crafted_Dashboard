import type { Metadata } from "next";
import { StaffModule } from "@/components/administration/staff-module";
import { NoAccess } from "@/components/common/modal";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { StaffOverview } from "@/lib/administration";

export const metadata: Metadata = { title: "Staff & Roles" };

/** Staff & Roles: staff accounts and the permission matrix, managed through the FastAPI administration API (Super Admin only). */
export default async function StaffPage() {
  const res = await apiRequest<StaffOverview & { error?: string }>("/api/admin/staff");
  if (res.status === 403) return <NoAccess module="Staff & Roles" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <StaffModule initial={res.data} />;
}
