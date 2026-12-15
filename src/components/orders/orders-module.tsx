"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, Modal, PageHead, Pager } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { type ConfirmRequest, ConfirmDialog } from "@/components/products/confirm-dialog";
import { dayLabel, downloadCsv, stamp } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { NO_ORDER_FILTERS, ORDER_BADGE, type OrderDetail, type OrdersBase, type OrderFilters, type OrderList, type OrderRow, orderQuery, ordersApi, PACKING_BADGE, PAYMENT_BADGE } from "@/lib/orders";
import { money } from "@/lib/products";

const DATES = [
  { value: "all", label: "All dates" },
  { value: "today", label: "Today" },
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
];

/** All Orders: search and filter every order, move it through the workflow, cancel it, and export the list. */
export function OrdersModule({ initial, base = "orders" }: { initial: OrderList; base?: OrdersBase }) {
  const guest = base === "guest-orders";
  const PAGE = NAV_ITEMS.find((i) => i.slug === base);
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [filters, setFilters] = useState<OrderFilters>(NO_ORDER_FILTERS);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState<OrderDetail | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [cancelling, setCancelling] = useState<OrderRow | OrderDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const first = useRef(true);
  const req = useRef(0);

  const reload = useCallback(async (f: OrderFilters) => {
    const id = ++req.current;
    setLoading(true);
    const res = await ordersApi.list(f, base);
    if (id !== req.current) return;
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      setLoadError(null);
      if (res.data.page !== f.page) setFilters((cur) => ({ ...cur, page: res.data.page }));
    } else setLoadError(res.data.error ?? "The orders couldn't be loaded.");
  }, [base]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => reload(filters), filters.q ? 250 : 0);
    return () => clearTimeout(t);
  }, [filters, reload]);

  const view = async (o: OrderRow) => {
    setOpening(o.id);
    const res = await ordersApi.get(o.id, base);
    setOpening(null);
    if (res.ok) setOpen(res.data.order);
    else toast(res.data.error ?? "The order couldn't be opened.");
  };

  const advance = (o: OrderRow | OrderDetail) =>
    setConfirm({
      title: `${o.nextLabel}?`,
      body: (
        <>
          Order <b>{o.reference}</b> for {o.customer.name} moves forward one step. Customers with an account are notified where it applies.
        </>
      ),
      okLabel: o.nextLabel ?? "Continue",
      danger: false,
      run: async () => {
        setBusy(true);
        const res = await ordersApi.advance(o.id);
        setBusy(false);
        setConfirm(null);
        if (res.ok) {
          toast(`${o.reference} is now ${res.data.order.statusLabel}`);
          if (open?.id === o.id) setOpen(res.data.order);
        } else toast(res.data.error ?? "That change couldn't be saved.");
        await reload(filters);
      },
    });

  const doCancel = async (o: OrderRow | OrderDetail, note: string) => {
    setBusy(true);
    const res = await ordersApi.cancel(o.id, note);
    setBusy(false);
    if (res.ok) {
      setCancelling(null);
      toast(`${o.reference} cancelled`);
      if (open?.id === o.id) setOpen(res.data.order);
    } else toast(res.data.error ?? "That order couldn't be cancelled.");
    await reload(filters);
  };

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/${base}/export${orderQuery({ ...filters, page: 1 })}`, guest ? "curry-crafted-guest-orders.csv" : "curry-crafted-orders.csv");
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  const set = (patch: Partial<OrderFilters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  return (
    <>
      <PageHead title={PAGE?.title ?? "All Orders"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </PageHead>

      <div className="card">
        <div className="filters">
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder={guest ? "Search reference, name, email or phone…" : "Search reference, name, email, postcode or phone…"} aria-label="Search orders" />
          </div>
          <select className="select" aria-label="Status" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="all">All statuses</option>
            {data.statuses.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Payment" value={filters.payment} onChange={(e) => set({ payment: e.target.value })}>
            <option value="all">All payments</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
            <option value="failed">Failed</option>
          </select>
          {!guest && (
          <select className="select" aria-label="Fulfilment" value={filters.fulfilment} onChange={(e) => set({ fulfilment: e.target.value })}>
            <option value="all">Delivery &amp; collection</option>
            <option value="delivery">Delivery</option>
            <option value="collection">Collection</option>
          </select>
          )}
          {!guest && (
          <select className="select" aria-label="Date" value={DATES.some((d) => d.value === filters.date) ? filters.date : "custom"} onChange={(e) => set({ date: e.target.value })}>
            {DATES.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
            {!DATES.some((d) => d.value === filters.date) && <option value="custom">{dayLabel(filters.date)}</option>}
          </select>
          )}
        </div>
        {loadError && <LoadError message={loadError} onRetry={() => reload(filters)} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table table-tight" style={{ minWidth: 980, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Date &amp; slot</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Packing</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.length === 0 && (
                <tr>
                  <td colSpan={9}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="receipt" size="lg" />
                      </span>
                      <h4>{JSON.stringify(filters) === JSON.stringify(NO_ORDER_FILTERS) ? "No orders yet" : "No orders match"}</h4>
                      <p>{JSON.stringify(filters) === JSON.stringify(NO_ORDER_FILTERS) ? "Orders appear here as soon as customers check out." : "Try a different search or filter."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.orders.map((o) => (
                <tr key={o.id}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <div className="td-strong">{o.reference}</div>
                    <div className="muted xs">{stamp(o.createdAt)}</div>
                  </td>
                  <td>
                    <div>
                      {o.customer.name} {o.customer.guest && <span className="badge b-gray">Guest</span>}
                    </div>
                    <div className="muted xs cell-clip" title={o.customer.email}>{o.customer.email}</div>
                  </td>
                  <td className="sm" style={{ whiteSpace: "nowrap" }}>
                    <div>
                      {dayLabel(o.date)} · {o.fulfilment === "collection" ? "Collection" : "Delivery"}
                    </div>
                    <div className="muted xs">{o.slot ? o.slot.replace(/^[^,]*,\s*/, "") : "—"}</div>
                  </td>
                  <td>{o.items}</td>
                  <td className="td-strong">{money(o.totalPence)}</td>
                  <td>
                    <span className={`badge ${ORDER_BADGE[o.status] ?? "b-gray"}`}>{o.statusLabel}</span>
                  </td>
                  <td>
                    <span className={`badge ${PAYMENT_BADGE[o.payment] ?? "b-gray"}`}>{o.paymentLabel}</span>
                  </td>
                  <td>
                    {o.payment === "paid" && o.status !== "cancelled" ? <span className={`badge ${PACKING_BADGE[o.packingStatus]}`}>{o.packingLabel}</span> : <span className="muted xs">—</span>}
                  </td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: "nowrap", whiteSpace: "nowrap" }}>
                      <button type="button" className="btn btn-ghost btn-xs" disabled={opening === o.id} onClick={() => view(o)}>
                        <Icon name="eye" size="sm" />
                        Open
                      </button>
                      {o.nextLabel && (
                        <button type="button" className="btn btn-primary btn-xs" onClick={() => advance(o)}>
                          {o.nextLabel}
                        </button>
                      )}
                      {o.canCancel && (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => setCancelling(o)}>
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "order" : "orders"}{data.todaysOrders !== undefined ? ` · ${data.todaysOrders} due today` : ""}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters({ ...filters, page: p })} />
        </div>
      </div>

      {open && <OrderDialog order={open} onClose={() => setOpen(null)} onAdvance={() => advance(open)} onCancel={() => setCancelling(open)} />}
      {cancelling && <CancelDialog order={cancelling} busy={busy} onClose={() => setCancelling(null)} onConfirm={(note) => doCancel(cancelling, note)} />}
      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}

function CancelDialog({ order, busy, onClose, onConfirm }: { order: OrderRow | OrderDetail; busy: boolean; onClose: () => void; onConfirm: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <Modal
      title={`Cancel order ${order.reference}?`}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Keep order
          </button>
          <button type="button" className="btn btn-danger" onClick={() => onConfirm(note.trim())} disabled={busy}>
            {busy ? "Cancelling…" : "Cancel order"}
          </button>
        </>
      }
    >
      <p className="sm" style={{ marginBottom: 12 }}>
        Stock for this order is put back. {order.payment === "paid" ? "The customer has paid: cancelling does not refund them. Ask Finance to refund the payment." : "No payment was taken."}
      </p>
      <div className="field">
        <label className="label" htmlFor="cancel-note">Reason (kept in the order history)</label>
        <textarea id="cancel-note" className="input" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
      </div>
    </Modal>
  );
}

const ACTION_TEXT: Record<string, string> = { "orders.status": "Status changed", "orders.packing": "Packing updated", "orders.cancel": "Order cancelled" };

function OrderDialog({ order: o, onClose, onAdvance, onCancel }: { order: OrderDetail; onClose: () => void; onAdvance: () => void; onCancel: () => void }) {
  return (
    <Modal
      wide
      title={`Order ${o.reference}`}
      onClose={onClose}
      footer={
        <>
          {o.canCancel && (
            <button type="button" className="btn btn-ghost" onClick={onCancel}>
              Cancel order
            </button>
          )}
          {o.nextLabel && (
            <button type="button" className="btn btn-primary" onClick={onAdvance}>
              {o.nextLabel}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
        <span className={`badge ${ORDER_BADGE[o.status] ?? "b-gray"}`}>{o.statusLabel}</span>
        <span className={`badge ${PAYMENT_BADGE[o.payment] ?? "b-gray"}`}>{o.paymentLabel}</span>
        {o.payment === "paid" && o.status !== "cancelled" && <span className={`badge ${PACKING_BADGE[o.packingStatus]}`}>Packing: {o.packingLabel}</span>}
        {o.customer.guest && <span className="badge b-gray">Guest checkout</span>}
      </div>

      <div className="two-col">
        <div>
          <div className="sect-label">Customer</div>
          <dl className="detail-list">
            <dt>Name</dt>
            <dd>{o.customer.name}</dd>
            <dt>Email</dt>
            <dd>{o.customer.email}</dd>
            <dt>Phone</dt>
            <dd>{o.phone || "—"}</dd>
            <dt>Placed</dt>
            <dd>{stamp(o.createdAt)}</dd>
          </dl>
        </div>
        <div>
          <div className="sect-label">{o.fulfilment === "collection" ? "Collection" : "Delivery"}</div>
          <dl className="detail-list">
            <dt>When</dt>
            <dd>
              {dayLabel(o.date)} · {o.slot ? o.slot.replace(/^[^,]*,\s*/, "") : "—"}
            </dd>
            {o.fulfilment === "delivery" && (
              <>
                <dt>Address</dt>
                <dd>{[o.address.line1, o.address.line2, o.address.city, o.address.postcode].filter(Boolean).join(", ") || "—"}</dd>
              </>
            )}
            {o.frozenDispatchDate && (
              <>
                <dt>Frozen</dt>
                <dd>
                  Dispatched {dayLabel(o.frozenDispatchDate)}
                  {o.frozenEstimate ? ` · ${o.frozenEstimate}` : ""}
                </dd>
              </>
            )}
          </dl>
        </div>
      </div>

      <div className="sect-label">Items</div>
      <div className="table-wrap">
        <table className="table" style={{ minWidth: 520 }}>
          <thead>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th>Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {o.lines.map((l, i) => (
              <tr key={i}>
                <td>
                  <div className="td-strong">{l.name}</div>
                  {l.variant && <div className="muted xs">{l.variant}</div>}
                  {l.contents.length > 0 && (
                    <ul className="contents-list">
                      {l.contents.map((c, j) => (
                        <li key={j}>
                          {c.qty} × {c.name}
                          {c.surchargePence ? <span className="badge b-gold"> Upgrade +{money(c.surchargePence)}</span> : null}
                          {c.addon ? <span className="badge b-blue"> {c.addon}</span> : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td>{l.quantity}</td>
                <td>{money(l.unitPence)}</td>
                <td>{money(l.totalPence)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="detail-list totals">
        <dt>Subtotal</dt>
        <dd>{money(o.pricing.subtotalPence)}</dd>
        {o.pricing.discountPence > 0 && (
          <>
            <dt>Promo {o.pricing.promoCode ?? ""}</dt>
            <dd>−{money(o.pricing.discountPence)}</dd>
          </>
        )}
        {o.pricing.rewardDiscountPence > 0 && (
          <>
            <dt>Reward points</dt>
            <dd>−{money(o.pricing.rewardDiscountPence)}</dd>
          </>
        )}
        {o.pricing.chilledDeliveryPence > 0 && (
          <>
            <dt>Chilled delivery</dt>
            <dd>{money(o.pricing.chilledDeliveryPence)}</dd>
          </>
        )}
        {o.pricing.frozenDeliveryPence > 0 && (
          <>
            <dt>Frozen delivery</dt>
            <dd>{money(o.pricing.frozenDeliveryPence)}</dd>
          </>
        )}
        <dt className="td-strong">Total</dt>
        <dd className="td-strong">{money(o.pricing.totalPence)}</dd>
      </dl>

      {o.history.length > 0 && (
        <>
          <div className="sect-label">History</div>
          <ul className="history">
            {o.history.map((h, i) => (
              <li key={i}>
                <span className="td-strong">{ACTION_TEXT[h.action] ?? h.action}</span>
                {typeof h.detail.to === "string" && <span> → {String(h.detail.to).replace("_", " ")}</span>}
                {typeof h.detail.note === "string" && h.detail.note && <span className="muted"> · “{h.detail.note}”</span>}
                <div className="muted xs">
                  {h.by} · {stamp(h.at)}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}
