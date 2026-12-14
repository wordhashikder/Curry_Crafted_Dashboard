import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/api";
import { getStorefrontUrl } from "@/lib/storefront";
import { AuthCard } from "./auth-card";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff sign in" };

export default async function LoginPage() {
  // Already signed in (checked with the backend, not just the cookie): skip the form.
  if ((await cookies()).has("cc_admin_session")) {
    const me = await getCurrentStaff();
    if (me.staff) redirect(me.staff.mustChangePassword ? "/change-password" : "/dashboard");
  }

  return (
    <AuthCard title="Staff sign in" sub="Welcome back. Sign in with your staff account to continue.">
      <LoginForm storefrontUrl={getStorefrontUrl()} />
    </AuthCard>
  );
}
