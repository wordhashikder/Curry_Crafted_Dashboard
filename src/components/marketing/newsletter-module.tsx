"use client";

import { useCallback, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, PageHead, Pager } from "@/components/common/modal";
import { useRemoteList } from "@/components/common/use-list";
import { Icon } from "@/components/icons";
import { ConfirmDialog, type ConfirmRequest } from "@/components/products/confirm-dialog";
import { downloadCsv, query, stamp } from "@/lib/download";
import { marketingApi, type SubscriberList } from "@/lib/marketing";
import { NAV_ITEMS } from "@/lib/nav";

const PAGE = NAV_ITEMS.find((i) => i.slug === "newsletter");
type Filters = { q: string; status: string; page: number };

/** Newsletter: everyone who agreed to hear from you, with when and where they agreed. Staff can unsubscribe someone; only the person can subscribe themselves. */
export function NewsletterModule({ initial }: { initial: SubscriberList }) {
  const { toast } = useShell();
  const [filters, setFilters] = useState<Filters>({ q: "", status: "all", page: 1 });
  const load = useCallback((f: Filters) => marketingApi.subscribers(f.q, f.status, f.page), []);
  const { data, loading, error, reload } = useRemoteList(initial, load, filters, setFilters, "The subscribers couldn't be loaded.");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const ask = (id: number, email: string) =>
    setConfirm({
      title: "Unsubscribe this address?",
      body: (
        <>
          <b>{email}</b> will no longer count as a newsletter subscriber. The consent record is kept. They can only subscribe again themselves from the website.
        </>
      ),
      okLabel: "Unsubscribe",
      danger: true,
      run: async () => {
        setBusy(true);
        const res = await marketingApi.unsubscribe(id);
        setBusy(false);
        setConfirm(null);
        toast(res.ok ? `${email} unsubscribed` : (res.data.error ?? "That change couldn't be saved."));
        await reload();
      },
    });

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/newsletter/export${query({ q: filters.q.trim(), status: filters.status })}`, "curry-crafted-newsletter.csv");
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  const tabs = [
    { value: "all", label: `All (${data.counts.all})` },
    { value: "subscribed", label: `Subscribed (${data.counts.subscribed})` },
    { value: "unsubscribed", label: `Unsubscribed (${data.counts.unsubscribed})` },
  ];

  return (
    <>
      <PageHead title={PAGE?.title ?? "Newsletter"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </PageHead>

      <div className="card">
        <div className="filters">
          <div className="row wrap" style={{ gap: 6 }} role="tablist" aria-label="Subscription status">
            {tabs.map((t) => (
              <button key={t.value} type="button" role="tab" aria-selected={filters.status === t.value} className={`chip ${filters.status === t.value ? "on" : ""}`} onClick={() => set({ status: t.value })}>
                {t.label}
              </button>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search email address…" aria-label="Search subscribers" />
          </div>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table" style={{ minWidth: 860, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Email</th>
                <th>Status</th>
                <th>Consent given</th>
                <th>Signed up from</th>
                <th>Unsubscribed</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.subscribers.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="mail" size="lg" />
                      </span>
                      <h4>No subscribers</h4>
                      <p>{filters.q || filters.status !== "all" ? "Try a different search." : "Visitors who tick the consent box in the website footer appear here."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.subscribers.map((s) => (
                <tr key={s.id}>
                  <td className="td-strong">{s.email}</td>
                  <td>
                    <span className={`badge ${s.status === "subscribed" ? "b-green" : "b-gray"}`}>{s.status === "subscribed" ? "Subscribed" : "Unsubscribed"}</span>
                  </td>
                  <td className="sm">{s.consent ? stamp(s.consentedAt) : "No record"}</td>
                  <td className="sm">{s.sourceLabel}</td>
                  <td className="muted sm">{stamp(s.unsubscribedAt)}</td>
                  <td>
                    {s.status === "subscribed" && (
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => ask(s.id, s.email)}>
                        Unsubscribe
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "address" : "addresses"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </div>
      </div>
      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}
