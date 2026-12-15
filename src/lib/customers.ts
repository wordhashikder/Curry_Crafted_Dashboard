/*
 * Customers section (Customer List, Loyalty, Referrals): types and the browser calls to the FastAPI admin API
 * (/api/admin/*, forwarded to the backend by src/proxy.ts).
 */
import { callApi, type ClientResult } from "./client-api";
import { query } from "./download";

type Res<T> = Promise<ClientResult<T>>;

export type CustomerRow = {
  id: number;
  name: string;
  email: string;
  phone: string;
  registeredAt: string | null;
  orders: number;
  points: number;
  creditPence: number;
  marketing: boolean;
  active: boolean;
  referralCode: string;
};
export type CustomerList = { customers: CustomerRow[]; total: number; page: number; pages: number; counts: { all: number; active: number; deactivated: number } };
export type CustomerNote = { id: number; body: string; by: string; createdAt: string | null };
export type CustomerProfile = {
  customer: CustomerRow & { marketingSms: boolean; orderUpdates: boolean };
  addresses: { id: number; label: string; line: string; default: boolean }[];
  orders: { id: number; reference: string; totalPence: number; status: string; statusLabel: string; payment: string; fulfilment: string; createdAt: string | null }[];
  subscriptions: { id: number; name: string; status: string; frequency: string; pricePence: number }[];
  loyalty: { id: number; ref: string; kind: string; points: number; description: string; createdAt: string | null }[];
  referrals: { code: string; referredBy: string | null; made: { name: string; status: string; createdAt: string | null }[] };
  groupOrders: { id: number; name: string; status: string }[];
  notes: CustomerNote[];
};
export type CustomerFilters = { q: string; account: "all" | "active" | "deactivated"; marketing: "all" | "yes" | "no"; page: number };
export const NO_CUSTOMER_FILTERS: CustomerFilters = { q: "", account: "all", marketing: "all", page: 1 };

export type RewardRules = {
  rewards: { pointsPerPound: number; pointValuePence: number; minRedeemPoints: number; expiryMonths: number; doublePoints: { active: boolean; label: string } };
  referral: { referrerPoints: number; friendPoints: number; minQualifyingOrderPence: number };
};
export type LoyaltyOverview = { rules: RewardRules; stats: { issued: number; redeemed: number; redemptions: number; outstanding: number; outstandingValuePence: number; holders: number } };
export type LoyaltyTransaction = {
  id: number;
  ref: string;
  customer: { id: number; name: string; email: string };
  kind: "earn" | "redeem" | "referral" | "adjustment" | string;
  kindLabel: string;
  points: number;
  orderRef: string | null;
  description: string;
  by: string | null;
  status: string;
  createdAt: string | null;
  expiresAt: string | null;
};
export type LedgerList = { transactions: LoyaltyTransaction[]; total: number; page: number; pages: number; kinds: { value: string; label: string }[] };
export type ReferralList = {
  rules: RewardRules;
  codes: { customerId: number; customer: string; code: string; uses: number; rewarded: number }[];
  totals: { referrals: number; rewarded: number };
  activity: { id: number; referrer: string; code: string; referee: string; status: string; reward: string; createdAt: string | null; qualifiedAt: string | null }[];
  total: number;
  page: number;
  pages: number;
};

export const customersApi = {
  list: (f: CustomerFilters): Res<CustomerList> => callApi<CustomerList>(`/api/admin/customers${customerQuery(f)}`),
  profile: (id: number): Res<CustomerProfile> => callApi<CustomerProfile>(`/api/admin/customers/${id}`),
  setActive: (id: number, active: boolean): Res<{ customer: CustomerRow }> => callApi(`/api/admin/customers/${id}/active`, "PUT", { active }),
  addNote: (id: number, body: string): Res<{ note: CustomerNote }> => callApi(`/api/admin/customers/${id}/notes`, "POST", { body }),

  loyalty: (): Res<LoyaltyOverview> => callApi<LoyaltyOverview>("/api/admin/loyalty"),
  saveRules: (rules: RewardRules): Res<{ rules: RewardRules }> => callApi("/api/admin/loyalty/config", "PUT", rules),
  ledger: (q: string, kind: string, page: number): Res<LedgerList> => callApi<LedgerList>(`/api/admin/loyalty/transactions${query({ q: q.trim(), kind, page })}`),
  adjust: (customerId: number, points: number, reason: string): Res<{ ref: string; balance: number }> => callApi("/api/admin/loyalty/adjustments", "POST", { customerId, points, reason }),
  referrals: (q: string, page: number): Res<ReferralList> => callApi<ReferralList>(`/api/admin/referrals${query({ q: q.trim(), page })}`),
};

export function customerQuery(f: CustomerFilters): string {
  return query({ q: f.q.trim(), account: f.account, marketing: f.marketing, page: f.page });
}

export const REFERRAL_BADGE: Record<string, string> = { pending: "b-amber", registered: "b-blue", rewarded: "b-green", qualified: "b-green", rejected: "b-red" };
export const KIND_BADGE: Record<string, string> = { earn: "b-green", redeem: "b-blue", referral: "b-gold", adjustment: "b-gray" };
