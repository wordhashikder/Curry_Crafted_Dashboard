"use client";

import { useCallback, useEffect, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, Modal, PageHead, Pager } from "@/components/common/modal";
import { useRemoteList } from "@/components/common/use-list";
import { Icon } from "@/components/icons";
import { downloadCsv, penceToInput, poundsToPence, query, stamp } from "@/lib/download";
import { financeApi, type RefundableOrder, REFUND_BADGE, REFUND_LABEL, type RefundList } from "@/lib/finance";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";
import { failure } from "@/lib/ui";
import { StripeStrip } from "./stripe-strip";

const PAGE = NAV_ITEMS.find((i) => i.slug === "refunds");
type Filters = { q: string; status: string; page: number };

/** Refunds: money returned to customers through Stripe. Each refund is limited to what the order still has left, and is saved with who issued it and why. */
export function RefundsModule({ initial, canRefund }: { initial: RefundList; canRefund: boolean }) {
  const { toast } = useShell();
  const [filters, setFilters] = useState<Filters>({ q: "", status: "all", page: 1 });
  const load = useCallback((f: Filters) => financeApi.refunds(f.q, f.status, f.page), []);
  const { data, loading, error, reload } = useRemoteList(initial, load, filters, setFilters, "The refunds couldn't be loaded.");
  const [creating, setCreating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/refunds/export${query({ q: filters.q.trim(), status: filters.status })}`, "curry-crafted-refunds.csv");
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  return (
    <>
      <PageHead title={PAGE?.title ?? "Refunds"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
        {canRefund && (
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)} disabled={!data.stripe.connected}>
            <Icon name="undo" size="sm" />
            Initiate refund
          </button>
        )}
      </PageHead>

      <StripeStrip stripe={data.stripe} />

      <div className="kpi-grid mb16">
        <div className="kpi">
          <div className="lbl">Total refunded</div>
          <div className="val">{money(data.refundedPence)}</div>
          <div className="sub">successful and processing refunds</div>
        </div>
        <div className="kpi">
          <div className="lbl">Refunds</div>
          <div className="val">{data.total}</div>
          <div className="sub">matching the current filter</div>
        </div>
      </div>

      <div className="card">
        <div className="filters">
          <select className="select" aria-label="Refund status" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="all">All statuses</option>
            <option value="succeeded">Refunded</option>
            <option value="pending">Processing</option>
            <option value="failed">Failed</option>
          </select>
          <div style={{ flex: 1 }} />
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search order, customer or reason…" aria-label="Search refunds" />
          </div>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table table-tight" style={{ minWidth: 900, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Refund</th>
                <th>Order</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Issued by</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {data.refunds.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="undo" size="lg" />
                      </span>
                      <h4>No refunds</h4>
                      <p>{filters.q || filters.status !== "all" ? "Try a different search." : "Refunds you issue here, or in your Stripe dashboard, are listed here."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.refunds.map((r) => (
                <tr key={r.id}>
                  <td className="td-strong">{r.ref}</td>
                  <td>{r.orderRef}</td>
                  <td>{r.customer}</td>
                  <td className="td-strong">{money(r.amountPence)}</td>
                  <td className="sm">
                    {r.reason}
                    {r.failure && <div className="field-error">{r.failure}</div>}
                  </td>
                  <td>
                    <span className={`badge ${REFUND_BADGE[r.status] ?? "b-gray"}`}>{REFUND_LABEL[r.status] ?? r.status}</span>
                  </td>
                  <td className="sm">{r.issuedBy ?? "—"}</td>
                  <td className="muted sm">{stamp(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "refund" : "refunds"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </div>
      </div>

      {creating && (
        <RefundDialog
          onClose={() => setCreating(false)}
          onDone={async (message) => {
            setCreating(false);
            toast(message);
            await reload();
          }}
        />
      )}
    </>
  );
}

function RefundDialog({ onClose, onDone }: { onClose: () => void; onDone: (message: string) => void | Promise<void> }) {
  const [q, setQ] = useState("");
  const [orders, setOrders] = useState<RefundableOrder[] | null>(null);
  const [picked, setPicked] = useState<RefundableOrder | null>(null);
  const [full, setFull] = useState(true);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      const res = await financeApi.refundable(q);
      setOrders(res.ok ? res.data.orders : []);
    }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);

  const review = (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!picked) local.order = "Choose the order to refund.";
    if (!full && picked) {
      const p = poundsToPence(amount);
      if (p === null || p < 1 || p > picked.remainingPence) local.amountPence = `Enter an amount from £0.01 to ${money(picked.remainingPence)}.`;
    }
    if (reason.trim().length < 3) local.reason = "Add a short reason for this refund.";
    setErrors(local);
    setFormError(null);
    if (Object.keys(local).length) return;
    setConfirming(true);
  };

  const send = async () => {
    if (!picked) return;
    const pence = full ? null : poundsToPence(amount);
    setSaving(true);
    const res = await financeApi.refund(picked.id, pence, reason.trim());
    setSaving(false);
    if (res.ok) {
      await onDone(`${money(res.data.refund.amountPence)} refunded for ${picked.reference}`);
      return;
    }
    const f = failure(res.data);
    setErrors(f.fields);
    setFormError(f.message);
    setConfirming(false);
  };

  return (
    <Modal
      wide
      title="Initiate refund"
      onClose={onClose}
      busy={saving}
      footer={
        confirming && picked ? (
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)} disabled={saving}>
              Back
            </button>
            <button type="button" className="btn btn-danger" onClick={send} disabled={saving}>
              {saving ? "Refunding…" : `Refund ${full ? money(picked.remainingPence) : money(poundsToPence(amount) ?? 0)}`}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" form="refund-form" className="btn btn-primary">
              Review refund
            </button>
          </>
        )
      }
    >
      {confirming && picked ? (
        <div>
          <p>
            You are about to return <b>{full ? money(picked.remainingPence) : money(poundsToPence(amount) ?? 0)}</b> to {picked.customer} for order <b>{picked.reference}</b> through Stripe.
          </p>
          <p className="muted sm">
            Reason: “{reason.trim()}”. The refund is recorded with your name. It can't be undone from here. Loyalty points already earned on the order are not taken back automatically; use Loyalty → Adjust points if they should be.
          </p>
        </div>
      ) : (
        <form id="refund-form" onSubmit={review} noValidate>
          {formError && (
            <div className="warn-strip mb16" role="alert">
              <Icon name="alert" size="sm" />
              <span>{formError}</span>
            </div>
          )}
          <div className="field">
            <label className="label" htmlFor="refund-search">
              Order
            </label>
            {picked ? (
              <div className="row" style={{ gap: 10 }}>
                <span className="td-strong">
                  {picked.reference} · {picked.customer} · {money(picked.remainingPence)} left to refund
                </span>
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => setPicked(null)}>
                  Change
                </button>
              </div>
            ) : (
              <>
                <input id="refund-search" className={`input ${errors.order ? "invalid" : ""}`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by order reference, name or email" autoComplete="off" />
                {errors.order && <span className="field-error">{errors.order}</span>}
                <ul className="pick-list">
                  {orders === null && <li className="muted sm">Loading…</li>}
                  {orders?.length === 0 && <li className="muted sm">No paid Stripe orders with money left to refund.</li>}
                  {orders?.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setPicked(o);
                          setAmount(penceToInput(o.remainingPence));
                        }}
                      >
                        <b>{o.reference}</b> · {o.customer} · {money(o.totalPence)} {o.refundedPence > 0 && <span className="muted">({money(o.refundedPence)} already refunded)</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          {picked && (
            <div className="field">
              <span className="label">Amount</span>
              <div className="row wrap" style={{ gap: 14 }}>
                <label className="row" style={{ gap: 6 }}>
                  <input type="radio" name="refund-kind" checked={full} onChange={() => setFull(true)} />
                  <span>Full refund ({money(picked.remainingPence)})</span>
                </label>
                <label className="row" style={{ gap: 6 }}>
                  <input type="radio" name="refund-kind" checked={!full} onChange={() => setFull(false)} />
                  <span>Partial</span>
                </label>
                {!full && (
                  <span className="row" style={{ gap: 4 }}>
                    £
                    <input className={`input ${errors.amountPence ? "invalid" : ""}`} style={{ width: 110 }} inputMode="decimal" aria-label="Refund amount in pounds" value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </span>
                )}
              </div>
              {errors.amountPence && <span className="field-error">{errors.amountPence}</span>}
            </div>
          )}
          <div className="field">
            <label className="label" htmlFor="refund-reason">
              Reason
            </label>
            <textarea id="refund-reason" className={`input ${errors.reason ? "invalid" : ""}`} rows={3} maxLength={400} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: item arrived damaged" />
            {errors.reason ? <span className="field-error">{errors.reason}</span> : <span className="hint">Kept in the audit log with your name.</span>}
          </div>
        </form>
      )}
    </Modal>
  );
}
