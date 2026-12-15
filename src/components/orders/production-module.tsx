"use client";

import { useCallback, useRef, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, PageHead } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { DayPicker } from "@/components/orders/day-picker";
import { downloadCsv, query } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { esc, ordersApi, type Production, printHtml, RUN_BADGE, type RunStatus } from "@/lib/orders";

const PAGE = NAV_ITEMS.find((i) => i.slug === "production");

/** Production: what the kitchen has to make for a chosen day, added up from the paid orders due that day. */
export function ProductionModule({ initial }: { initial: Production }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const req = useRef(0);

  const load = useCallback(async (date: string) => {
    const id = ++req.current;
    setLoading(true);
    const res = await ordersApi.production(date);
    if (id !== req.current) return;
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      setLoadError(null);
    } else setLoadError(res.data.error ?? "The production plan couldn't be loaded.");
  }, []);

  const setStatus = async (status: RunStatus) => {
    if (status === data.status) return;
    setSaving(true);
    const res = await ordersApi.setRunStatus(data.date, status);
    setSaving(false);
    if (res.ok) {
      setData(res.data);
      toast(`Production marked ${res.data.statusLabel}`);
    } else toast(res.data.error ?? "That change couldn't be saved.");
  };

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv(`/api/admin/production/export${query({ date: data.date })}`, `curry-crafted-production-${data.date}.csv`);
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  const print = () => {
    const rows = data.products.map((p) => `<tr><td><span class="box"></span>${esc(p.name)}</td><td>${esc(p.categoryLabel)}</td><td>${p.direct}</td><td>${p.viaBundles}</td><td><b>${p.qty}</b></td></tr>`).join("");
    const bundles = data.bundles.map((b) => `<tr><td>${esc(b.name)}</td><td>${b.qty}</td><td>${b.orders}</td></tr>`).join("");
    const special = data.special.map((s) => `<tr><td>${esc(s.kind)}</td><td>${esc(s.name)}</td><td>${esc(s.label)}</td><td>${s.qty}</td></tr>`).join("");
    const ok = printHtml(
      `Production ${data.date}`,
      `<h1>Production summary</h1><div class="muted">${esc(data.dateLabel)} · ${esc(data.statusLabel)} · ${data.kpis.orders} orders · ${data.kpis.portions} portions</div>
       <h2>Products to make</h2><table><thead><tr><th>Product</th><th>Category</th><th>Direct</th><th>In bundles</th><th>Total</th></tr></thead><tbody>${rows || '<tr><td colspan="5">Nothing to make.</td></tr>'}</tbody></table>
       ${bundles ? `<h2>Bundles</h2><table><thead><tr><th>Bundle</th><th>Qty</th><th>Orders</th></tr></thead><tbody>${bundles}</tbody></table>` : ""}
       ${special ? `<h2>Upgrades and add-ons</h2><table><thead><tr><th>Type</th><th>Item</th><th>For</th><th>Qty</th></tr></thead><tbody>${special}</tbody></table>` : ""}`,
    );
    if (!ok) toast("Allow pop-ups for this site to print.");
  };

  const groups = data.products.reduce<Record<string, Production["products"]>>((acc, p) => {
    const key = p.categoryLabel || "Other";
    const bucket = acc[key] ?? [];
    bucket.push(p);
    acc[key] = bucket;
    return acc;
  }, {});

  return (
    <>
      <PageHead title={PAGE?.title ?? "Production"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={print}>
          <Icon name="print" size="sm" />
          Print summary
        </button>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export"}
        </button>
      </PageHead>

      <div className="card mb16">
        <div className="row wrap" style={{ padding: 14, gap: 16, justifyContent: "space-between" }}>
          <DayPicker value={data.date} days={data.days} onChange={load} />
          <div className="row wrap" style={{ gap: 6 }} role="group" aria-label="Production status">
            {data.statuses.map((s) => (
              <button key={s.value} type="button" aria-pressed={data.status === s.value} disabled={saving} className={`chip ${data.status === s.value ? "on" : ""}`} onClick={() => setStatus(s.value)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        {data.statusUpdatedBy && (
          <div className="muted xs" style={{ padding: "0 14px 12px" }}>
            Marked {data.statusLabel} by {data.statusUpdatedBy}.
          </div>
        )}
      </div>

      {loadError && (
        <div className="card mb16">
          <LoadError message={loadError} onRetry={() => load(data.date)} />
        </div>
      )}

      <div className="kpi-grid mb16" aria-busy={loading} style={{ opacity: loading ? 0.6 : 1 }}>
        <div className="kpi">
          <div className="lbl">Orders due</div>
          <div className="val">{data.kpis.orders}</div>
          <div className="sub">{data.dateLabel}</div>
        </div>
        <div className="kpi">
          <div className="lbl">Products</div>
          <div className="val">{data.kpis.products}</div>
          <div className="sub">different dishes to make</div>
        </div>
        <div className="kpi">
          <div className="lbl">Portions</div>
          <div className="val">{data.kpis.portions}</div>
          <div className="sub">including bundle dishes</div>
        </div>
        <div className="kpi">
          <div className="lbl">Status</div>
          <div className="val" style={{ fontSize: 18 }}>
            <span className={`badge ${RUN_BADGE[data.status]}`}>{data.statusLabel}</span>
          </div>
          <div className="sub">kitchen plan for this day</div>
        </div>
      </div>

      <div className="card mb16" style={{ opacity: loading ? 0.6 : 1 }}>
        <div className="card-head" style={{ padding: "14px 16px" }}>
          <h3 className="td-strong" style={{ margin: 0 }}>Products to make</h3>
          <div className="muted xs">Bundle dishes are counted dish by dish and never double-counted. Cancelled and unpaid orders are left out.</div>
        </div>
        <div className="table-wrap">
          <table className="table" style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Direct</th>
                <th>In bundles</th>
                <th>Total</th>
                <th>Orders</th>
              </tr>
            </thead>
            <tbody>
              {data.products.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="cloche" size="lg" />
                      </span>
                      <h4>Nothing to make on this day</h4>
                      <p>No paid orders are due on {data.dateLabel}. Pick a day with orders from the buttons above.</p>
                    </div>
                  </td>
                </tr>
              )}
              {Object.entries(groups).map(([label, rows]) => (
                <GroupRows key={label} label={label} rows={rows} />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dash-grid" style={{ marginTop: 0 }}>
        <div className="card" style={{ padding: 16 }}>
          <h3 className="td-strong" style={{ margin: "0 0 8px" }}>Bundles</h3>
          {data.bundles.length === 0 ? (
            <p className="muted sm">No bundles ordered for this day.</p>
          ) : (
            data.bundles.map((b) => (
              <div key={b.name} className="list-tile" style={{ flexDirection: "column", gap: 4 }}>
                <div className="row" style={{ justifyContent: "space-between", width: "100%" }}>
                  <span className="td-strong">{b.name}</span>
                  <span className="badge b-forest">
                    {b.qty} × · {b.orders} {b.orders === 1 ? "order" : "orders"}
                  </span>
                </div>
                <div className="muted xs">{b.parts.map((p) => `${p.qty} ${p.name}`).join(" · ")}</div>
              </div>
            ))
          )}
        </div>
        <div className="card" style={{ padding: 16 }}>
          <h3 className="td-strong" style={{ margin: "0 0 8px" }}>Upgrades and add-ons</h3>
          {data.special.length === 0 ? (
            <p className="muted sm">No upgrades or add-ons for this day.</p>
          ) : (
            data.special.map((s, i) => (
              <div key={i} className="list-tile" style={{ justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div className="td-strong">{s.name}</div>
                  <div className="muted xs">
                    {s.kind} · {s.label}
                  </div>
                </div>
                <span className="badge b-gold">{s.qty}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}

function GroupRows({ label, rows }: { label: string; rows: Production["products"] }) {
  return (
    <>
      <tr className="group-row">
        <td colSpan={5}>{label}</td>
      </tr>
      {rows.map((p) => (
        <tr key={p.productId}>
          <td className="td-strong">{p.name}</td>
          <td>{p.direct}</td>
          <td>{p.viaBundles}</td>
          <td>
            <span className="badge b-forest">{p.qty}</span>
          </td>
          <td className="muted sm">{p.orders}</td>
        </tr>
      ))}
    </>
  );
}
