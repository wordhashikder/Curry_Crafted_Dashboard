import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "../login/auth-card";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot your password?"
      sub="Enter your staff email and we'll send you a link to choose a new one."
      footer={
        <Link href="/login" className="auth-link">
          Back to sign in
        </Link>
      }
    >
      <ForgotForm />
    </AuthCard>
  );
}
