import type { Metadata } from "next";
import { AccountModule } from "@/components/account/account-module";
import { apiRequest, OFFLINE_MESSAGE } from "@/lib/api";
import type { Account, SessionRow } from "@/lib/account";

export const metadata: Metadata = { title: "Settings" };

/** Settings: the signed-in person's own account. Every role can open it; it only ever shows and changes their own details. */
export default async function AccountPage() {
  const [account, sessions] = await Promise.all([
    apiRequest<{ account?: Account; error?: string }>("/api/admin/account"),
    apiRequest<{ sessions?: SessionRow[]; error?: string }>("/api/auth/sessions"),
  ]);
  if (!account.ok || !account.data.account) throw new Error(account.data.error ?? OFFLINE_MESSAGE);
  return <AccountModule initial={account.data.account} initialSessions={sessions.ok ? (sessions.data.sessions ?? []) : null} />;
}
