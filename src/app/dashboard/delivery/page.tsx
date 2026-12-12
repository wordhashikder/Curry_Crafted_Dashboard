import type { Metadata } from "next";
import { DeliveryModule } from "@/components/delivery/delivery-module";
import { apiRequest, getCurrentStaff, OFFLINE_MESSAGE } from "@/lib/api";
import type { DeliveryResult } from "@/lib/delivery";

export const metadata: Metadata = { title: "Delivery Management" };

/** Delivery Management: days, time slots, cut-offs, charges and minimum orders, saved through the FastAPI settings API. */
export default async function DeliveryPage() {
  const [res, me] = await Promise.all([apiRequest<DeliveryResult & { error?: string }>("/api/admin/settings/delivery"), getCurrentStaff()]);
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  // Only the Super Admin may change settings (the backend enforces it; the Save button mirrors it).
  const canEdit = Boolean(me.staff && me.staff.role === "Super Admin");
  return <DeliveryModule initial={res.data.settings} canEdit={canEdit} />;
}
