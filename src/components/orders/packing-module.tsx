"use client";

import { useCallback, useRef, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, PageHead } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { DayPicker } from "@/components/orders/day-picker";
import { NAV_ITEMS } from "@/lib/nav";
import { esc, ordersApi, type PackGroup, type PackOrder, type Packing, PACKING_BADGE, printHtml } from "@/lib/orders";

const PAGE = NAV_ITEMS.find((i) => i.slug === "packing");

function sheet(o: PackOrder): string {
  const lines = o.lines
    .map(
      (l) =>
        `<li><span class="box"></span><b>${l.qty} × ${esc(l.name)}</b>${l.variant ? ` <span class="muted">(${esc(l.variant)})</span>` : ""}${
          l.contents.length ? `<ul>${l.contents.map((c) => `<li>${c.qty} × ${esc(c.name)}${c.note ? ` <i>(${esc(c.note)})</i>` : ""}</li>`).join("")}</ul>` : ""
        }</li>`,
    )
    .join("");
  return `<div class="order"><h3>${esc(o.reference)} · ${esc(o.name)}</h3><div class="muted">${esc(o.slot)}${o.postcode ? ` · ${esc(o.postcode)}` : ""}${o.phone ? ` · ${esc(o.phone)}` : ""}</div><ul style="list-style:none;padding:0">${lines}</ul></div>`;
}

/** Packing Lists: customer-by-customer packing sheets for a day, split into Delivery and Collection. */
export function PackingModule({ initial }: { initial: Packing }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const req = useRef(0);

  const load = useCallback(async (date: string) => {
    const id = ++req.current;
    setLoading(true);
    const res = await ordersApi.packing(date);
    if (id !== req.current) return;
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      setLoadError(null);
    } else setLoadError(res.data.error ?? "The packing lists couldn't be loaded.");
  }, []);

  const mark = async (o: PackOrder, value: "awaiting" | "in_progress" | "packed") => {
    setBusy(o.reference);
    const res = await ordersApi.setPacking(o.orderId, value);
    setBusy(null);
    toast(res.ok ? `${o.reference} marked ${res.data.order.packingLabel.toLowerCase()}` : (res.data.error ?? "That change couldn't be saved."));
    await load(data.date);
  };

  const start = async (group: "delivery" | "collection") => {
    setBusy(group);
    const res = await ordersApi.startPacking(data.date, group);
    setBusy(null);
    if (res.ok) {
      setData(res.data);
      toast("Packing started");
    } else toast(res.data.error ?? "Packing couldn't be started.");
  };

  const print = (title: string, orders: PackOrder[]) => {
    if (!printHtml(`${title} ${data.date}`, `<h1>${esc(title)}</h1><div class="muted">${esc(data.dateLabel)} · ${orders.length} ${orders.length === 1 ? "order" : "orders"}</div>${orders.map(sheet).join("") || "<p>No orders.</p>"}`)) toast("Allow pop-ups for this site to print.");
  };

  return (
    <>
      <PageHead title={PAGE?.title ?? "Packing Lists"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={() => print("Packing lists", [...data.delivery.orders, ...data.collection.orders])}>
          <Icon name="print" size="sm" />
          Print all
        </button>
      </PageHead>

      <div className="card mb16">
        <div style={{ padding: 14 }}>
          <DayPicker value={data.date} days={data.days} onChange={load} />
        </div>
      </div>
      <div className="info-strip mb16">
        <Icon name="alert" size="sm" />
        <span>Starting to pack an order moves it to “Preparing”. Marking an order out for delivery or ready for collection marks it packed. Orders already dispatched or collected can no longer change packing.</span>
      </div>
      {loadError && (
        <div className="card mb16">
          <LoadError message={loadError} onRetry={() => load(data.date)} />
        </div>
      )}

      <div className="pack-cols" aria-busy={loading} style={{ opacity: loading ? 0.6 : 1 }}>
        <Column title="Delivery" icon="truck" group={data.delivery} busy={busy} onStart={() => start("delivery")} onPrint={() => print("Delivery packing lists", data.delivery.orders)} onMark={mark} />
        <Column title="Collection" icon="store" group={data.collection} busy={busy} onStart={() => start("collection")} onPrint={() => print("Collection packing lists", data.collection.orders)} onMark={mark} />
      </div>
    </>
  );
}

