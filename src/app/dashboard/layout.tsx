import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin-shell";
import { getCurrentStaff, getDashboardRaw, getFrozenRange } from "@/lib/api";
import { initials } from "@/lib/client-api";
import { toNotifications } from "@/lib/dashboard-data";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  // The backend checks the session cookie; a missing, expired or revoked session goes back to sign-in.
  const me = await getCurrentStaff();
  if (!me.staff) {
    if (me.status === 401 || me.status === 403) redirect("/login");
    throw new Error(me.error);
  }
  if (me.staff.mustChangePassword) redirect("/change-password");

  // Frozen range switch and the bell's recent notifications, both read from the backend on every page load.
  const [frozen, dashboard] = await Promise.all([getFrozenRange(), getDashboardRaw()]);
  const notifications = dashboard.ok ? toNotifications(dashboard.data) : [];
  const notificationTotal = dashboard.ok ? dashboard.data.notificationTotal : 0;
  const { staff } = me;

  return (
    <AdminShell
      user={{ name: staff.name, role: staff.role, initials: initials(staff.name) }}
      notifications={notifications}
      notificationTotal={notificationTotal}
      frozenRange={frozen}
    >
      {children}
    </AdminShell>
  );
}
