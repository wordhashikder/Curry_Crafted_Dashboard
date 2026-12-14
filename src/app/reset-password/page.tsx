import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "../login/auth-card";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const raw = (await searchParams).token;
  const token = typeof raw === "string" ? raw : "";
  return (
    <AuthCard
      title="Choose a new password"
      sub="Pick a strong password you haven't used before. You'll be signed out everywhere else."
      footer={
        <Link href="/login" className="auth-link">
          Back to sign in
        </Link>
      }
    >
      <ResetForm token={token} />
    </AuthCard>
  );
}