function Column({ title, icon, group, busy, onStart, onPrint, onMark }: { title: string; icon: "truck" | "store"; group: PackGroup; busy: string | null; onStart: () => void; onPrint: () => void; onMark: (o: PackOrder, v: "awaiting" | "in_progress" | "packed") => void }) {
  return (
    <section className="card" style={{ minWidth: 0 }}>
      <div className="row" style={{ padding: "14px 16px", justifyContent: "space-between", flexWrap: "wrap", gap: 8, borderBottom: "1px solid var(--line2)" }}>
        <div>
          <h3 className="td-strong row" style={{ margin: 0, gap: 6 }}>
            <Icon name={icon} size="sm" />
            {title}
          </h3>
          <div className="muted xs">
            {group.count} {group.count === 1 ? "order" : "orders"} · {group.awaiting} awaiting · {group.inProgress} packing · {group.packed} packed
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn btn-ghost btn-xs" onClick={onPrint} disabled={group.count === 0}>
            <Icon name="print" size="sm" />
            Print list
          </button>
          <button type="button" className="btn btn-primary btn-xs" onClick={onStart} disabled={group.awaiting === 0 || busy === title.toLowerCase()}>
            Start packing
          </button>
        </div>
      </div>
      {group.orders.length === 0 && (
        <div className="empty" style={{ padding: "32px 20px" }}>
          <h4>No {title.toLowerCase()} orders</h4>
          <p>Nothing to pack for this day.</p>
        </div>
      )}
      {group.orders.map((o) => (
        <div key={`${o.orderId}-${o.leg}`} className="pack-order">
          <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 8, flexWrap: "wrap" }}>
            <div>
              <div className="td-strong">
                {o.reference} · {o.name}
              </div>
              <div className="muted xs">
                {o.slot}
                {o.postcode ? ` · ${o.postcode}` : ""} · {o.units} {o.units === 1 ? "item" : "items"}
                {o.leg === "frozen" ? " · frozen dispatch" : ""}
              </div>
            </div>
            <span className={`badge ${PACKING_BADGE[o.packingStatus]}`}>{o.packingLabel}</span>
          </div>
          <ul className="contents-list" style={{ marginTop: 6 }}>
            {o.lines.map((l, i) => (
              <li key={i}>
                <b>
                  {l.qty} × {l.name}
                </b>
                {l.variant ? <span className="muted"> ({l.variant})</span> : null}
                {l.contents.length > 0 && (
                  <ul>
                    {l.contents.map((c, j) => (
                      <li key={j}>
                        {c.qty} × {c.name}
                        {c.note ? <span className="badge b-gold"> {c.note}</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: "wrap" }}>
            {o.canPack ? (
              <>
                {o.packingStatus !== "in_progress" && (
                  <button type="button" className="btn btn-ghost btn-xs" disabled={busy === o.reference} onClick={() => onMark(o, "in_progress")}>
                    Start packing
                  </button>
                )}
                {o.packingStatus !== "packed" && (
                  <button type="button" className="btn btn-primary btn-xs" disabled={busy === o.reference} onClick={() => onMark(o, "packed")}>
                    <Icon name="check" size="sm" />
                    Mark packed
                  </button>
                )}
                {o.packingStatus !== "awaiting" && (
                  <button type="button" className="btn btn-ghost btn-xs" disabled={busy === o.reference} onClick={() => onMark(o, "awaiting")}>
                    Undo
                  </button>
                )}
              </>
            ) : (
              <span className="muted xs">{o.statusLabel}</span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
