"use client";

import { useCallback, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, PageHead, Pager } from "@/components/common/modal";
import { useRemoteList } from "@/components/common/use-list";
import { Icon } from "@/components/icons";
import { downloadCsv, query, stamp } from "@/lib/download";
import { financeApi, PAYMENT_STATUS_BADGE, PAYMENT_STATUS_LABEL, type PaymentList, WEBHOOK_BADGE, WEBHOOK_LABEL } from "@/lib/finance";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";
import { StripeStrip } from "./stripe-strip";

const PAGE = NAV_ITEMS.find((i) => i.slug === "payments");
type Filters = { q: string; status: string; page: number };
const STATUSES = [
  { value: "all", label: "All statuses" },
  { value: "succeeded", label: "Paid" },
  { value: "pending", label: "Awaiting payment" },
  { value: "failed", label: "Failed" },
  { value: "expired", label: "Expired" },
];

/** Payments: every Stripe payment, confirmed by Stripe's own webhooks. Orders paid with the demonstration form are not payments and aren't listed. */
export function PaymentsModule({ initial }: { initial: PaymentList }) {
  const { toast } = useShell();
  const [filters, setFilters] = useState<Filters>({ q: "", status: "all", page: 1 });
  const load = useCallback((f: Filters) => financeApi.payments(f.q, f.status, f.page), []);
  const { data, loading, error, reload } = useRemoteList(initial, load, filters, setFilters, "The payments couldn't be loaded.");
  const [exporting, setExporting] = useState(false);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const s = data.summary;

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/payments/export${query({ q: filters.q.trim(), status: filters.status })}`, "curry-crafted-payments.csv");
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  return (
    <>
      <PageHead title={PAGE?.title ?? "Payments"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </PageHead>

      <StripeStrip stripe={data.stripe} />

      <div className="kpi-grid mb16">
        <div className="kpi">
          <div className="lbl">Collected</div>
          <div className="val">{money(s.collectedPence)}</div>
          <div className="sub">
            {s.collectedCount} {s.collectedCount === 1 ? "payment" : "payments"}
          </div>
        </div>
        <div className="kpi">
          <div className="lbl">Refunded</div>
          <div className="val">{money(s.refundedPence)}</div>
          <div className="sub">returned to customers</div>
        </div>
        <div className="kpi">
          <div className="lbl">Net received</div>
          <div className="val">{money(s.collectedPence - s.refundedPence)}</div>
          <div className="sub">collected minus refunds</div>
        </div>
        <div className="kpi">
          <div className="lbl">Awaiting / failed</div>
          <div className="val">
            {s.pendingCount} / {s.problemCount}
          </div>
          <div className="sub">pending checkouts / failed payments</div>
        </div>
      </div>

      <div className="card">
        <div className="filters">
          <select className="select" aria-label="Payment status" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
            {STATUSES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <div style={{ flex: 1 }} />
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search order, customer, email or Stripe reference…" aria-label="Search payments" />
          </div>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table table-tight" style={{ minWidth: 980, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Refunds</th>
                <th>Confirmation</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="card" size="lg" />
                      </span>
                      <h4>No payments to show</h4>
                      <p>{filters.q || filters.status !== "all" ? "Try a different search." : data.stripe.connected ? "Payments appear here when customers pay through Stripe." : "Connect Stripe to start taking real payments. Nothing is listed until then."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td className="td-strong">{p.orderRef}</td>
                  <td>{p.customer}</td>
                  <td className="sm">{p.method}</td>
                  <td className="td-strong">{money(p.amountPence)}</td>
                  <td>
                    <span className={`badge ${PAYMENT_STATUS_BADGE[p.status] ?? "b-gray"}`}>{PAYMENT_STATUS_LABEL[p.status] ?? p.status}</span>
                  </td>
                  <td className="sm">
                    {p.refundState === "none" ? <span className="muted">None</span> : <span>{p.refundState === "full" ? "Fully refunded" : `${money(p.refundedPence)} refunded`}</span>}
                  </td>
                  <td>
                    <span className={`badge ${WEBHOOK_BADGE[p.webhook]}`}>{WEBHOOK_LABEL[p.webhook]}</span>
                  </td>
                  <td className="muted sm">{stamp(p.paidAt ?? p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "payment" : "payments"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </div>
      </div>
    </>
  );
}
