import type { Metadata } from "next";
import { MealPlansModule } from "@/components/catalogue/meal-plans-module";
import { NoAccess } from "@/components/common/modal";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { MealPlanList } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Meal Plans" };

/** Meal Plans module: the subscription offerings, saved through the FastAPI meal plans API. */
export default async function MealPlansPage() {
  const res = await apiRequest<MealPlanList & { error?: string }>("/api/admin/meal-plans");
  if (res.status === 403) return <NoAccess module="Meal Plans" message={res.data.error} />;
  if (!res.ok) throw new Error(res.data.error ?? OFFLINE_MESSAGE);
  return <MealPlansModule initial={res.data} />;
}
