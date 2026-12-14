"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { PasswordField } from "@/components/password-field";
import { callApi, type ClientResult } from "@/lib/client-api";

type SignIn = { staff?: { name: string; mustChangePassword: boolean }; portal?: string };

/** `storefrontUrl` is where customers sign in (shown if a customer account is used here). */
export function LoginForm({ storefrontUrl }: { storefrontUrl: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [customerPortal, setCustomerPortal] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!email || !password) {
      setError("Enter your email address and password.");
      return;
    }
    setPending(true);
    setError(null);
    setCustomerPortal(false);
    // One sign-in for every role: the server detects the account type. "dashboard" tells it which site is asking.
    const res: ClientResult<SignIn> = await callApi<SignIn>("/api/auth/login", "POST", { email, password, audience: "dashboard" });
    if (!res.ok || !res.data.staff) {
      setPending(false);
      if (res.data.code === "wrong_portal") setCustomerPortal(true);
      const fields = (res.data as { fields?: Record<string, string> }).fields;
      setError(fields ? Object.values(fields).join(" ") : (res.data.error ?? "Couldn't sign you in. Please try again."));
      return;
    }
    if (res.data.staff.mustChangePassword) {
      router.replace("/change-password");
      return;
    }
    // One-off flag the dashboard reads to show the "Welcome back" toast.
    document.cookie = `cc_admin_welcome=1; Max-Age=30; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    router.replace("/dashboard");
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {error && (
        <div className="form-error" role="alert">
          {error}
          {customerPortal && storefrontUrl && (
            <>
              {" "}
              <a href={`${storefrontUrl}/login`} style={{ color: "inherit", textDecoration: "underline" }}>
                Go to the customer sign in
              </a>
              .
            </>
          )}
        </div>
      )}
      <div className="field">
        <label className="label" htmlFor="loginEmail">
          Email address
        </label>
        <input
          className="input"
          type="email"
          id="loginEmail"
          name="email"
          placeholder="you@currycraft.com"
          autoComplete="username"
          required
          aria-invalid={error ? true : undefined}
          style={{ width: "100%" }}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="loginPass">
          Password
        </label>
        <PasswordField id="loginPass" name="password" autoComplete="current-password" invalid={Boolean(error)} />
        <div className="auth-row">
          <Link href="/forgot-password" className="auth-link">
            Forgot password?
          </Link>
        </div>
      </div>
      <button className="btn btn-gold" type="submit" disabled={pending} style={{ width: "100%", justifyContent: "center", padding: 11, marginTop: 6 }}>
        {pending ? "Signing in…" : "Sign in to Admin Dashboard"}
      </button>
    </form>
  );
}
