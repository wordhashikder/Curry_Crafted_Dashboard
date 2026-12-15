"use client";

import { useCallback, useRef, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { type ConfirmRequest, ConfirmDialog } from "@/components/products/confirm-dialog";
import { DayPicker } from "@/components/orders/day-picker";
import { downloadCsv, query } from "@/lib/download";
import { type DeliveryOps, type DeliveryStop, esc, ORDER_BADGE, ordersApi, PACKING_BADGE, printHtml } from "@/lib/orders";

/** Daily delivery operations: the stops for a day grouped by time slot, slot capacity, manifest print and CSV export. */
export function DeliveryOperations({ initial }: { initial: DeliveryOps }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const req = useRef(0);

  const load = useCallback(async (date: string) => {
    const id = ++req.current;
    setLoading(true);
    const res = await ordersApi.deliveryOps(date);
    if (id !== req.current) return;
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      setLoadError(null);
    } else setLoadError(res.data.error ?? "The delivery list couldn't be loaded.");
  }, []);

  const advance = (s: DeliveryStop) =>
    setConfirm({
      title: `${s.nextLabel}?`,
      body: (
        <>
          Order <b>{s.reference}</b> for {s.name} moves forward one step.
        </>
      ),
      okLabel: s.nextLabel ?? "Continue",
      danger: false,
      run: async () => {
        setBusy(true);
        const res = await ordersApi.advance(s.orderId);
        setBusy(false);
        setConfirm(null);
        toast(res.ok ? `${s.reference} is now ${res.data.order.statusLabel}` : (res.data.error ?? "That change couldn't be saved."));
        await load(data.date);
      },
    });

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/delivery/operations/export${query({ date: data.date })}`, `curry-crafted-delivery-list-${data.date}.csv`);
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  const print = () => {
    const rows = [...data.stops, ...data.frozen].map((s) => `<tr><td><span class="box"></span>${esc(s.slot)}</td><td>${esc(s.reference)}</td><td>${esc(s.name)}<br><span class="muted">${esc(s.phone)}</span></td><td>${esc(s.address)}<br><b>${esc(s.postcode)}</b></td><td>${s.units}</td></tr>`).join("");
    if (!printHtml(`Delivery manifest ${data.date}`, `<h1>Delivery manifest</h1><div class="muted">${esc(data.dateLabel)} · ${data.kpis.stops} stops</div><table><thead><tr><th>Slot</th><th>Order</th><th>Customer</th><th>Address</th><th>Items</th></tr></thead><tbody>${rows || '<tr><td colspan="5">No deliveries.</td></tr>'}</tbody></table>`)) toast("Allow pop-ups for this site to print.");
  };

  const bySlot = data.slots.map((slot) => ({ slot, stops: data.stops.filter((s) => s.slotId === slot.id) }));
  // An order can hold a time slot that has since been removed from the settings; it must still appear on the manifest.
  const otherSlot = data.stops.filter((s) => !data.slots.some((slot) => slot.id === s.slotId));

  return (
    <>
      <div className="card mb16">
        <div className="row wrap" style={{ padding: 14, gap: 12, justifyContent: "space-between" }}>
          <DayPicker value={data.date} days={data.days} onChange={load} />
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={print}>
              <Icon name="print" size="sm" />
              Print manifest
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={exportCsv} disabled={exporting}>
              <Icon name="dl" size="sm" />
              {exporting ? "Exporting…" : "Export delivery list"}
            </button>
          </div>
        </div>
      </div>
      {loadError && (
        <div className="card mb16">
          <LoadError message={loadError} onRetry={() => load(data.date)} />
        </div>
      )}
      {!data.isDeliveryDay && data.kpis.stops === 0 && (
        <div className="info-strip mb16">
          <Icon name="alert" size="sm" />
          <span>{data.dateLabel} is not one of your delivery days, so no chilled deliveries are scheduled.</span>
        </div>
      )}

      <div className="kpi-grid mb16" aria-busy={loading} style={{ opacity: loading ? 0.6 : 1 }}>
        <div className="kpi">
          <div className="lbl">Delivery stops</div>
          <div className="val">{data.kpis.stops}</div>
          <div className="sub">{data.dateLabel}</div>
        </div>
        <div className="kpi">
          <div className="lbl">To dispatch</div>
          <div className="val">{data.kpis.toDispatch}</div>
          <div className="sub">confirmed or preparing</div>
        </div>
        <div className="kpi">
          <div className="lbl">Out for delivery</div>
          <div className="val">{data.kpis.outForDelivery}</div>
          <div className="sub">{data.kpis.delivered} delivered</div>
        </div>
        <div className="kpi">
          <div className="lbl">Also today</div>
          <div className="val">{data.kpis.collections}</div>
          <div className="sub">collections · {data.kpis.frozenDispatches} frozen dispatches</div>
        </div>
      </div>

      <div className="card mb16" style={{ padding: 16 }}>
        <h3 className="td-strong" style={{ margin: "0 0 10px" }}>Time slot capacity</h3>
        <div className="slot-bars">
          {data.slots.map((s) => {
            const pct = s.capacity ? Math.min(100, Math.round((s.orders / s.capacity) * 100)) : 0;
            return (
              <div key={s.id} className="slot-bar">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span className="sm td-strong">{s.label}</span>
                  <span className="muted xs">
                    {s.orders} / {s.capacity}
                  </span>
                </div>
                <div className="bar-bg" role="img" aria-label={`${s.label}: ${s.orders} of ${s.capacity} orders`}>
                  <div className="bar-fill" style={{ width: `${pct}%`, background: pct >= 100 ? "var(--red)" : undefined }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {data.kpis.stops === 0 && data.frozen.length === 0 ? (
        <div className="card">
          <div className="empty">
            <span className="em-ic">
              <Icon name="truck" size="lg" />
            </span>
            <h4>No deliveries on this day</h4>
            <p>No paid delivery orders are due on {data.dateLabel}. Pick a day with orders from the buttons above.</p>
          </div>
        </div>
      ) : (
        <>
          {bySlot.map(({ slot, stops }) => (
            <StopTable key={slot.id} title={slot.label} stops={stops} onAdvance={advance} />
          ))}
          <StopTable title="Other time slots" stops={otherSlot} onAdvance={advance} />
          {data.frozen.length > 0 && <StopTable title="Frozen dispatches" stops={data.frozen} onAdvance={advance} />}
        </>
      )}
      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}

function StopTable({ title, stops, onAdvance }: { title: string; stops: DeliveryStop[]; onAdvance: (s: DeliveryStop) => void }) {
  if (stops.length === 0) return null;
  return (
    <div className="card mb16">
      <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--line2)" }}>
        <span className="td-strong">{title}</span> <span className="muted xs">· {stops.length} {stops.length === 1 ? "stop" : "stops"}</span>
      </div>
      <div className="table-wrap">
        <table className="table" style={{ minWidth: 760 }}>
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Address</th>
              <th>Items</th>
              <th>Packing</th>
              <th>Status</th>
              <th style={{ width: "1%" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {stops.map((s) => (
              <tr key={`${s.orderId}-${s.leg}`}>
                <td className="td-strong">{s.reference}</td>
                <td>
                  <div>{s.name}</div>
                  <div className="muted xs">{s.phone}</div>
                </td>
                <td className="sm">
                  {s.address}
                  <div className="td-strong">{s.postcode}</div>
                </td>
                <td>{s.units}</td>
                <td>
                  <span className={`badge ${PACKING_BADGE[s.packingStatus]}`}>{s.packingLabel}</span>
                </td>
                <td>
                  <span className={`badge ${ORDER_BADGE[s.status] ?? "b-gray"}`}>{s.statusLabel}</span>
                </td>
                <td>
                  {s.nextLabel ? (
                    <button type="button" className="btn btn-primary btn-xs" onClick={() => onAdvance(s)}>
                      {s.nextLabel}
                    </button>
                  ) : (
                    <span className="muted xs">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
