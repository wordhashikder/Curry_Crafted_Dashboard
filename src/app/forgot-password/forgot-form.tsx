"use client";

import { type FormEvent, useState } from "react";
import { callApi } from "@/lib/client-api";

export function ForgotForm() {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setError("Enter the email address you sign in with.");
      return;
    }
    setPending(true);
    setError(null);
    const res = await callApi<{ message?: string; fields?: Record<string, string> }>("/api/auth/forgot-password", "POST", { email, audience: "dashboard" });
    setPending(false);
    if (!res.ok) {
      setError(res.data.fields ? Object.values(res.data.fields).join(" ") : (res.data.error ?? "Couldn't send the link. Please try again."));
      return;
    }
    setDone(res.data.message ?? "If an account exists for that email, we've sent a link to choose a new password.");
  }

  if (done) {
    return (
      <div className="auth-ok" role="status">
        <strong style={{ display: "block", marginBottom: 4 }}>Check your inbox</strong>
        {done} If nothing arrives in a few minutes, check your spam folder or ask a Super Admin to help.
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="field">
        <label className="label" htmlFor="forgotEmail">
          Email address
        </label>
        <input className="input" type="email" id="forgotEmail" name="email" placeholder="you@currycraft.com" autoComplete="username" required aria-invalid={error ? true : undefined} style={{ width: "100%" }} />
      </div>
      <button className="btn btn-gold" type="submit" disabled={pending} style={{ width: "100%", justifyContent: "center", padding: 11, marginTop: 6 }}>
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
