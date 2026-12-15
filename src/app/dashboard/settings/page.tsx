import type { Metadata } from "next";
import { SettingsModule } from "@/components/administration/settings-module";
import { NoAccess } from "@/components/common/modal";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { BusinessSettings } from "@/lib/administration";

export const metadata: Metadata = { title: "Business Settings" };

/** Business Settings: the central configuration, read and saved through the FastAPI administration API. */
export default async function SettingsPage() {
  const res = await apiRequest<BusinessSettings & { error?: string }>("/api/admin/business-settings");
  if (res.status === 403) return <NoAccess module="Business Settings" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <SettingsModule initial={res.data} />;
}
