import { type ClientResult, callApi } from "./client-api";

type Res<T> = Promise<ClientResult<T>>;

/** The signed-in member of staff's own account, as read from /api/admin/account. */
export type Account = {
  id: number;
  name: string;
  email: string;
  role: string;
  lastLoginAt: string | null;
  passwordChangedAt: string | null;
  createdAt: string | null;
};
export type SessionRow = { id: string; createdAt: string | null; expiresAt: string | null; current: boolean };
export type PasswordDraft = { currentPassword: string; newPassword: string; confirmPassword: string };

/** Staff passwords are at least this long; the backend enforces it, this only saves a round trip. */
export const MIN_PASSWORD = 12;

export const accountApi = {
  save: (name: string): Res<{ account: Account }> => callApi("/api/admin/account", "PUT", { name }),
  changePassword: (d: PasswordDraft): Res<{ updated: boolean }> => callApi("/api/auth/change-password", "POST", d),
  sessions: (): Res<{ sessions: SessionRow[] }> => callApi("/api/auth/sessions"),
  endSession: (id: string): Res<{ revoked: boolean }> => callApi(`/api/auth/sessions/${encodeURIComponent(id)}`, "DELETE"),
  endAll: (): Res<Record<string, never>> => callApi("/api/auth/logout-all", "POST", {}),
};

/** Local checks that mirror the server's rules, so obvious mistakes are shown straight away. */
export function checkPassword(d: PasswordDraft): Partial<Record<keyof PasswordDraft, string>> {
  const out: Partial<Record<keyof PasswordDraft, string>> = {};
  if (!d.currentPassword) out.currentPassword = "Enter your current password.";
  if (d.newPassword.length < MIN_PASSWORD) out.newPassword = `Use at least ${MIN_PASSWORD} characters.`;
  else if (d.newPassword === d.currentPassword) out.newPassword = "Choose a password you haven't used for this account.";
  if (d.confirmPassword !== d.newPassword) out.confirmPassword = "Passwords don't match.";
  return out;
}

/** The name as the server will store it: trimmed, inner spaces collapsed. Returns an error message when it can't be used. */
export function checkName(input: string): { name: string; error: string | null } {
  const name = input.split(/\s+/).filter(Boolean).join(" ").slice(0, 120);
  return { name, error: name.length < 2 ? "Enter your full name." : null };
}
