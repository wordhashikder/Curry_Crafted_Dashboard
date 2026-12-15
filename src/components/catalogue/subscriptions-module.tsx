"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, Modal, PageHead, Pager } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { type ConfirmRequest, ConfirmDialog } from "@/components/products/confirm-dialog";
import { catalogueApi, NO_SUB_FILTERS, SUB_BADGE, SUB_LABEL, type Subscription, type SubscriptionFilters, type SubscriptionList, subscriptionQuery } from "@/lib/catalogue";
import { downloadCsv, dayLabel } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";

const PAGE = NAV_ITEMS.find((i) => i.slug === "subscriptions");
const TABS: SubscriptionFilters["status"][] = ["all", "active", "paused", "cancelled"];
const TAB_LABEL = { all: "All", active: "Active", paused: "Paused", cancelled: "Cancelled" } as const;

const ACTION_COPY: Record<string, { title: (s: Subscription) => string; body: string; ok: string; danger: boolean; done: string }> = {
  pause: { title: (s) => `Pause ${s.reference}?`, body: "No box is planned while it is paused. You can resume it at any time.", ok: "Pause subscription", danger: false, done: "Subscription paused" },
  resume: { title: (s) => `Resume ${s.reference}?`, body: "The plan becomes active again. If its next box date has passed, it moves to the next Friday.", ok: "Resume subscription", danger: false, done: "Subscription resumed" },
  skip: { title: (s) => `Skip the next box for ${s.reference}?`, body: "The next box moves forward by one cycle.", ok: "Skip next box", danger: false, done: "Next box skipped" },
  cancel: { title: (s) => `Cancel ${s.reference}?`, body: "A cancelled subscription can't be reactivated. The customer would need to start a new plan.", ok: "Cancel subscription", danger: true, done: "Subscription cancelled" },
};

