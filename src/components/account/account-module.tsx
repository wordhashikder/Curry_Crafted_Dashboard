"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { PageHead } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { PasswordField } from "@/components/password-field";
import { ConfirmDialog, type ConfirmRequest } from "@/components/products/confirm-dialog";
import { type Account, accountApi, checkName, checkPassword, MIN_PASSWORD, type PasswordDraft, type SessionRow } from "@/lib/account";
import { roleBadge } from "@/lib/administration";
import { stamp } from "@/lib/download";
import { SETTINGS_ITEM } from "@/lib/nav";
import { failure } from "@/lib/ui";

const MAX_SHOWN = 8;

/** Settings: a member of staff's own account. Name, password and sign-ins. Email and role stay with a Super Admin. */
export function AccountModule({ initial, initialSessions }: { initial: Account; initialSessions: SessionRow[] | null }) {
  const [account, setAccount] = useState(initial);
  const [sessions, setSessions] = useState<SessionRow[] | null>(initialSessions);
  const [passwordChangedAt, setPasswordChangedAt] = useState(initial.passwordChangedAt);

  return (
    <>
      <PageHead title={SETTINGS_ITEM.title} sub={SETTINGS_ITEM.sub} />
      <div className="two-col two-col-fit" style={{ gap: 16, alignItems: "start" }}>
        <Profile account={account} passwordChangedAt={passwordChangedAt} onSaved={setAccount} />
        <Password
          onChanged={async () => {
            setPasswordChangedAt(new Date().toISOString());
            const res = await accountApi.sessions();
            if (res.ok) setSessions(res.data.sessions);
          }}
        />
      </div>
      <SignIns sessions={sessions} onChange={setSessions} />
    </>
  );
}

function Profile({ account, passwordChangedAt, onSaved }: { account: Account; passwordChangedAt: string | null; onSaved: (a: Account) => void }) {
  const { toast } = useShell();
  const router = useRouter();
  const [name, setName] = useState(account.name);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const unchanged = checkName(name).name === account.name;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const checked = checkName(name);
    setError(checked.error);
    if (checked.error) return;
    setSaving(true);
    const res = await accountApi.save(checked.name);
    setSaving(false);
    if (res.ok) {
      onSaved(res.data.account);
      setName(res.data.account.name);
      toast("Your name has been updated");
      router.refresh(); // the name shown at the top of every page comes from the server
      return;
    }
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    setError(failure(res.data).fields.name ?? failure(res.data).message);
  };

  return (
    <form className="card pad" onSubmit={submit} noValidate>
      <div className="card-title" style={{ marginBottom: 12 }}>
        Your profile
      </div>
      <div className="field">
        <label className="label" htmlFor="acc-name">
          Full name
        </label>
        <input id="acc-name" className={`input ${error ? "invalid" : ""}`} value={name} maxLength={120} autoComplete="name" aria-describedby="acc-name-note" onChange={(e) => setName(e.target.value)} />
        {error ? <span className="field-error">{error}</span> : <span className="hint" id="acc-name-note">Shown at the top of every page and in the audit log.</span>}
      </div>
      <dl className="detail-list" style={{ margin: "6px 0 14px" }}>
        <dt>Email</dt>
        <dd>{account.email}</dd>
        <dt>Role</dt>
        <dd>
          <span className={`badge ${roleBadge(account.role)}`}>{account.role}</span>
        </dd>
        <dt>Last sign-in</dt>
        <dd>{stamp(account.lastLoginAt)}</dd>
        <dt>Password changed</dt>
        <dd>{stamp(passwordChangedAt)}</dd>
        <dt>Account created</dt>
        <dd>{stamp(account.createdAt)}</dd>
      </dl>
      <p className="muted xs" style={{ margin: "0 0 14px" }}>
        Your email and role are managed by a Super Admin in Staff &amp; Roles.
      </p>
      <button type="submit" className="btn btn-primary" disabled={saving || unchanged}>
        {saving ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

type PasswordErrors = Partial<Record<keyof PasswordDraft, string>>;

function Password({ onChanged }: { onChanged: () => void }) {
  const { toast } = useShell();
  const router = useRouter();
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0); // a new key clears the three boxes (and their show/hide state)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const draft: PasswordDraft = {
      currentPassword: String(data.get("currentPassword") ?? ""),
      newPassword: String(data.get("newPassword") ?? ""),
      confirmPassword: String(data.get("confirmPassword") ?? ""),
    };
    const local = checkPassword(draft);
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length) return;

    setSaving(true);
    const res = await accountApi.changePassword(draft);
    setSaving(false);
    if (res.ok) {
      setFormKey((k) => k + 1);
      toast("Password changed. Your other sign-ins were ended.");
      onChanged();
      return;
    }
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    const x = failure(res.data);
    setErrors(x.fields as PasswordErrors);
    setFormError(Object.keys(x.fields).length ? "Please check the highlighted fields." : x.message);
  };

  const field = (name: keyof PasswordDraft, label: string, autoComplete: string) => (
    <div className="field">
      <label className="label" htmlFor={`acc-${name}`}>
        {label}
      </label>
      <PasswordField id={`acc-${name}`} name={name} autoComplete={autoComplete} placeholder="" required={false} invalid={Boolean(errors[name])} describedBy={errors[name] ? `acc-${name}-err` : undefined} />
      {errors[name] && (
        <span className="field-error" id={`acc-${name}-err`}>
          {errors[name]}
        </span>
      )}
    </div>
  );

  return (
    <form className="card pad" onSubmit={submit} noValidate key={formKey}>
      <div className="card-title" style={{ marginBottom: 12 }}>
        Change password
      </div>
      {formError && (
        <div className="warn-strip mb16" role="alert">
          <Icon name="alert" size="sm" />
          <span>{formError}</span>
        </div>
      )}
      {field("currentPassword", "Current password", "current-password")}
      {field("newPassword", `New password (at least ${MIN_PASSWORD} characters)`, "new-password")}
      {field("confirmPassword", "Confirm new password", "new-password")}
      <p className="muted xs" style={{ margin: "0 0 14px" }}>
        Saving ends your sign-ins on other devices. Your password is stored as a one-way hash and is never shown to anyone.
      </p>
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}

