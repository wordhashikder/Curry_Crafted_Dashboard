import type { Metadata } from "next";
import { BundlesModule } from "@/components/catalogue/bundles-module";
import { NoAccess } from "@/components/common/modal";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { BundleList } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Bundles" };

/** Bundles module: price, contents, steps, upgrades and add-ons, saved through the FastAPI bundles API. */
export default async function BundlesPage() {
  const res = await apiRequest<BundleList & { error?: string }>("/api/admin/bundles");
  if (res.status === 403) return <NoAccess module="Bundles" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <BundlesModule initial={res.data} />;
}