/** Subscriptions: every customer's meal plan, with pause / resume / skip / cancel for staff. Real data only: no payments are stored yet. */
export function SubscriptionsModule({ initial }: { initial: SubscriptionList }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [filters, setFilters] = useState<SubscriptionFilters>(NO_SUB_FILTERS);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Subscription | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const first = useRef(true);
  const req = useRef(0);

  const reload = useCallback(async (f: SubscriptionFilters) => {
    const id = ++req.current;
    setLoading(true);
    const res = await catalogueApi.subscriptions(f);
    if (id !== req.current) return;
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      setLoadError(null);
      if (res.data.page !== f.page) setFilters((cur) => ({ ...cur, page: res.data.page }));
    } else setLoadError(res.data.error ?? "The subscriptions couldn't be loaded.");
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => reload(filters), filters.q ? 250 : 0);
    return () => clearTimeout(t);
  }, [filters, reload]);

  const ask = (s: Subscription, action: string) => {
    const c = ACTION_COPY[action];
    if (!c) return;
    setConfirm({
      title: c.title(s),
      body: (
        <>
          {s.customer.name}&apos;s {s.name}. {c.body}
        </>
      ),
      okLabel: c.ok,
      danger: c.danger,
      run: async () => {
        setBusy(true);
        const res = await catalogueApi.subscriptionAction(s.id, action);
        setBusy(false);
        setConfirm(null);
        toast(res.ok ? c.done : (res.data.error ?? "That change couldn't be saved."));
        if (res.ok && viewing?.id === s.id) setViewing(res.data.subscription);
        await reload(filters);
      },
    });
  };

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/subscriptions/export${subscriptionQuery({ ...filters, page: 1 })}`, "curry-crafted-subscriptions.csv");
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  const total = data.counts.active + data.counts.paused + data.counts.cancelled;
  const countFor = (t: SubscriptionFilters["status"]) => (t === "all" ? total : data.counts[t]);

  return (
    <>
      <PageHead title={PAGE?.title ?? "Subscriptions"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </PageHead>

      <div className="info-strip mb16">
        <Icon name="alert" size="sm" />
        <span>Subscriptions are records only for now: no payment is taken and no order is created automatically, so there is no payment status or “retry payment”. Those arrive with the Stripe phase.</span>
      </div>

      <div className="card">
        <div className="filters">
          <div className="row wrap" style={{ gap: 6 }} role="tablist" aria-label="Subscription status">
            {TABS.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={filters.status === t} className={`chip ${filters.status === t ? "on" : ""}`} onClick={() => setFilters({ ...filters, status: t, page: 1 })}>
                {TAB_LABEL[t]} ({countFor(t)})
              </button>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })} placeholder="Search customer, email, plan or SUB-0001…" aria-label="Search subscriptions" />
          </div>
        </div>
        {loadError && <LoadError message={loadError} onRetry={() => reload(filters)} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table" style={{ minWidth: 900, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Subscription</th>
                <th>Customer</th>
                <th>Plan</th>
                <th>Price</th>
                <th>Status</th>
                <th>Next box</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.subscriptions.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="repeat" size="lg" />
                      </span>
                      <h4>{filters.q || filters.status !== "all" ? "No subscriptions match" : "No subscriptions yet"}</h4>
                      <p>{filters.q || filters.status !== "all" ? "Try a different search or filter." : "When a customer starts a meal plan it appears here."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.subscriptions.map((s) => (
                <tr key={s.id}>
                  <td className="td-strong">{s.reference}</td>
                  <td>
                    <div>{s.customer.name}</div>
                    <div className="muted xs">{s.customer.email}</div>
                  </td>
                  <td>
                    <div>{s.name}</div>
                    <div className="muted xs">
                      {s.frequencyLabel} · {s.meals} meals
                    </div>
                  </td>
                  <td>{money(s.pricePence)}</td>
                  <td>
                    <span className={`badge ${SUB_BADGE[s.status]}`}>{SUB_LABEL[s.status]}</span>
                  </td>
                  <td className="muted sm" style={{ whiteSpace: "nowrap" }}>{s.nextBox ? dayLabel(s.nextBox.slice(0, 10)) : "—"}</td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setViewing(s)}>
                        <Icon name="eye" size="sm" />
                        View
                      </button>
                      {s.actions.map((a) => (
                        <button key={a.value} type="button" className={`btn btn-xs ${a.value === "cancel" ? "btn-ghost" : "btn-ghost"}`} onClick={() => ask(s, a.value)}>
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "subscription" : "subscriptions"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters({ ...filters, page: p })} />
        </div>
      </div>

      {viewing && (
        <Modal
          title={`${viewing.reference} · ${viewing.name}`}
          onClose={() => setViewing(null)}
          footer={
            <>
              {viewing.actions.map((a) => (
                <button key={a.value} type="button" className={`btn ${a.value === "cancel" ? "btn-danger" : "btn-ghost"}`} onClick={() => ask(viewing, a.value)}>
                  {a.value === "cancel" ? "Cancel subscription" : a.label}
                </button>
              ))}
              <button type="button" className="btn btn-primary" onClick={() => setViewing(null)}>
                Close
              </button>
            </>
          }
        >
          <dl className="detail-list">
            <dt>Customer</dt>
            <dd>
              {viewing.customer.name}
              <div className="muted xs">{viewing.customer.email}</div>
            </dd>
            <dt>Status</dt>
            <dd>
              <span className={`badge ${SUB_BADGE[viewing.status]}`}>{SUB_LABEL[viewing.status]}</span>
            </dd>
            <dt>Plan</dt>
            <dd>
              {viewing.name} · {viewing.meals} meals · {viewing.frequencyLabel}
            </dd>
            <dt>Price</dt>
            <dd>{money(viewing.pricePence)} per box</dd>
            <dt>Started</dt>
            <dd>{viewing.since ? dayLabel(viewing.since.slice(0, 10)) : "—"}</dd>
            <dt>Next box</dt>
            <dd>{viewing.nextBox ? dayLabel(viewing.nextBox.slice(0, 10)) : "—"}</dd>
          </dl>
        </Modal>
      )}
      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}
