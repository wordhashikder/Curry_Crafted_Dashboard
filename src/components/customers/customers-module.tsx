"use client";

import { useCallback, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, Modal, PageHead, Pager } from "@/components/common/modal";
import { useRemoteList } from "@/components/common/use-list";
import { Icon } from "@/components/icons";
import { ConfirmDialog, type ConfirmRequest } from "@/components/products/confirm-dialog";
import { initials } from "@/lib/client-api";
import { type CustomerFilters, type CustomerList, type CustomerProfile, type CustomerRow, customerQuery, customersApi, KIND_BADGE, NO_CUSTOMER_FILTERS, REFERRAL_BADGE } from "@/lib/customers";
import { downloadCsv, stamp } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { ORDER_BADGE, PAYMENT_BADGE } from "@/lib/orders";
import { money } from "@/lib/products";
import { points } from "@/lib/ui";

const PAGE = NAV_ITEMS.find((i) => i.slug === "customers");
const ACCOUNT_TABS: { value: CustomerFilters["account"]; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "deactivated", label: "Deactivated" },
];

/** Customer List: find a customer, open their full record, keep internal notes, and deactivate or reactivate the account. */
export function CustomersModule({ initial, canManage }: { initial: CustomerList; canManage: boolean }) {
  const { toast } = useShell();
  const [filters, setFilters] = useState<CustomerFilters>(NO_CUSTOMER_FILTERS);
  const load = useCallback((f: CustomerFilters) => customersApi.list(f), []);
  const { data, loading, error, reload } = useRemoteList(initial, load, filters, setFilters, "The customers couldn't be loaded.");
  const [open, setOpen] = useState<CustomerProfile | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const set = (patch: Partial<CustomerFilters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const view = async (c: CustomerRow) => {
    setOpening(c.id);
    const res = await customersApi.profile(c.id);
    setOpening(null);
    if (res.ok) setOpen(res.data);
    else toast(res.data.error ?? "The customer couldn't be opened.");
  };

  const askActive = (c: CustomerRow, active: boolean) =>
    setConfirm({
      title: active ? `Reactivate ${c.name}?` : `Deactivate ${c.name}?`,
      body: active ? (
        <>{c.name} will be able to sign in again. Their orders, points and saved details are exactly as they left them.</>
      ) : (
        <>
          {c.name} will be signed out everywhere and won't be able to sign in. Their orders, points and history are kept, and you can reactivate the account at any time.
        </>
      ),
      okLabel: active ? "Reactivate account" : "Deactivate account",
      danger: !active,
      run: async () => {
        setBusy(true);
        const res = await customersApi.setActive(c.id, active);
        setBusy(false);
        setConfirm(null);
        if (res.ok) {
          toast(active ? `${c.name} reactivated` : `${c.name} deactivated`);
          if (open?.customer.id === c.id) setOpen({ ...open, customer: { ...open.customer, active } });
        } else toast(res.data.error ?? "That change couldn't be saved.");
        await reload();
      },
    });

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/customers/export${customerQuery({ ...filters, page: 1 })}`, "curry-crafted-customers.csv");
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  return (
    <>
      <PageHead title={PAGE?.title ?? "Customer List"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </PageHead>

      <div className="card">
        <div className="filters">
          <div className="row wrap" style={{ gap: 6 }} role="tablist" aria-label="Account status">
            {ACCOUNT_TABS.map((t) => (
              <button key={t.value} type="button" role="tab" aria-selected={filters.account === t.value} className={`chip ${filters.account === t.value ? "on" : ""}`} onClick={() => set({ account: t.value })}>
                {t.label} ({t.value === "all" ? data.counts.all : data.counts[t.value]})
              </button>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <select className="select" aria-label="Marketing consent" value={filters.marketing} onChange={(e) => set({ marketing: e.target.value as CustomerFilters["marketing"] })}>
            <option value="all">Any marketing consent</option>
            <option value="yes">Marketing: yes</option>
            <option value="no">Marketing: no</option>
          </select>
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search name, email, phone or referral code…" aria-label="Search customers" />
          </div>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table" style={{ minWidth: 900, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Orders</th>
                <th>Loyalty balance</th>
                <th>Marketing</th>
                <th>Status</th>
                <th>Registered</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.customers.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="users" size="lg" />
                      </span>
                      <h4>No customers to show</h4>
                      <p>{filters.q || filters.account !== "all" || filters.marketing !== "all" ? "Try a different search or filter." : "Customers appear here as soon as they create an account."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.customers.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className="row" style={{ gap: 10 }}>
                      <span className="avatar" aria-hidden="true">
                        {initials(c.name)}
                      </span>
                      <div>
                        <div className="td-strong">{c.name}</div>
                        <div className="muted xs">{c.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>{c.phone || "—"}</td>
                  <td>{c.orders}</td>
                  <td>
                    <div className="td-strong">{c.points.toLocaleString("en-GB")} pts</div>
                    <div className="muted xs">{money(c.creditPence)} credit</div>
                  </td>
                  <td>
                    <span className={`badge ${c.marketing ? "b-green" : "b-gray"}`}>{c.marketing ? "Subscribed" : "No consent"}</span>
                  </td>
                  <td>
                    <span className={`badge ${c.active ? "b-green" : "b-red"}`}>{c.active ? "Active" : "Deactivated"}</span>
                  </td>
                  <td className="muted sm">{stamp(c.registeredAt)}</td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => view(c)} disabled={opening === c.id}>
                      {opening === c.id ? "Opening…" : "View"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "customer" : "customers"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </div>
      </div>

      {open && (
        <ProfileDialog
          profile={open}
          canManage={canManage}
          onClose={() => setOpen(null)}
          onToggle={() => askActive(open.customer, !open.customer.active)}
          onNote={(note) => setOpen((p) => (p ? { ...p, notes: [note, ...p.notes] } : p))}
        />
      )}
      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}

function ProfileDialog({ profile: p, canManage, onClose, onToggle, onNote }: { profile: CustomerProfile; canManage: boolean; onClose: () => void; onToggle: () => void; onNote: (n: CustomerProfile["notes"][number]) => void }) {
  const { toast } = useShell();
  const c = p.customer;
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  const addNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (note.trim().length < 2) {
      setNoteError("Write a short note first.");
      return;
    }
    setSaving(true);
    setNoteError(null);
    const res = await customersApi.addNote(c.id, note.trim());
    setSaving(false);
    if (res.ok) {
      onNote(res.data.note);
      setNote("");
      toast("Note added");
    } else setNoteError(res.data.error ?? "The note couldn't be saved.");
  };

  return (
    <Modal
      wide
      title={c.name}
      onClose={onClose}
      footer={
        <>
          {canManage && (
            <button type="button" className={`btn ${c.active ? "btn-ghost" : "btn-primary"}`} onClick={onToggle}>
              {c.active ? "Deactivate account" : "Reactivate account"}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
        <span className={`badge ${c.active ? "b-green" : "b-red"}`}>{c.active ? "Active account" : "Deactivated"}</span>
        <span className={`badge ${c.marketing ? "b-green" : "b-gray"}`}>Email marketing: {c.marketing ? "yes" : "no"}</span>
        <span className="badge b-gold">
          {c.points.toLocaleString("en-GB")} pts · {money(c.creditPence)}
        </span>
      </div>

      <div className="two-col two-col-fit">
        <div>
          <div className="sect-label">Details</div>
          <dl className="detail-list">
            <dt>Email</dt>
            <dd>{c.email}</dd>
            <dt>Phone</dt>
            <dd>{c.phone || "—"}</dd>
            <dt>Registered</dt>
            <dd>{stamp(c.registeredAt)}</dd>
            <dt>Referral code</dt>
            <dd>
              <code>{c.referralCode}</code>
            </dd>
            <dt>Order emails</dt>
            <dd>{c.orderUpdates ? "Yes" : "No"}</dd>
            <dt>SMS offers</dt>
            <dd>{c.marketingSms ? "Yes" : "No"}</dd>
          </dl>

          <div className="sect-label">Saved addresses</div>
          {p.addresses.length === 0 ? (
            <p className="muted sm">No saved addresses.</p>
          ) : (
            <ul className="plain-list">
              {p.addresses.map((a) => (
                <li key={a.id}>
                  <b>{a.label}</b>
                  {a.default ? " (default)" : ""} · {a.line}
                </li>
              ))}
            </ul>
          )}

          <div className="sect-label">Subscriptions</div>
          {p.subscriptions.length === 0 ? (
            <p className="muted sm">No meal-plan subscriptions.</p>
          ) : (
            <ul className="plain-list">
              {p.subscriptions.map((s) => (
                <li key={s.id}>
                  <b>{s.name}</b> · {s.frequency} · {money(s.pricePence)} · <span className="muted">{s.status}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="sect-label">Group orders</div>
          {p.groupOrders.length === 0 ? (
            <p className="muted sm">Not part of any group order.</p>
          ) : (
            <ul className="plain-list">
              {p.groupOrders.map((g) => (
                <li key={g.id}>
                  {g.name} · <span className="muted">{g.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <div className="sect-label">Order history ({p.orders.length})</div>
          {p.orders.length === 0 ? (
            <p className="muted sm">No orders yet.</p>
          ) : (
            <ul className="plain-list">
              {p.orders.map((o) => (
                <li key={o.id} className="row" style={{ justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
                  <div>
                    <span className="td-strong">{o.reference}</span>
                    <div className="muted xs">{stamp(o.createdAt)}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div className="td-strong">{money(o.totalPence)}</div>
                    <div style={{ marginTop: 4 }}>
                      <span className={`badge ${ORDER_BADGE[o.status] ?? "b-gray"}`}>{o.statusLabel}</span>{" "}
                      <span className={`badge ${PAYMENT_BADGE[o.payment] ?? "b-gray"}`}>{o.payment}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="sect-label">Loyalty activity</div>
          {p.loyalty.length === 0 ? (
            <p className="muted sm">No points activity yet.</p>
          ) : (
            <ul className="plain-list">
              {p.loyalty.slice(0, 8).map((t) => (
                <li key={t.id}>
                  <span className={`badge ${KIND_BADGE[t.kind] ?? "b-gray"}`}>{points(t.points)}</span> {t.description} <span className="muted xs">· {stamp(t.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="sect-label">Referrals</div>
          {p.referrals.referredBy && <p className="sm">Referred by {p.referrals.referredBy}.</p>}
          {p.referrals.made.length === 0 ? (
            <p className="muted sm">Hasn't referred anyone yet.</p>
          ) : (
            <ul className="plain-list">
              {p.referrals.made.map((r) => (
                <li key={`${r.name}-${r.createdAt}`}>
                  {r.name} <span className={`badge ${REFERRAL_BADGE[r.status] ?? "b-gray"}`}>{r.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="sect-label">Internal support notes</div>
      <p className="muted xs" style={{ marginTop: 0 }}>
        Only staff can see notes. They are never shown to the customer.
      </p>
      {canManage && (
        <form onSubmit={addNote} noValidate>
          <div className="field">
            <label className="label" htmlFor="customer-note">
              Add a note
            </label>
            <textarea id="customer-note" className={`input ${noteError ? "invalid" : ""}`} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: prefers evening collection" />
            {noteError && <span className="field-error">{noteError}</span>}
          </div>
          <button type="submit" className="btn btn-ghost btn-sm" disabled={saving}>
            {saving ? "Saving…" : "Add note"}
          </button>
        </form>
      )}
      {p.notes.length === 0 ? (
        <p className="muted sm">No notes yet.</p>
      ) : (
        <ul className="plain-list" style={{ marginTop: 10 }}>
          {p.notes.map((n) => (
            <li key={n.id}>
              {n.body}
              <div className="muted xs">
                {n.by} · {stamp(n.createdAt)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
