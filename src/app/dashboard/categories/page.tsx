import type { Metadata } from "next";
import { CategoriesModule } from "@/components/catalogue/categories-module";
import { NoAccess } from "@/components/common/modal";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { CategoryList } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Categories" };

/** Categories module: the real catalogue categories, managed through the FastAPI categories API. */
export default async function CategoriesPage() {
  const res = await apiRequest<CategoryList & { error?: string }>("/api/admin/categories");
  if (res.status === 403) return <NoAccess module="Categories" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <CategoriesModule initial={res.data} />;
}
