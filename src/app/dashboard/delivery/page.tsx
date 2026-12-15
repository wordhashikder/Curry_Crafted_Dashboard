import type { Metadata } from "next";
import { DeliveryHub } from "@/components/delivery/delivery-hub";
import { apiRequest, getCurrentStaff, OFFLINE_MESSAGE } from "@/lib/api";
import type { DeliveryResult } from "@/lib/delivery";
import type { DeliveryOps, PostcodeList } from "@/lib/orders";

export const metadata: Metadata = { title: "Delivery Management" };

/**
 * Delivery Management: daily operations, postcode coverage, and the settings (days, slots, cut-offs, charges).
 * Operations and coverage need the orders permission; a role without it still sees the settings.
 */
export default async function DeliveryPage() {
  const [res, me, ops, postcodes] = await Promise.all([
    apiRequest<DeliveryResult & { error?: string }>("/api/admin/settings/delivery"),
    getCurrentStaff(),
    apiRequest<DeliveryOps & { error?: string }>("/api/admin/delivery/operations"),
    apiRequest<PostcodeList & { error?: string }>("/api/admin/delivery/postcodes"),
  ]);
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  // Only the Super Admin may change settings and coverage (the backend enforces it; the controls mirror it).
  const canEdit = Boolean(me.staff && me.staff.role === "Super Admin");
  return <DeliveryHub settings={res.data.settings} canEditSettings={canEdit} ops={ops.ok ? ops.data : null} postcodes={postcodes.ok ? postcodes.data : null} />;
}
