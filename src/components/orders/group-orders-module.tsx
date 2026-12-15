"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, Modal, PageHead, Pager } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { downloadCsv, query, stamp } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { type GroupFilters, type GroupOrder, type GroupOrderDetail, type GroupOrderList, NO_GROUP_FILTERS, ordersApi } from "@/lib/orders";
import { money } from "@/lib/products";

const PAGE = NAV_ITEMS.find((i) => i.slug === "group-orders");
const TABS: GroupFilters["status"][] = ["all", "open", "completed"];
const TAB_LABEL = { all: "All", open: "Open", completed: "Completed" } as const;

/** Group Orders (read-only): shared baskets customers started, valued at today's menu prices. No group payment exists yet. */
export function GroupOrdersModule({ initial }: { initial: GroupOrderList }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [filters, setFilters] = useState<GroupFilters>(NO_GROUP_FILTERS);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState<GroupOrderDetail | null>(null);
  const [exporting, setExporting] = useState(false);
  const first = useRef(true);
  const req = useRef(0);

  const reload = useCallback(async (f: GroupFilters) => {
    const id = ++req.current;
    setLoading(true);
    const res = await ordersApi.groups(f);
    if (id !== req.current) return;
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      setLoadError(null);
      if (res.data.page !== f.page) setFilters((cur) => ({ ...cur, page: res.data.page }));
    } else setLoadError(res.data.error ?? "The group orders couldn't be loaded.");
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => reload(filters), filters.q ? 250 : 0);
    return () => clearTimeout(t);
  }, [filters, reload]);

  const view = async (g: GroupOrder) => {
    const res = await ordersApi.group(g.id);
    if (res.ok) setOpen(res.data.group);
    else toast(res.data.error ?? "The group order couldn't be opened.");
  };

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/group-orders/export${query({ q: filters.q.trim(), status: filters.status })}`, "curry-crafted-group-orders.csv");
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  const total = data.counts.open + data.counts.completed;
  const countFor = (t: GroupFilters["status"]) => (t === "all" ? total : data.counts[t]);

  return (
    <>
      <PageHead title={PAGE?.title ?? "Group Orders"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </PageHead>

      <div className="info-strip mb16">
        <Icon name="alert" size="sm" />
        <span>Group orders show what customers have saved so far: who organised it, how many joined, and what the basket adds up to at today&apos;s prices. Group payment and fulfilment aren&apos;t built yet, so there is no paid or delivery status here.</span>
      </div>

      <div className="card">
        <div className="filters">
          <div className="row wrap" style={{ gap: 6 }} role="tablist" aria-label="Group order status">
            {TABS.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={filters.status === t} className={`chip ${filters.status === t ? "on" : ""}`} onClick={() => setFilters({ ...filters, status: t, page: 1 })}>
                {TAB_LABEL[t]} ({countFor(t)})
              </button>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })} placeholder="Search group, code, organiser or GO-0001…" aria-label="Search group orders" />
          </div>
        </div>
        {loadError && <LoadError message={loadError} onRetry={() => reload(filters)} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table" style={{ minWidth: 820, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Group</th>
                <th>Organiser</th>
                <th>Members</th>
                <th>Items</th>
                <th>Value</th>
                <th>Status</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.groups.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="users" size="lg" />
                      </span>
                      <h4>{filters.q || filters.status !== "all" ? "No group orders match" : "No group orders yet"}</h4>
                      <p>{filters.q || filters.status !== "all" ? "Try a different search or filter." : "Group orders customers start appear here."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.groups.map((g) => (
                <tr key={g.id}>
                  <td>
                    <div className="td-strong">{g.reference}</div>
                    <div className="sm">{g.name}</div>
                    <div className="muted xs">Code {g.code}</div>
                  </td>
                  <td>
                    <div>{g.owner.name}</div>
                    <div className="muted xs">{g.owner.email}</div>
                  </td>
                  <td>{g.members}</td>
                  <td>{g.items}</td>
                  <td className="td-strong">{money(g.valuePence)}</td>
                  <td>
                    <span className={`badge ${g.status === "open" ? "b-blue" : "b-green"}`}>{g.statusLabel}</span>
                  </td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => view(g)}>
                      <Icon name="eye" size="sm" />
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "group order" : "group orders"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters({ ...filters, page: p })} />
        </div>
      </div>

      {open && (
        <Modal
          title={`${open.reference} · ${open.name}`}
          onClose={() => setOpen(null)}
          footer={
            <button type="button" className="btn btn-primary" onClick={() => setOpen(null)}>
              Close
            </button>
          }
        >
          <dl className="detail-list">
            <dt>Organiser</dt>
            <dd>
              {open.owner.name}
              <div className="muted xs">{open.owner.email}</div>
            </dd>
            <dt>Status</dt>
            <dd>{open.statusLabel}</dd>
            <dt>Opened</dt>
            <dd>{stamp(open.openedAt)}</dd>
            <dt>Share code</dt>
            <dd>{open.code}</dd>
          </dl>
          <div className="sect-label">Members ({open.members})</div>
          {open.memberList.length === 0 ? (
            <p className="muted sm">No member names are stored for this group.</p>
          ) : (
            <ul className="history">
              {open.memberList.map((m, i) => (
                <li key={i}>
                  {m.name} <span className="muted xs">· {m.items} items</span>
                </li>
              ))}
            </ul>
          )}
          <div className="sect-label">Basket at today&apos;s prices</div>
          {open.lines.length === 0 ? (
            <p className="muted sm">Nothing has been added yet.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {open.lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.name}</td>
                    <td>{l.qty}</td>
                    <td>{l.unitPence ? money(l.unitPence) : "—"}</td>
                    <td>{money(l.unitPence * l.qty)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="td-strong">Total</td>
                  <td>{open.items}</td>
                  <td />
                  <td className="td-strong">{money(open.valuePence)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </Modal>
      )}
    </>
  );
}
