/*
 * Marketing and Website sections (Promotions, Newsletter, FAQs): types and the browser calls to the FastAPI admin API.
 */
import { callApi, type ClientResult } from "./client-api";
import { query } from "./download";

type Res<T> = Promise<ClientResult<T>>;

export type PromoStatus = "active" | "scheduled" | "expired" | "disabled" | "used_up";
export type Promotion = {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  valueLabel: string;
  description: string;
  scope: "all" | "products" | "bundles";
  scopeLabel: string;
  minSpendPence: number;
  newCustomersOnly: boolean;
  startsOn: string | null;
  endsOn: string | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  used: number;
  active: boolean;
  status: PromoStatus;
};
export type PromotionList = { promotions: Promotion[]; total: number; page: number; pages: number; counts: Record<"all" | PromoStatus, number> };
export type Redemption = { orderId: number; orderRef: string; customer: string; discountPence: number; paid: boolean; createdAt: string | null };
export type PromotionDraft = {
  code: string;
  kind: "percent" | "fixed";
  value: string;
  description: string;
  scope: "all" | "products" | "bundles";
  minSpend: string;
  newCustomersOnly: boolean;
  startsOn: string;
  endsOn: string;
  usageLimit: string;
  perCustomerLimit: string;
};

export type Subscriber = { id: number; email: string; status: "subscribed" | "unsubscribed"; consent: boolean; consentedAt: string | null; source: string; sourceLabel: string; joinedAt: string | null; unsubscribedAt: string | null };
export type SubscriberList = { subscribers: Subscriber[]; total: number; page: number; pages: number; counts: { all: number; subscribed: number; unsubscribed: number } };

export type Faq = { id: number; question: string; answer: string; category: string; order: number; active: boolean; updatedAt: string | null };
export type FaqList = { faqs: Faq[]; total: number; page: number; pages: number; categories: string[]; counts: { all: number; published: number; hidden: number } };
export type FaqDraft = { question: string; answer: string; category: string; active: boolean };

export const PROMO_BADGE: Record<PromoStatus, string> = { active: "b-green", scheduled: "b-blue", expired: "b-gray", disabled: "b-amber", used_up: "b-red" };
export const PROMO_LABEL: Record<PromoStatus, string> = { active: "Active", scheduled: "Scheduled", expired: "Expired", disabled: "Disabled", used_up: "Fully used" };

export const marketingApi = {
  promotions: (q: string, status: string, page: number): Res<PromotionList> => callApi<PromotionList>(`/api/admin/promotions${query({ q: q.trim(), status, page })}`),
  promotion: (code: string): Res<{ promotion: Promotion; redemptions: Redemption[] }> => callApi(`/api/admin/promotions/${encodeURIComponent(code)}`),
  createPromotion: (body: Record<string, unknown>): Res<{ promotion: Promotion }> => callApi("/api/admin/promotions", "POST", body),
  updatePromotion: (code: string, body: Record<string, unknown>): Res<{ promotion: Promotion }> => callApi(`/api/admin/promotions/${encodeURIComponent(code)}`, "PUT", body),
  setPromotionActive: (code: string, active: boolean): Res<{ promotion: Promotion }> => callApi(`/api/admin/promotions/${encodeURIComponent(code)}/active`, "PUT", { active }),

  subscribers: (q: string, status: string, page: number): Res<SubscriberList> => callApi<SubscriberList>(`/api/admin/newsletter${query({ q: q.trim(), status, page })}`),
  unsubscribe: (id: number): Res<{ subscriber: Subscriber }> => callApi(`/api/admin/newsletter/${id}/status`, "PUT", { status: "unsubscribed" }),

  faqs: (q: string, status: string, category: string, page: number): Res<FaqList> => callApi<FaqList>(`/api/admin/faqs${query({ q: q.trim(), status, category, page })}`),
  createFaq: (d: FaqDraft): Res<{ faq: Faq }> => callApi("/api/admin/faqs", "POST", d),
  updateFaq: (id: number, d: FaqDraft): Res<{ faq: Faq }> => callApi(`/api/admin/faqs/${id}`, "PUT", d),
  setFaqActive: (id: number, active: boolean): Res<{ faq: Faq }> => callApi(`/api/admin/faqs/${id}/active`, "PUT", { active }),
  moveFaq: (id: number, direction: "up" | "down"): Res<{ faq: Faq }> => callApi(`/api/admin/faqs/${id}/move`, "PUT", { direction }),
  deleteFaq: (id: number): Res<{ deleted: boolean }> => callApi(`/api/admin/faqs/${id}`, "DELETE", {}),
};

export const EMPTY_PROMO: PromotionDraft = { code: "", kind: "percent", value: "", description: "", scope: "all", minSpend: "", newCustomersOnly: false, startsOn: "", endsOn: "", usageLimit: "", perCustomerLimit: "" };
