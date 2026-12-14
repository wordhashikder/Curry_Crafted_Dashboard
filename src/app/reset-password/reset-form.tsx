"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { PasswordField } from "@/components/password-field";
import { callApi } from "@/lib/client-api";

const MIN_LENGTH = 12;
type Fields = Partial<Record<"password" | "confirmPassword", string>>;

const fieldError = (msg?: string, id?: string) =>
  msg ? (
    <div id={id} className="field-error">
      {msg}
    </div>
  ) : null;

export function ResetForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(!token);
  const [fields, setFields] = useState<Fields>({});
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  if (done) {
    return (
      <div className="auth-ok" role="status">
        <strong style={{ display: "block", marginBottom: 4 }}>Password updated</strong>
        You can now sign in with your new password.
        <div style={{ marginTop: 12 }}>
          <Link href="/login" className="btn btn-gold" style={{ justifyContent: "center", width: "100%", padding: 11 }}>
            Go to sign in
          </Link>
        </div>
      </div>
    );
  }

  if (expired) {
    return (
      <div className="form-error" role="alert">
        This reset link is invalid or has expired.{" "}
        <Link href="/forgot-password" style={{ color: "inherit", textDecoration: "underline" }}>
          Request a new link
        </Link>
        .
      </div>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    const local: Fields = {};
    if (password.length < MIN_LENGTH) local.password = `Use at least ${MIN_LENGTH} characters.`;
    if (confirmPassword !== password) local.confirmPassword = "Passwords don't match.";
    setFields(local);
    setError(null);
    if (Object.keys(local).length) return;

    setPending(true);
    const res = await callApi<{ fields?: Fields }>("/api/auth/reset-password", "POST", { token, password, confirmPassword });
    setPending(false);
    if (!res.ok) {
      if (res.data.code === "invalid_token") {
        setExpired(true);
        return;
      }
      setFields(res.data.fields ?? {});
      setError(res.data.fields ? "Please check the highlighted fields." : (res.data.error ?? "Couldn't change your password. Please try again."));
      return;
    }
    setDone(true);
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="field">
        <label className="label" htmlFor="newPassword">
          New password (at least {MIN_LENGTH} characters)
        </label>
        <PasswordField id="newPassword" name="password" autoComplete="new-password" invalid={Boolean(fields.password)} describedBy={fields.password ? "newPassword-error" : undefined} placeholder="" />
        {fieldError(fields.password, "newPassword-error")}
      </div>
      <div className="field">
        <label className="label" htmlFor="confirmPassword">
          Confirm new password
        </label>
        <PasswordField id="confirmPassword" name="confirmPassword" autoComplete="new-password" invalid={Boolean(fields.confirmPassword)} describedBy={fields.confirmPassword ? "confirmPassword-error" : undefined} placeholder="" />
        {fieldError(fields.confirmPassword, "confirmPassword-error")}
      </div>
      <button className="btn btn-gold" type="submit" disabled={pending} style={{ width: "100%", justifyContent: "center", padding: 11, marginTop: 6 }}>
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
