"use client";

import { useState } from "react";
import { useShell } from "@/components/admin-shell";
import { Modal, PageHead } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { ConfirmDialog, type ConfirmRequest } from "@/components/products/confirm-dialog";
import { administrationApi, roleBadge, type StaffDraft, type StaffMember, type StaffOverview } from "@/lib/administration";
import { initials } from "@/lib/client-api";
import { stamp } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { failure } from "@/lib/ui";

const PAGE = NAV_ITEMS.find((i) => i.slug === "staff");

/** Staff & Roles: who can sign in, what role they have, and which parts of the dashboard each role can use. */
export function StaffModule({ initial }: { initial: StaffOverview }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState<number | null>(null);

  const replace = (m: StaffMember) => setData((d) => ({ ...d, staff: d.staff.map((s) => (s.id === m.id ? m : s)) }));

  const changeRole = async (m: StaffMember, role: string) => {
    setWorking(m.id);
    const res = await administrationApi.setRole(m.id, role);
    setWorking(null);
    if (res.ok) {
      replace(res.data.staff);
      toast(`${m.name} is now ${role}. They were signed out and will see the new access when they sign in again.`);
    } else toast(res.data.error ?? "That change couldn't be saved.");
  };

  const askActive = (m: StaffMember, active: boolean) =>
    setConfirm({
      title: active ? `Activate ${m.name}?` : `Deactivate ${m.name}?`,
      body: active ? <>{m.name} will be able to sign in again with their existing password.</> : <>{m.name} will be signed out everywhere and won't be able to sign in. Their history stays in the audit log.</>,
      okLabel: active ? "Activate account" : "Deactivate account",
      danger: !active,
      run: async () => {
        setBusy(true);
        const res = await administrationApi.setActive(m.id, active);
        setBusy(false);
        setConfirm(null);
        if (res.ok) {
          replace(res.data.staff);
          toast(active ? `${m.name} activated` : `${m.name} deactivated`);
        } else toast(res.data.error ?? "That change couldn't be saved.");
      },
    });

  const resend = async (m: StaffMember) => {
    setWorking(m.id);
    const res = await administrationApi.invite(m.id);
    setWorking(null);
    if (!res.ok) toast(res.data.error ?? "The invitation couldn't be sent.");
    else toast(res.data.emailConfigured ? `A new invitation was emailed to ${m.email}` : "Invitation created, but email isn't set up on the server, so nothing was sent.");
  };

  const matrix = data.matrix;

  return (
    <>
      <PageHead title={PAGE?.title ?? "Staff & Roles"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
          <Icon name="plus" size="sm" />
          New staff account
        </button>
      </PageHead>

      <div className="card mb16">
        <div className="table-wrap">
          <table className="table" style={{ minWidth: 860 }}>
            <thead>
              <tr>
                <th>Staff member</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last sign-in</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.staff.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div className="row" style={{ gap: 10 }}>
                      <span className="avatar" aria-hidden="true">
                        {initials(m.name)}
                      </span>
                      <div>
                        <div className="td-strong">
                          {m.name} {m.isYou && <span className="badge b-gray">You</span>}
                        </div>
                        <div className="muted xs">{m.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${roleBadge(m.role)}`}>{m.role}</span>
                  </td>
                  <td>
                    <span className={`badge ${m.active ? "b-green" : "b-red"}`}>{m.active ? "Active" : "Deactivated"}</span>
                    {m.mustChangePassword && <div className="muted xs">Hasn't set a password yet</div>}
                  </td>
                  <td className="muted sm">{m.lastLoginAt ? stamp(m.lastLoginAt) : "Never"}</td>
                  <td>
                    {m.isYou ? (
                      <span className="muted xs">Your own account</span>
                    ) : (
                      <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        <select className="select" aria-label={`Role for ${m.name}`} style={{ minWidth: 150 }} value={m.role} disabled={working === m.id} onChange={(e) => changeRole(m, e.target.value)}>
                          {data.roles.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        {m.active && m.mustChangePassword && (
                          <button type="button" className="btn btn-ghost btn-xs" onClick={() => resend(m)} disabled={working === m.id}>
                            Resend invite
                          </button>
                        )}
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => askActive(m, !m.active)}>
                          {m.active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">Permission matrix</div>
          <span className="muted sm">Super Admin can use everything</span>
        </div>
        <div className="table-wrap">
          <table className="table table-tight matrix" style={{ minWidth: 820 }}>
            <thead>
              <tr>
                <th>Module</th>
                {matrix.roles.map((r) => (
                  <th key={r} style={{ textAlign: "center" }}>
                    {r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((row) => (
                <tr key={row.slug}>
                  <td className="td-strong">{row.label}</td>
                  {matrix.roles.map((r) => (
                    <td key={r} style={{ textAlign: "center" }}>
                      {row.access[r] ? (
                        <span className="matrix-yes" role="img" aria-label="Has access">
                          <Icon name="check" size="sm" />
                        </span>
                      ) : (
                        <span className="matrix-no" role="img" aria-label="No access">
                          –
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ padding: "0 16px 16px" }}>
          <div className="info-strip">
            <Icon name="shield" size="sm" />
            <span>This is what each role can open. The server checks every request against these rules, so a role can't reach a module by typing its address.</span>
          </div>
        </div>
      </div>

      {creating && (
        <CreateDialog
          roles={data.roles}
          onClose={() => setCreating(false)}
          onCreated={(m, message) => {
            setData((d) => ({ ...d, staff: [...d.staff, m] }));
            setCreating(false);
            toast(message);
          }}
        />
      )}
      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}

function CreateDialog({ roles, onClose, onCreated }: { roles: string[]; onClose: () => void; onCreated: (m: StaffMember, message: string) => void }) {
  const [form, setForm] = useState<StaffDraft>({ name: "", email: "", role: roles.find((r) => r !== "Super Admin") ?? roles[0] ?? "", mode: "invite", temporaryPassword: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (form.name.trim().length < 2) local.name = "Enter their full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) local.email = "Enter a valid email address.";
    if (form.mode === "password" && form.temporaryPassword.length < 12) local.temporaryPassword = "Use at least 12 characters.";
    setErrors(local);
    if (Object.keys(local).length) return;
    setSaving(true);
    setFormError(null);
    const res = await administrationApi.createStaff({ ...form, name: form.name.trim(), email: form.email.trim() });
    setSaving(false);
    if (res.ok) {
      const message =
        form.mode === "password"
          ? `${res.data.staff.name} added. They must choose a new password at first sign-in.`
          : res.data.emailConfigured
            ? `${res.data.staff.name} added and an invitation was emailed.`
            : `${res.data.staff.name} added, but email isn't set up on the server, so no invitation was sent. Use a temporary password instead.`;
      onCreated(res.data.staff, message);
      return;
    }
    const f = failure(res.data);
    setErrors(f.fields);
    setFormError(f.message);
  };

  return (
    <Modal
      title="New staff account"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="staff-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Creating…" : "Create account"}
          </button>
        </>
      }
    >
      <form id="staff-form" onSubmit={submit} noValidate>
        {formError && (
          <div className="warn-strip mb16" role="alert">
            <Icon name="alert" size="sm" />
            <span>{formError}</span>
          </div>
        )}
        <div className="form-grid">
          <div className="field">
            <label className="label" htmlFor="staff-name">
              Full name
            </label>
            <input id="staff-name" className={`input ${errors.name ? "invalid" : ""}`} value={form.name} maxLength={120} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>
          <div className="field">
            <label className="label" htmlFor="staff-email">
              Email
            </label>
            <input id="staff-email" type="email" className={`input ${errors.email ? "invalid" : ""}`} value={form.email} maxLength={200} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>
          <div className="field span2">
            <label className="label" htmlFor="staff-role">
              Role
            </label>
            <select id="staff-role" className={`select ${errors.role ? "invalid" : ""}`} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {errors.role && <span className="field-error">{errors.role}</span>}
          </div>
        </div>
        <div className="field">
          <span className="label">How they get in</span>
          <label className="row" style={{ gap: 8 }}>
            <input type="radio" name="staff-mode" checked={form.mode === "invite"} onChange={() => setForm({ ...form, mode: "invite" })} />
            <span>Email an invitation link (they choose their own password)</span>
          </label>
          <label className="row" style={{ gap: 8 }}>
            <input type="radio" name="staff-mode" checked={form.mode === "password"} onChange={() => setForm({ ...form, mode: "password" })} />
            <span>Set a temporary password (they must change it at first sign-in)</span>
          </label>
        </div>
        {form.mode === "password" && (
          <div className="field">
            <label className="label" htmlFor="staff-pass">
              Temporary password
            </label>
            <input id="staff-pass" type="text" autoComplete="off" className={`input ${errors.temporaryPassword ? "invalid" : ""}`} value={form.temporaryPassword} onChange={(e) => setForm({ ...form, temporaryPassword: e.target.value })} />
            {errors.temporaryPassword ? <span className="field-error">{errors.temporaryPassword}</span> : <span className="hint">At least 12 characters. Share it privately; it is never shown again.</span>}
          </div>
        )}
      </form>
    </Modal>
  );
}
