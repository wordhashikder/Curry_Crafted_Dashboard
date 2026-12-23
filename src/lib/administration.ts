/*
 * Administration section (Staff & Roles, Business Settings): types and the browser calls to the FastAPI admin API.
 */
import { callApi, type ClientResult } from "./client-api";
import type { RewardRules } from "./customers";

type Res<T> = Promise<ClientResult<T>>;

export type StaffMember = { id: number; name: string; email: string; role: string; active: boolean; lastLoginAt: string | null; mustChangePassword: boolean; createdAt: string | null; isYou: boolean };
export type PermissionMatrix = { roles: string[]; rows: { slug: string; label: string; access: Record<string, boolean> }[] };
export type StaffOverview = { staff: StaffMember[]; roles: string[]; matrix: PermissionMatrix };
export type StaffDraft = { name: string; email: string; role: string; mode: "invite" | "password"; temporaryPassword: string };

export type SlotDef = { id: string; label: string };
/** Optional social profile links shown in the website footer. A blank link is not shown. */
export type SocialLinks = { facebook: string; instagram: string; tiktok: string; x: string; youtube: string };

export const SOCIAL_FIELDS: { key: keyof SocialLinks; label: string; placeholder: string }[] = [
  { key: "facebook", label: "Facebook", placeholder: "https://www.facebook.com/yourpage" },
  { key: "instagram", label: "Instagram", placeholder: "https://www.instagram.com/yourprofile" },
  { key: "tiktok", label: "TikTok", placeholder: "https://www.tiktok.com/@yourprofile" },
  { key: "x", label: "X (Twitter)", placeholder: "https://x.com/yourprofile" },
  { key: "youtube", label: "YouTube", placeholder: "https://www.youtube.com/@yourchannel" },
];

export type BusinessSettings = {
  general: { email: string; phone: string; address: string; hours: string; social: SocialLinks; website: string; currency: string; timezone: string };
  delivery: {
    delivery: { chilled: { minOrderPence: number; chargePence: number; freeOverPence: number }; frozen: { minOrderPence: number; chargePence: number; freeOverPence: number } };
    chilledSchedule: { deliveryWeekdays: number[]; slots: SlotDef[]; capacityPerSlot: number; cutoffHour: number; cutoffDaysBefore: number; horizonDays: number };
    updatedAt: string | null;
    updatedBy: string | null;
  };
  collection: { enabled: boolean; minOrderPence: number; leadHours: number; capacityPerSlot: number; slots: SlotDef[]; weekdays: number[]; location: { name: string; instructions: string } };
  products: { frozen: { enabled: boolean; updatedAt: string | null; updatedBy: string | null } };
  commercial: { guestCheckout: boolean };
  loyalty: RewardRules;
  integrations: { key: string; name: string; connected: boolean; detail: string }[];
  webhookPath: string;
  updatedAt: string | null;
  updatedBy: string | null;
};

export const administrationApi = {
  staff: (): Res<StaffOverview> => callApi<StaffOverview>("/api/admin/staff"),
  createStaff: (d: StaffDraft): Res<{ staff: StaffMember; invited: boolean; emailConfigured: boolean }> =>
    callApi("/api/admin/staff", "POST", { name: d.name, email: d.email, role: d.role, ...(d.mode === "password" ? { temporaryPassword: d.temporaryPassword } : {}) }),
  setRole: (id: number, role: string): Res<{ staff: StaffMember }> => callApi(`/api/admin/staff/${id}/role`, "PUT", { role }),
  setActive: (id: number, active: boolean): Res<{ staff: StaffMember }> => callApi(`/api/admin/staff/${id}/active`, "PUT", { active }),
  invite: (id: number): Res<{ staff: StaffMember; invited: boolean; emailConfigured: boolean }> => callApi(`/api/admin/staff/${id}/invite`, "POST", {}),

  settings: (): Res<BusinessSettings> => callApi<BusinessSettings>("/api/admin/business-settings"),
  saveGeneral: (body: Record<string, unknown>): Res<{ general: BusinessSettings["general"] }> => callApi("/api/admin/business-settings/general", "PUT", body),
  saveCollection: (body: Record<string, unknown>): Res<{ collection: BusinessSettings["collection"] }> => callApi("/api/admin/business-settings/collection", "PUT", body),
  saveCommercial: (body: Record<string, unknown>): Res<{ commercial: BusinessSettings["commercial"] }> => callApi("/api/admin/business-settings/commercial", "PUT", body),
};

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export function roleBadge(role: string): string {
  return role === "Super Admin" ? "b-gold" : "b-blue";
}
