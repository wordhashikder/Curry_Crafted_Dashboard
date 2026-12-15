/*
 * Catalogue modules (Categories, Bundles, Meal Plans, Subscriptions): types and the browser calls to the FastAPI
 * admin API (/api/admin/*, forwarded to the backend by src/proxy.ts).
 */
import { callApi, type ClientResult } from "./client-api";
import { query } from "./download";

export type Category = { id: number; key: string; name: string; description: string; displayOrder: number; active: boolean; products: number; liveProducts: number; updatedAt: string | null };
export type CategoryList = { categories: Category[]; total: number };
export type CategoryForm = { name: string; description: string; displayOrder: string };

export type BundleUpgrade = { slug: string; surchargePence: number };
export type BundleStep = { id?: string; title: string; subtitle: string; requiredQty: number; includedSlugs: string[]; upgradeOptions: BundleUpgrade[] };
export type BundleAddon = { id?: string; title: string; pricePence: number; originalPricePence: number; requiredQty: number; eligibleSlugs: string[] };
export type BundleFixed = { slug: string; label: string; qty: number };
export type BundleConfig = { fixedItems: BundleFixed[]; steps: BundleStep[]; addons: BundleAddon[] };
export type BundleSummaryLine = { title: string; requiredQty: number; options: number; upgrades: { name: string; surchargePence: number }[]; addonPence?: number };
export type Bundle = {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  image: string;
  range: "chilled" | "frozen";
  serves: string;
  mainsCount: number;
  sidesCount: number;
  pricePence: number;
  originalPricePence: number;
  savePence: number;
  priceTbc: boolean;
  sortOrder: number;
  active: boolean;
  structured: boolean;
  config: BundleConfig | null;
  components: { name: string; qty: number }[];
  structure: BundleSummaryLine[];
  live: boolean;
};
export type BundleDish = { slug: string; name: string; range: "chilled" | "frozen" | "both"; category: string };
export type BundleList = { bundles: Bundle[]; products: BundleDish[]; frozenRangeEnabled: boolean };

export type MealPlan = {
  id: number;
  name: string;
  description: string;
  frequency: "weekly" | "fortnightly" | "monthly";
  frequencyLabel: string;
  intervalDays: number;
  billingConfirmed: boolean;
  bundle: { id: number; name: string; active: boolean } | null;
  pricePence: number | null;
  priceTbc: boolean;
  notes: string;
  active: boolean;
  sortOrder: number;
  updatedAt: string | null;
};
export type MealPlanList = { plans: MealPlan[]; bundles: { id: number; name: string; range: string; active: boolean }[]; frequencies: { value: string; label: string }[] };

export type SubscriptionStatus = "active" | "paused" | "cancelled";
export type Subscription = {
  id: number;
  reference: string;
  name: string;
  customer: { id: number; name: string; email: string };
  frequencyLabel: string;
  intervalDays: number;
  meals: number;
  pricePence: number;
  status: SubscriptionStatus;
  since: string | null;
  nextBox: string | null;
  actions: { value: "pause" | "resume" | "skip" | "cancel"; label: string }[];
  updatedAt: string | null;
};
export type SubscriptionList = { subscriptions: Subscription[]; total: number; page: number; pages: number; counts: Record<SubscriptionStatus, number> };
export type SubscriptionFilters = { q: string; status: "all" | SubscriptionStatus; page: number };
export const NO_SUB_FILTERS: SubscriptionFilters = { q: "", status: "all", page: 1 };

type Res<T> = Promise<ClientResult<T>>;

export const catalogueApi = {
  categories: (q = ""): Res<CategoryList> => callApi<CategoryList>(`/api/admin/categories${query({ q: q.trim() })}`),
  createCategory: (b: unknown): Res<{ category: Category }> => callApi("/api/admin/categories", "POST", b),
  updateCategory: (id: number, b: unknown): Res<{ category: Category }> => callApi(`/api/admin/categories/${id}`, "PUT", b),
  setCategoryActive: (id: number, active: boolean): Res<{ category: Category }> => callApi(`/api/admin/categories/${id}/active`, "PUT", { active }),
  deleteCategory: (id: number): Res<{ deleted: { id: number; name: string } }> => callApi(`/api/admin/categories/${id}`, "DELETE", {}),

  bundles: (): Res<BundleList> => callApi<BundleList>("/api/admin/bundles"),
  createBundle: (b: unknown): Res<{ bundle: Bundle }> => callApi("/api/admin/bundles", "POST", b),
  updateBundle: (id: number, b: unknown): Res<{ bundle: Bundle }> => callApi(`/api/admin/bundles/${id}`, "PUT", b),
  setBundleActive: (id: number, active: boolean): Res<{ bundle: Bundle }> => callApi(`/api/admin/bundles/${id}/active`, "PUT", { active }),

  mealPlans: (): Res<MealPlanList> => callApi<MealPlanList>("/api/admin/meal-plans"),
  createMealPlan: (b: unknown): Res<{ plan: MealPlan }> => callApi("/api/admin/meal-plans", "POST", b),
  updateMealPlan: (id: number, b: unknown): Res<{ plan: MealPlan }> => callApi(`/api/admin/meal-plans/${id}`, "PUT", b),
  setMealPlanActive: (id: number, active: boolean): Res<{ plan: MealPlan }> => callApi(`/api/admin/meal-plans/${id}/active`, "PUT", { active }),

  subscriptions: (f: SubscriptionFilters): Res<SubscriptionList> => callApi<SubscriptionList>(`/api/admin/subscriptions${subscriptionQuery(f)}`),
  subscriptionAction: (id: number, action: string): Res<{ subscription: Subscription }> => callApi(`/api/admin/subscriptions/${id}/action`, "PUT", { action }),
};

export function subscriptionQuery(f: SubscriptionFilters): string {
  return query({ q: f.q.trim(), status: f.status, page: f.page });
}

export const SUB_BADGE: Record<SubscriptionStatus, string> = { active: "b-green", paused: "b-amber", cancelled: "b-gray" };
export const SUB_LABEL: Record<SubscriptionStatus, string> = { active: "Active", paused: "Paused", cancelled: "Cancelled" };

/** A short line for the form's error strip: the first field message the backend returned, otherwise its error text. */
export function firstError(data: { error?: string; fields?: Record<string, string> }): string {
  const f = data.fields ? Object.values(data.fields)[0] : undefined;
  return f ?? data.error ?? "That couldn't be saved.";
}

/** Validates the category form before it is sent (the backend checks again). Returns a message per field. */
export function categoryErrors(f: CategoryForm): Partial<Record<keyof CategoryForm, string>> {
  const e: Partial<Record<keyof CategoryForm, string>> = {};
  const name = f.name.trim();
  if (name.length < 2 || name.length > 80) e.name = "Enter a category name of 2 to 80 characters.";
  if (f.description.trim().length > 300) e.description = "Keep the description to 300 characters.";
  if (!/^\d{1,3}$/.test(f.displayOrder.trim())) e.displayOrder = "Enter a display order from 0 to 999.";
  return e;
}
