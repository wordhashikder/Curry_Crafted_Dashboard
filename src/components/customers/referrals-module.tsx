"use client";

import { useCallback, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, PageHead, Pager } from "@/components/common/modal";
import { useRemoteList } from "@/components/common/use-list";
import { Icon } from "@/components/icons";
import { customersApi, type ReferralList, REFERRAL_BADGE, type RewardRules } from "@/lib/customers";
import { downloadCsv, stamp } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";
import { RulesDialog } from "./rules-dialog";

const PAGE = NAV_ITEMS.find((i) => i.slug === "referrals");
type Filters = { q: string; page: number };

/** Referrals: customer referral codes, how often each was used, and the rewards that were released. */
export function ReferralsModule({ initial }: { initial: ReferralList }) {
  const { toast } = useShell();
  const [filters, setFilters] = useState<Filters>({ q: "", page: 1 });
  const load = useCallback((f: Filters) => customersApi.referrals(f.q, f.page), []);
  const { data, setData, loading, error, reload } = useRemoteList(initial, load, filters, setFilters, "Referrals couldn't be loaded.");
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const ref = data.rules.referral;

  const exportCsv = async () => {
    setExporting(true);
    const res = await downloadCsv("/api/admin/referrals/export", "curry-crafted-referrals.csv");
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  };

  return (
    <>
      <PageHead title={PAGE?.title ?? "Referrals"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={exporting}>
          <Icon name="dl" size="sm" />
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setEditing(true)}>
          <Icon name="gear" size="sm" />
          Configure rewards
        </button>
      </PageHead>

      <div className="kpi-grid mb16">
        <div className="kpi">
          <div className="lbl">Referrals</div>
          <div className="val">{data.totals.referrals}</div>
          <div className="sub">friends who signed up with a code</div>
        </div>
        <div className="kpi">
          <div className="lbl">Rewards released</div>
          <div className="val">{data.totals.rewarded}</div>
          <div className="sub">after a qualifying paid order</div>
        </div>
        <div className="kpi">
          <div className="lbl">Reward for referrer</div>
          <div className="val">{ref.referrerPoints} pts</div>
          <div className="sub">for each friend who qualifies</div>
        </div>
        <div className="kpi">
          <div className="lbl">Reward for friend</div>
          <div className="val">{ref.friendPoints} pts</div>
          <div className="sub">first order of at least {money(ref.minQualifyingOrderPence)}</div>
        </div>
      </div>

      <div className="ok-strip mb16">
        <Icon name="shield" size="sm" />
        <span>Only one reward is ever released for each referrer and friend pair, and customers can't use their own code. Both rules are enforced by the server.</span>
      </div>

      <div className="card mb16">
        <div className="card-head">
          <div className="card-title">Referral codes</div>
        </div>
        {data.codes.length === 0 ? (
          <div className="empty">
            <h4>No referral codes yet</h4>
            <p>Every customer gets a code when they register.</p>
          </div>
        ) : (
          <div className="code-grid">
            {data.codes.map((c) => (
              <div className="code-card" key={c.code}>
                <div className="code-card-top">
                  <code>{c.code}</code>
                </div>
                <div className="td-strong">{c.customer}</div>
                <div className="muted xs">
                  Used {c.uses} {c.uses === 1 ? "time" : "times"} · {c.rewarded} rewarded
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">Referral activity</div>
        </div>
        <div className="filters">
          <div style={{ flex: 1 }} />
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => setFilters({ q: e.target.value, page: 1 })} placeholder="Search name or code…" aria-label="Search referral activity" />
          </div>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table table-tight" style={{ minWidth: 760, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Referrer</th>
                <th>Code</th>
                <th>Friend</th>
                <th>Status</th>
                <th>Reward</th>
                <th>Signed up</th>
              </tr>
            </thead>
            <tbody>
              {data.activity.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="share" size="lg" />
                      </span>
                      <h4>No referral activity</h4>
                      <p>{filters.q ? "Try a different search." : "Referrals appear here when a friend signs up with a code."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.activity.map((a) => (
                <tr key={a.id}>
                  <td className="td-strong">{a.referrer}</td>
                  <td>
                    <code>{a.code}</code>
                  </td>
                  <td>{a.referee}</td>
                  <td>
                    <span className={`badge ${REFERRAL_BADGE[a.status] ?? "b-gray"}`}>{a.status}</span>
                  </td>
                  <td>{a.reward}</td>
                  <td className="muted sm">{stamp(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "referral" : "referrals"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </div>
      </div>

      {editing && (
        <RulesDialog
          rules={data.rules}
          section="referral"
          onClose={() => setEditing(false)}
          onSaved={(rules: RewardRules) => {
            setData((d) => ({ ...d, rules }));
            setEditing(false);
          }}
        />
      )}
    </>
  );
}
