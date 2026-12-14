"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useShell } from "./admin-shell";
import { BarChart, Donut, ListBar } from "./charts";
import { Icon, type IconName } from "./icons";
import { StatusBadge } from "./status-badge";
import { revenueCsv, type DashboardData } from "@/lib/dashboard-data";
import { hrefFor } from "@/lib/nav";

/** Icon and colour for each headline figure; anything unlisted falls back to a neutral chart icon. */
const KPI_STYLE: Record<string, { icon: IconName; tone: string }> = {
  "Total orders": { icon: "receipt", tone: "forest" },
  "New orders": { icon: "gift", tone: "gold" },
  "Pending orders": { icon: "clock", tone: "amber" },
  "Processing orders": { icon: "cloche", tone: "blue" },
  "Completed orders": { icon: "checkc", tone: "green" },
  "Total revenue": { icon: "card", tone: "green" },
  "Total customers": { icon: "users", tone: "blue" },
  "Active subscriptions": { icon: "repeat", tone: "forest" },
  "Pending enquiries": { icon: "mail", tone: "amber" },
  "Upcoming deliveries": { icon: "truck", tone: "gold" },
};

export function DashboardHome({ data }: { data: DashboardData }) {
  const router = useRouter();
  const { frozenActive, frozenUnavailable, toast, userName } = useShell();
  const kpi = (label: string) => data.kpis.find((k) => k.label === label)?.value;
  const maxDemand = Math.max(...data.demand.map((d) => d.qty), 1);

  const exportSummary = () => {
    const blob = new Blob([revenueCsv(data.revenue)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "curry-crafted-revenue-14d.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Revenue summary exported");
  };

  return (
    <>
      <section className="hero" aria-label="Welcome">
        <div>
          <div className="hero-kicker">{data.todayLabel}</div>
          <h2>
            Welcome back{userName ? <>, <em>{userName.split(" ")[0]}</em></> : null}
          </h2>
          <p>Here is how Curry Crafted is trading right now. Every figure comes live from the central database.</p>
          <div className="hero-pills">
            {[
              ["New today", kpi("New orders")],
              ["Awaiting action", kpi("Pending orders")],
              ["Deliveries next 7 days", kpi("Upcoming deliveries")],
            ].map(([label, value]) =>
              value === undefined ? null : (
                <span className="hero-pill" key={label}>
                  {label} <b>{value}</b>
                </span>
              ),
            )}
          </div>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-gold" href={hrefFor("orders")}>
            <Icon name="receipt" size="sm" />
            View orders
          </Link>
          <Link className="btn btn-hero" href={hrefFor("products")}>
            <Icon name="box" size="sm" />
            Products
          </Link>
          <button className="btn btn-hero" type="button" onClick={exportSummary}>
            <Icon name="dl" size="sm" />
            Export summary
          </button>
        </div>
      </section>

      <div className="kpi-grid" style={{ marginTop: 18 }}>
        {data.kpis.map((k) => {
          const st = KPI_STYLE[k.label] ?? { icon: "chart" as IconName, tone: "forest" };
          return (
            <div className={`kpi-card tone-${st.tone}`} key={k.label}>
              <span className="kpi-ic" aria-hidden="true">
                <Icon name={st.icon} />
              </span>
              <div>
                <div className="lbl">{k.label}</div>
                <div className="val">{k.value}</div>
                <div className="sub">{k.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="card-head">
            <div>
              <h3 className="card-title">Revenue — last 14 days</h3>
              <div className="muted xs">Daily totals from confirmed orders</div>
            </div>
            <span className={`badge ${data.revenueDelta >= 0 ? "b-green" : "b-red"}`}>
              {data.revenueDelta >= 0 ? "▲" : "▼"} {Math.abs(data.revenueDelta)}% vs previous 7 days
            </span>
          </div>
          <div className="card-body">
            <BarChart
              labels={data.revenue.map((r) => r.date.slice(8))}
              values={data.revenue.map((r) => r.sum)}
              label="Daily revenue for the last 14 days"
            />
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">Orders by status</h3>
          </div>
          <div className="card-body">
            <Donut segments={data.orderStatus} />
          </div>
        </section>
      </div>

      <div className="dash-grid3">
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">Operations overview</h3>
            <Link className="btn btn-ghost btn-xs" href={hrefFor("production")}>
              Open
            </Link>
          </div>
          <div className="card-body">
            {data.operations.map((o) => (
              <div className="list-tile" key={o.title}>
                <Icon name={o.icon} />
                <div className="grow">
                  <div className="b sm">{o.title}</div>
                  <div className="muted xs">{o.note}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">Product demand (open orders)</h3>
            <Link className="btn btn-ghost btn-xs" href={hrefFor("reports")}>
              Report
            </Link>
          </div>
          <div className="card-body">
            {data.demand.map((d) => (
              <ListBar key={d.name} label={d.name} value={d.qty} max={maxDemand} extra={d.note} />
            ))}
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">Alerts</h3>
          </div>
          <div className="card-body">
            {frozenUnavailable ? (
              <div className="warn-strip mb8">
                <Icon name="alert" size="sm" />
                <span>
                  <b>Frozen range setting unavailable</b> — the server can&apos;t be reached, so the Public Website falls back to Chilled only.
                </span>
              </div>
            ) : frozenActive ? (
              <div className="ok-strip mb8">
                <Icon name="check" size="sm" />
                <span>
                  <b>Frozen range active</b> — Chilled and Frozen products are live on the Public Website.
                </span>
              </div>
            ) : (
              <div className="info-strip mb8">
                <Icon name="lock" size="sm" />
                <span>
                  <b>Frozen range inactive</b> — the Public Website is Chilled only. Use the <b>Frozen range</b> switch in the sidebar to activate.
                </span>
              </div>
            )}
            <div className="warn-strip mb8">
              <Icon name="alert" size="sm" />
              <span>
                <b>Delivery charges &amp; thresholds</b> are sample values — awaiting client confirmation.
              </span>
            </div>
            <div className="ok-strip">
              <Icon name="check" size="sm" />
              <span>
                <b>Payments verified server-side</b> — {data.paymentsVerified} paid orders. Card payments are in demo mode until Stripe is connected.
              </span>
            </div>
          </div>
        </section>
      </div>

      <section className="card mt16">
        <div className="card-head">
          <div>
            <h3 className="card-title">Enquiry overview</h3>
            <div className="muted xs">Pending and recently updated business enquiries</div>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Channel</th>
                <th>Reference</th>
                <th>Applicant / organisation</th>
                <th>Status</th>
                <th>Received</th>
              </tr>
            </thead>
            <tbody>
              {data.enquiries.length === 0 && (
                <tr>
                  <td colSpan={5} className="muted">
                    No pending enquiries.
                  </td>
                </tr>
              )}
              {data.enquiries.map((e) => (
                <tr className="rowlink" key={e.ref} onClick={() => router.push(hrefFor(e.slug))}>
                  <td className="td-strong">
                    <Link href={hrefFor(e.slug)} onClick={(ev) => ev.stopPropagation()}>
                      {e.channel}
                    </Link>
                  </td>
                  <td>{e.ref}</td>
                  <td>{e.org}</td>
                  <td>
                    <StatusBadge status={e.status} />
                  </td>
                  <td>{e.received}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card mt16">
        <div className="card-head">
          <h3 className="card-title">Recent orders</h3>
          <Link className="btn btn-ghost btn-xs" href={hrefFor("orders")}>
            View all orders
          </Link>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Type</th>
                <th>Fulfilment</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.recentOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted">
                    No orders yet.
                  </td>
                </tr>
              )}
              {data.recentOrders.map((o) => (
                <tr className="rowlink" key={o.ref} onClick={() => router.push(hrefFor("orders"))}>
                  <td className="td-strong">
                    <Link href={hrefFor("orders")} onClick={(ev) => ev.stopPropagation()}>
                      {o.ref}
                    </Link>
                  </td>
                  <td>{o.customer}</td>
                  <td>{o.type}</td>
                  <td>{o.fulfilment}</td>
                  <td className="td-strong">{o.total}</td>
                  <td>
                    <StatusBadge status={o.payment} />
                  </td>
                  <td>
                    <StatusBadge status={o.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
