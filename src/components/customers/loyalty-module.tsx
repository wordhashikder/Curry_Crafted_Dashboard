"use client";

import { useCallback, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, Modal, PageHead, Pager } from "@/components/common/modal";
import { useRemoteList } from "@/components/common/use-list";
import { Icon } from "@/components/icons";
import { type LedgerList, type LoyaltyOverview, customersApi, KIND_BADGE, type RewardRules } from "@/lib/customers";
import { downloadCsv, query, stamp } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";
import { failure, points } from "@/lib/ui";
import { RulesDialog } from "./rules-dialog";

const PAGE = NAV_ITEMS.find((i) => i.slug === "loyalty");
type Filters = { q: string; kind: string; page: number };

/** Loyalty: the earning and redemption rules, how many points are out there, and the full points ledger. */
export function LoyaltyModule({ overview, ledger, canAdjust }: { overview: LoyaltyOverview; ledger: LedgerList; canAdjust: boolean }) {
  const { toast } = useShell();
  const [ov, setOv] = useState(overview);
  const [filters, setFilters] = useState<Filters>({ q: "", kind: "all", page: 1 });
  const load = useCallback((f: Filters) => customersApi.ledger(f.q, f.kind, f.page), []);
  const { data, loading, error, reload } = useRemoteList(ledger, load, filters, setFilters, "The ledger couldn't be loaded.");
  const [editing, setEditing] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const r = ov.rules.rewards;
  const s = ov.stats;
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const refreshStats = async () => {
    const res = await customersApi.loyalty();
    if (res.ok) setOv(res.data);
  };

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/loyalty/transactions/export${query({ q: filters.q.trim(), kind: filters.kind })}`, "curry-crafted-loyalty.csv");
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  return (
    <>
      <PageHead title={PAGE?.title ?? "Loyalty"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export ledger"}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setEditing(true)}>
          <Icon name="gear" size="sm" />
          Configure rules
        </button>
      </PageHead>

      <div className="kpi-grid mb16">
        <div className="kpi">
          <div className="lbl">Points issued</div>
          <div className="val">{s.issued.toLocaleString("en-GB")}</div>
          <div className="sub">earned and given, all time</div>
        </div>
        <div className="kpi">
          <div className="lbl">Points redeemed</div>
          <div className="val">{s.redeemed.toLocaleString("en-GB")}</div>
          <div className="sub">
            {s.redemptions} {s.redemptions === 1 ? "redemption" : "redemptions"}
          </div>
        </div>
        <div className="kpi">
          <div className="lbl">Points outstanding</div>
          <div className="val">{s.outstanding.toLocaleString("en-GB")}</div>
          <div className="sub">held by {s.holders} {s.holders === 1 ? "customer" : "customers"}</div>
        </div>
        <div className="kpi">
          <div className="lbl">Credit liability</div>
          <div className="val">{money(s.outstandingValuePence)}</div>
          <div className="sub">value of points outstanding</div>
        </div>
      </div>

      <div className="two-col mb16" style={{ gap: 16 }}>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Earning &amp; redemption</div>
            <span className="badge b-green">Live on the website</span>
          </div>
          <dl className="detail-list rule-list">
            <dt>Earn</dt>
            <dd>
              {r.pointsPerPound} {r.pointsPerPound === 1 ? "point" : "points"} for every £1 spent
            </dd>
            <dt>Redeem</dt>
            <dd>
              100 points = {money(r.pointValuePence * 100)} off · at least {r.minRedeemPoints} points to redeem
            </dd>
            <dt>Expiry</dt>
            <dd>Points expire {r.expiryMonths} months after they are earned</dd>
          </dl>
        </div>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Bonus campaigns</div>
            <span className={`badge ${r.doublePoints.active ? "b-gold" : "b-gray"}`}>{r.doublePoints.active ? "Running" : "Off"}</span>
          </div>
          <div style={{ padding: "4px 18px 18px" }}>
            {r.doublePoints.active ? <p style={{ margin: 0 }}>{r.doublePoints.label}</p> : <p className="muted" style={{ margin: 0 }}>No bonus campaign is running. Switch one on from Configure rules.</p>}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">Points ledger</div>
          {canAdjust && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdjusting(true)}>
              <Icon name="plus" size="sm" />
              Adjust points
            </button>
          )}
        </div>
        <div className="filters">
          <select className="select" aria-label="Type" value={filters.kind} onChange={(e) => set({ kind: e.target.value })}>
            <option value="all">All types</option>
            {data.kinds.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
          <div style={{ flex: 1 }} />
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search customer, reference or order…" aria-label="Search points ledger" />
          </div>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table table-tight" style={{ minWidth: 820, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Type</th>
                <th>Points</th>
                <th>Details</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {data.transactions.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="star" size="lg" />
                      </span>
                      <h4>No points activity</h4>
                      <p>{filters.q || filters.kind !== "all" ? "Try a different search." : "Points appear here as customers earn and spend them."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.transactions.map((t) => (
                <tr key={t.id}>
                  <td className="td-strong">{t.ref}</td>
                  <td>
                    <div>{t.customer.name}</div>
                    <div className="muted xs">{t.customer.email}</div>
                  </td>
                  <td>
                    <span className={`badge ${KIND_BADGE[t.kind] ?? "b-gray"}`}>{t.kindLabel}</span>
                  </td>
                  <td className="td-strong" style={{ color: t.points < 0 ? "var(--red)" : undefined }}>
                    {points(t.points)}
                  </td>
                  <td>
                    {t.description}
                    {t.orderRef && <span className="muted xs"> · {t.orderRef}</span>}
                    {t.by && <div className="muted xs">by {t.by}</div>}
                  </td>
                  <td className="muted sm">{stamp(t.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "transaction" : "transactions"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </div>
      </div>

      {editing && (
        <RulesDialog
          rules={ov.rules}
          section="rewards"
          onClose={() => setEditing(false)}
          onSaved={(rules: RewardRules) => {
            setOv((o) => ({ ...o, rules }));
            setEditing(false);
          }}
        />
      )}
      {adjusting && (
        <AdjustDialog
          onClose={() => setAdjusting(false)}
          onDone={async () => {
            setAdjusting(false);
            await Promise.all([reload(), refreshStats()]);
          }}
        />
      )}
    </>
  );
}

function AdjustDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void | Promise<void> }) {
  const { toast } = useShell();
  const [email, setEmail] = useState("");
  const [pts, setPts] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [matches, setMatches] = useState<{ id: number; name: string; email: string; points: number }[]>([]);
  const [picked, setPicked] = useState<{ id: number; name: string; email: string; points: number } | null>(null);

  const search = async (value: string) => {
    setEmail(value);
    setPicked(null);
    if (value.trim().length < 3) {
      setMatches([]);
      return;
    }
    const res = await customersApi.list({ q: value, account: "all", marketing: "all", page: 1 });
    if (res.ok) setMatches(res.data.customers.slice(0, 5).map((c) => ({ id: c.id, name: c.name, email: c.email, points: c.points })));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(pts);
    const local: Record<string, string> = {};
    if (!picked) local.customer = "Search for the customer and pick them from the list.";
    if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 10000) local.points = "Enter a whole number of points, up to 10,000 (use a minus sign to take points away).";
    if (reason.trim().length < 5) local.reason = "Give a reason of at least 5 characters. It is kept in the audit log.";
    setErrors(local);
    if (Object.keys(local).length || !picked) return;
    setSaving(true);
    setFormError(null);
    const res = await customersApi.adjust(picked.id, n, reason.trim());
    setSaving(false);
    if (res.ok) {
      toast(`${points(n)} points recorded for ${picked.name} (${res.data.ref})`);
      await onDone();
      return;
    }
    const f = failure(res.data);
    setErrors(f.fields);
    setFormError(f.message);
  };

  return (
    <Modal
      title="Adjust points"
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="adjust-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Record adjustment"}
          </button>
        </>
      }
    >
      <form id="adjust-form" onSubmit={submit} noValidate>
        {formError && (
          <div className="warn-strip mb16" role="alert">
            <Icon name="alert" size="sm" />
            <span>{formError}</span>
          </div>
        )}
        <div className="field">
          <label className="label" htmlFor="adj-customer">
            Customer
          </label>
          <input id="adj-customer" className={`input ${errors.customer || errors.customerId ? "invalid" : ""}`} value={picked ? `${picked.name} (${picked.email})` : email} onChange={(e) => search(e.target.value)} placeholder="Search by name or email" autoComplete="off" />
          {(errors.customer || errors.customerId) && <span className="field-error">{errors.customer ?? errors.customerId}</span>}
          {!picked && matches.length > 0 && (
            <ul className="pick-list">
              {matches.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => setPicked(m)}>
                    <b>{m.name}</b> · {m.email} <span className="muted">· {m.points} pts</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="field" style={{ maxWidth: 220 }}>
          <label className="label" htmlFor="adj-points">
            Points
          </label>
          <input id="adj-points" className={`input ${errors.points ? "invalid" : ""}`} inputMode="numeric" value={pts} onChange={(e) => setPts(e.target.value)} placeholder="For example 50 or -50" />
          {errors.points && <span className="field-error">{errors.points}</span>}
        </div>
        <div className="field">
          <label className="label" htmlFor="adj-reason">
            Reason
          </label>
          <textarea id="adj-reason" className={`input ${errors.reason ? "invalid" : ""}`} rows={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: goodwill for a late delivery" />
          {errors.reason ? <span className="field-error">{errors.reason}</span> : <span className="hint">The customer sees this in their points history. Only the Super Admin can adjust points.</span>}
        </div>
      </form>
    </Modal>
  );
}
