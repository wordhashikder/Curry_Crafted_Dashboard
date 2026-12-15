"use client";

import { useCallback, useEffect, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { BarChart, Donut, ListBar } from "@/components/charts";
import { PageHead } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { dayLabel, downloadCsv, query } from "@/lib/download";
import { financeApi, type OperationsReport, type ProductReport, type ReportKind, type SalesReport } from "@/lib/finance";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";

const PAGE = NAV_ITEMS.find((i) => i.slug === "reports");
const SECTIONS: { kind: ReportKind; label: string; icon: "chart" | "cloche" | "truck" }[] = [
  { kind: "sales", label: "Sales", icon: "chart" },
  { kind: "products", label: "Production", icon: "cloche" },
  { kind: "operations", label: "Operational", icon: "truck" },
];
type Reports = { sales?: SalesReport; products?: ProductReport; operations?: OperationsReport };
type Denied = Partial<Record<ReportKind, string>>;

/** Reports: sales, production and operational figures computed from real orders. Each section follows the staff member's access. */
export function ReportsModule({ initial, allowed }: { initial: Reports; allowed: ReportKind[] }) {
  const { toast } = useShell();
  const [kind, setKind] = useState<ReportKind>(allowed[0] ?? "sales");
  const [days, setDays] = useState(30);
  const [reports, setReports] = useState<Reports>(initial);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Denied>({});
  const [exporting, setExporting] = useState(false);

  const fetchKind = useCallback(async (k: ReportKind, d: number) => {
    setLoading(true);
    const res = await financeApi.report<SalesReport & ProductReport & OperationsReport>(k, d);
    setLoading(false);
    if (res.ok) {
      setReports((r) => ({ ...r, [k]: res.data }));
      setErrors((e) => ({ ...e, [k]: undefined }));
    } else setErrors((e) => ({ ...e, [k]: res.data.error ?? "This report couldn't be loaded." }));
  }, []);

  useEffect(() => {
    const have = reports[kind];
    if (!have || have.days !== days) void fetchKind(kind, days);
  }, [kind, days, fetchKind, reports]);

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/reports/${kind}/export${query({ days })}`, `curry-crafted-${kind}-report.csv`);
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  const periods = reports[kind]?.periods ?? [7, 14, 30, 90];
  const current = reports[kind];

  return (
    <>
      <PageHead title={PAGE?.title ?? "Reports"} sub={PAGE?.sub}>
        <select className="select" aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {periods.map((p) => (
            <option key={p} value={p}>
              Last {p} days
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting || !current}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </PageHead>

      <div className="row wrap mb16" style={{ gap: 8 }} role="tablist" aria-label="Report sections">
        {SECTIONS.filter((s) => allowed.includes(s.kind)).map((s) => (
          <button key={s.kind} type="button" role="tab" aria-selected={kind === s.kind} className={`chip chip-tab ${kind === s.kind ? "on" : ""}`} onClick={() => setKind(s.kind)}>
            <Icon name={s.icon} size="sm" /> {s.label}
          </button>
        ))}
      </div>

      {errors[kind] && (
        <div className="warn-strip mb16" role="alert">
          <Icon name="alert" size="sm" />
          <span>
            {errors[kind]}{" "}
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => fetchKind(kind, days)}>
              Retry
            </button>
          </span>
        </div>
      )}

      {!current && !errors[kind] && <p className="muted">Loading the report…</p>}
      <div aria-busy={loading} style={{ opacity: loading ? 0.6 : 1 }}>
        {kind === "sales" && reports.sales && <Sales r={reports.sales} />}
        {kind === "products" && reports.products && <Production r={reports.products} />}
        {kind === "operations" && reports.operations && <Operations r={reports.operations} />}
      </div>
    </>
  );
}

function Range({ from, to }: { from: string; to: string }) {
  return (
    <p className="muted sm" style={{ marginTop: 0 }}>
      {dayLabel(from)} to {dayLabel(to)} · paid orders that weren't cancelled
    </p>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="kpi">
      <div className="lbl">{label}</div>
      <div className="val">{value}</div>
      <div className="sub">{sub}</div>
    </div>
  );
}

function Sales({ r }: { r: SalesReport }) {
  const k = r.kpis;
  return (
    <>
      <Range from={r.from} to={r.to} />
      <div className="kpi-grid kpi-five mb16">
        <Kpi label="Revenue" value={money(k.revenuePence)} sub={`${k.orders} ${k.orders === 1 ? "order" : "orders"}`} />
        <Kpi label="Average order" value={money(k.averageOrderPence)} sub="revenue ÷ orders" />
        <Kpi label="Refunds" value={money(k.refundedPence)} sub="returned to customers" />
        <Kpi label="Net revenue" value={money(k.netRevenuePence)} sub="after refunds" />
        <Kpi label="Discounts given" value={money(k.discountPence)} sub="codes and points" />
      </div>
      <div className="card mb16">
        <div className="card-head">
          <div className="card-title">Daily revenue (last 14 days)</div>
        </div>
        <div style={{ padding: "6px 16px 14px" }}>
          <BarChart labels={r.daily.map((d) => dayLabel(d.date).split(" ").slice(1).join(" "))} values={r.daily.map((d) => d.revenuePence / 100)} label="Revenue per day for the last 14 days" />
        </div>
      </div>
      <div className="card">
        <div className="card-head">
          <div className="card-title">Weekly summary (last 8 weeks)</div>
        </div>
        <div className="table-wrap">
          <table className="table table-tight">
            <thead>
              <tr>
                <th>Week starting</th>
                <th>Orders</th>
                <th>Revenue</th>
                <th>Average order</th>
                <th>Refunds</th>
                <th>Discounts</th>
              </tr>
            </thead>
            <tbody>
              {r.weekly.map((w) => (
                <tr key={w.weekStart}>
                  <td className="td-strong">{dayLabel(w.weekStart)}</td>
                  <td>{w.orders}</td>
                  <td>{money(w.revenuePence)}</td>
                  <td>{money(w.averagePence)}</td>
                  <td>{money(w.refundedPence)}</td>
                  <td>{money(w.discountPence)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function Production({ r }: { r: ProductReport }) {
  const top = r.topProducts;
  const max = Math.max(...top.map((p) => p.units), 1);
  return (
    <>
      <Range from={r.from} to={r.to} />
      <div className="kpi-grid mb16">
        <Kpi label="Portions sold" value={r.totals.units.toLocaleString("en-GB")} sub="units across all orders" />
        <Kpi label="Different products" value={String(r.totals.products)} sub="sold in this period" />
        <Kpi label="Bundles sold" value={String(r.totals.bundlesSold)} sub="bundle orders" />
      </div>
      <div className="two-col mb16" style={{ gap: 16, alignItems: "start" }}>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Best-selling products</div>
          </div>
          <div style={{ padding: "4px 18px 14px" }}>
            {top.length === 0 ? <p className="muted">No sales in this period.</p> : top.slice(0, 10).map((p) => <ListBar key={p.name} label={p.name} value={p.units} max={max} extra={`${p.units} sold · ${money(p.revenuePence)}`} />)}
          </div>
        </div>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Units by category</div>
          </div>
          <div style={{ padding: "4px 18px 14px" }}>
            {r.categories.length === 0 ? <p className="muted">No sales in this period.</p> : <Donut segments={r.categories.map((c) => ({ label: c.name, value: c.units }))} unit={["portion", "portions"]} title="Portions by category" />}
          </div>
        </div>
      </div>
      <div className="two-col two-col-fit" style={{ gap: 16, alignItems: "start" }}>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Bundles</div>
          </div>
          {r.bundles.length === 0 ? (
            <p className="muted" style={{ padding: "0 18px 16px" }}>
              No bundles sold in this period.
            </p>
          ) : (
            <table className="table table-tight">
              <tbody>
                {r.bundles.map((b) => (
                  <tr key={b.name}>
                    <td className="td-strong">{b.name}</td>
                    <td>{b.units} sold</td>
                    <td>{money(b.revenuePence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Meal plan subscriptions</div>
          </div>
          {r.mealPlans.length === 0 ? (
            <p className="muted" style={{ padding: "0 18px 16px" }}>
              No meal plans yet.
            </p>
          ) : (
            <table className="table table-tight">
              <thead>
                <tr>
                  <th>Plan</th>
                  <th>Active</th>
                  <th>Paused</th>
                  <th>Cancelled</th>
                  <th>Active value</th>
                </tr>
              </thead>
              <tbody>
                {r.mealPlans.map((m) => (
                  <tr key={m.name}>
                    <td className="td-strong">{m.name}</td>
                    <td>{m.active}</td>
                    <td>{m.paused}</td>
                    <td>{m.cancelled}</td>
                    <td>{money(m.activeValuePence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

function Operations({ r }: { r: OperationsReport }) {
  const p = r.production;
  const slotMax = Math.max(...r.slots.map((s) => s.orders), 1);
  return (
    <>
      <Range from={r.from} to={r.to} />
      <div className="kpi-grid mb16">
        <Kpi label="Orders to pack" value={String(p.ordersToPack)} sub={`${p.awaiting} waiting · ${p.inProgress} in progress · ${p.packed} packed`} />
        <Kpi label="Portions to make" value={String(p.unitsOpen)} sub={`${p.distinctProducts} different products`} />
        <Kpi label="Completed orders" value={String(r.completed)} sub="delivered or collected" />
      </div>
      <div className="two-col mb16" style={{ gap: 16, alignItems: "start" }}>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Orders by status</div>
          </div>
          <div style={{ padding: "4px 18px 14px" }}>{r.statuses.length === 0 ? <p className="muted">No orders in this period.</p> : <Donut segments={r.statuses.map((s) => ({ label: s.label, value: s.orders }))} />}</div>
        </div>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Delivery and collection</div>
          </div>
          {r.fulfilment.length === 0 ? (
            <p className="muted" style={{ padding: "0 18px 16px" }}>
              No orders in this period.
            </p>
          ) : (
            <table className="table table-tight">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Orders</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {r.fulfilment.map((f) => (
                  <tr key={f.type}>
                    <td className="td-strong">{f.label}</td>
                    <td>{f.orders}</td>
                    <td>{money(f.revenuePence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <div className="two-col two-col-fit" style={{ gap: 16, alignItems: "start" }}>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Busiest time slots</div>
          </div>
          <div style={{ padding: "4px 18px 14px" }}>
            {r.slots.length === 0 ? <p className="muted">No slots booked in this period.</p> : r.slots.slice(0, 8).map((s) => <ListBar key={`${s.type}-${s.label}`} label={`${s.label} (${s.type})`} value={s.orders} max={slotMax} extra={`${s.orders} ${s.orders === 1 ? "order" : "orders"}`} />)}
          </div>
        </div>
        <div className="card">
          <div className="card-head">
            <div className="card-title">Collection points</div>
          </div>
          {r.collectionLocations.length === 0 ? (
            <p className="muted" style={{ padding: "0 18px 16px" }}>
              No collection orders in this period.
            </p>
          ) : (
            <table className="table table-tight">
              <tbody>
                {r.collectionLocations.map((c) => (
                  <tr key={c.name}>
                    <td className="td-strong">{c.name}</td>
                    <td>{c.orders} orders</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