function SignIns({ sessions, onChange }: { sessions: SessionRow[] | null; onChange: (s: SessionRow[] | null) => void }) {
  const { toast } = useShell();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [working, setWorking] = useState(false);

  const endOne = async (s: SessionRow) => {
    setBusy(s.id);
    const res = await accountApi.endSession(s.id);
    setBusy(null);
    if (res.ok) {
      onChange((sessions ?? []).filter((x) => x.id !== s.id));
      toast("That sign-in has been ended");
      return;
    }
    if (res.status === 401) router.replace("/login");
    else toast(res.data.error ?? "Couldn't end that sign-in. Please try again.");
  };

  const askEndAll = () =>
    setConfirm({
      title: "Sign out everywhere?",
      body: "Every device signed in to your account, including this one, will be signed out and you will need to sign in again.",
      okLabel: "Sign out everywhere",
      danger: true,
      run: async () => {
        setWorking(true);
        const res = await accountApi.endAll();
        setWorking(false);
        if (res.ok || res.status === 401) {
          router.replace("/login");
          router.refresh();
          return;
        }
        setConfirm(null);
        toast(res.data.error ?? "Couldn't sign you out everywhere. Please try again.");
      },
    });

  // This device first, then the newest others. A long history is trimmed on screen; "Sign out everywhere" clears it all.
  const ordered = [...(sessions ?? [])].sort((a, b) => Number(b.current) - Number(a.current));
  const shown = ordered.slice(0, MAX_SHOWN);
  const hidden = ordered.length - shown.length;
  const others = ordered.filter((s) => !s.current).length;

  return (
    <div className="card mt16">
      <div className="card-head">
        <div>
          <div className="card-title">Where you&apos;re signed in</div>
          <div className="muted sm">Each sign-in lasts 8 hours. If you don&apos;t recognise one, end it and change your password.</div>
        </div>
        <button type="button" className="btn btn-ghost" onClick={askEndAll} disabled={sessions === null}>
          <Icon name="logout" size="sm" />
          Sign out everywhere
        </button>
      </div>
      {sessions === null ? (
        <div className="empty" style={{ padding: 24 }}>
          <p>Couldn&apos;t load your sign-ins just now. Refresh the page to try again.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Sign-in</th>
                <th>Started</th>
                <th>Ends</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td>{s.current ? <span className="badge b-green">This device</span> : <span className="badge b-gray">Other sign-in</span>}</td>
                  <td>{stamp(s.createdAt)}</td>
                  <td>{stamp(s.expiresAt)}</td>
                  <td>
                    {s.current ? (
                      <span className="muted sm">You are using this one</span>
                    ) : (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => endOne(s)} disabled={busy === s.id}>
                        {busy === s.id ? "Ending…" : "End sign-in"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="tfoot muted sm">{others === 0 ? "Only this device is signed in." : `${others} other ${others === 1 ? "sign-in is" : "sign-ins are"} active.`}
        {hidden > 0 && ` Showing the newest ${shown.length}; “Sign out everywhere” ends them all.`}</div>
      {confirm && <ConfirmDialog request={confirm} busy={working} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </div>
  );
}
