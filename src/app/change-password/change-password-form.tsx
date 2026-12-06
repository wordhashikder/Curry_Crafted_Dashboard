"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { callApi } from "@/lib/client-api";

const MIN_LENGTH = 12;
type Fields = Partial<Record<"currentPassword" | "newPassword" | "confirmPassword", string>>;

const fieldError = (msg?: string, id?: string) =>
  msg ? (
    <div id={id} className="xs" style={{ color: "var(--red)", fontWeight: 600, marginTop: 4 }}>
      {msg}
    </div>
  ) : null;

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Fields>({});
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = {
      currentPassword: String(form.get("currentPassword") ?? ""),
      newPassword: String(form.get("newPassword") ?? ""),
      confirmPassword: String(form.get("confirmPassword") ?? ""),
    };
    const local: Fields = {};
    if (!body.currentPassword) local.currentPassword = "Enter your current password.";
    if (body.newPassword.length < MIN_LENGTH) local.newPassword = `Use at least ${MIN_LENGTH} characters.`;
    if (body.confirmPassword !== body.newPassword) local.confirmPassword = "Passwords don't match.";
    setFields(local);
    setError(null);
    if (Object.keys(local).length) return;

    setPending(true);
    const res = await callApi<{ fields?: Fields }>("/api/admin/auth/password", "POST", body);
    if (!res.ok) {
      setPending(false);
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      setFields(res.data.fields ?? {});
      setError(res.data.fields ? "Please check the highlighted fields." : (res.data.error ?? "Couldn't change your password. Please try again."));
      return;
    }
    document.cookie = `cc_admin_welcome=1; Max-Age=30; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    router.replace("/dashboard");
    router.refresh();
  }

  const input = (name: keyof Fields, label: string, autoComplete: string) => (
    <div className="field">
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input
        className="input"
        type="password"
        id={name}
        name={name}
        autoComplete={autoComplete}
        required
        aria-invalid={fields[name] ? true : undefined}
        aria-describedby={fields[name] ? `${name}-error` : undefined}
        style={{ width: "100%" }}
      />
      {fieldError(fields[name], `${name}-error`)}
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {input("currentPassword", forced ? "Current (temporary) password" : "Current password", "current-password")}
      {input("newPassword", `New password (at least ${MIN_LENGTH} characters)`, "new-password")}
      {input("confirmPassword", "Confirm new password", "new-password")}
      <button className="btn btn-gold" type="submit" disabled={pending} style={{ width: "100%", justifyContent: "center", padding: 11, marginTop: 6 }}>
        {pending ? "Saving…" : "Save new password"}
      </button>
      <p className="muted xs" style={{ marginTop: 12 }}>
        Saving signs out your other sessions. Your password is stored as a one-way Argon2 hash and is never shown to anyone.
      </p>
    </form>
  );
}
