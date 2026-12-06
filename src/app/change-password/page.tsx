import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/api";
import { AuthCard } from "../login/auth-card";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ChangePasswordPage() {
  const me = await getCurrentStaff();
  if (!me.staff) {
    if (me.status === 401 || me.status === 403) redirect("/login");
    throw new Error(me.error);
  }
  const forced = me.staff.mustChangePassword;

  return (
    <AuthCard
      title={forced ? "Set a new password" : "Change your password"}
      sub={forced ? `Signed in as ${me.staff.email}. Choose your own password before you continue.` : `Signed in as ${me.staff.email}.`}
    >
      <ChangePasswordForm forced={forced} />
    </AuthCard>
  );
}
