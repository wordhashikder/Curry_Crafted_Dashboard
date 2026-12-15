"use client";

import { useCallback, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, Modal, PageHead, Pager } from "@/components/common/modal";
import { useRemoteList } from "@/components/common/use-list";
import { Icon } from "@/components/icons";
import { dayLabel, penceToInput, poundsToPence, stamp } from "@/lib/download";
import { EMPTY_PROMO, marketingApi, PROMO_BADGE, PROMO_LABEL, type Promotion, type PromotionDraft, type PromotionList, type PromoStatus, type Redemption } from "@/lib/marketing";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";
import { failure, ratio, whole } from "@/lib/ui";

const PAGE = NAV_ITEMS.find((i) => i.slug === "promotions");
type Filters = { q: string; status: string; page: number };
const TABS: { value: string; label: string; key: "all" | PromoStatus }[] = [
  { value: "all", label: "All", key: "all" },
  { value: "active", label: "Active", key: "active" },
  { value: "scheduled", label: "Scheduled", key: "scheduled" },
  { value: "expired", label: "Expired", key: "expired" },
  { value: "disabled", label: "Disabled", key: "disabled" },
];

function toDraft(p: Promotion): PromotionDraft {
  return {
    code: p.code,
    kind: p.kind,
    value: p.kind === "fixed" ? penceToInput(p.value) : String(p.value),
    description: p.description,
    scope: p.scope,
    minSpend: p.minSpendPence ? penceToInput(p.minSpendPence) : "",
    newCustomersOnly: p.newCustomersOnly,
    startsOn: p.startsOn ?? "",
    endsOn: p.endsOn ?? "",
    usageLimit: p.usageLimit ? String(p.usageLimit) : "",
    perCustomerLimit: p.perCustomerLimit ? String(p.perCustomerLimit) : "",
  };
}

/** Promotions: discount codes with their conditions, who can use them, how often they've been used, and when they end. */
export function PromotionsModule({ initial }: { initial: PromotionList }) {
  const { toast } = useShell();
  const [filters, setFilters] = useState<Filters>({ q: "", status: "all", page: 1 });
  const load = useCallback((f: Filters) => marketingApi.promotions(f.q, f.status, f.page), []);
  const { data, loading, error, reload } = useRemoteList(initial, load, filters, setFilters, "The promotions couldn't be loaded.");
  const [editing, setEditing] = useState<Promotion | "new" | null>(null);
  const [viewing, setViewing] = useState<{ promotion: Promotion; redemptions: Redemption[] } | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const toggle = async (p: Promotion, active: boolean) => {
    setSwitching(p.code);
    const res = await marketingApi.setPromotionActive(p.code, active);
    setSwitching(null);
    toast(res.ok ? (active ? `${p.code} switched on` : `${p.code} switched off`) : (res.data.error ?? "That change couldn't be saved."));
    await reload();
  };

  const view = async (p: Promotion) => {
    const res = await marketingApi.promotion(p.code);
    if (res.ok) setViewing(res.data);
    else toast(res.data.error ?? "The promotion couldn't be opened.");
  };

  return (
    <>
      <PageHead title={PAGE?.title ?? "Promotions"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size="sm" />
          New promotion
        </button>
      </PageHead>

      <div className="card">
        <div className="filters">
          <div className="row wrap" style={{ gap: 6 }} role="tablist" aria-label="Promotion status">
            {TABS.map((t) => (
              <button key={t.value} type="button" role="tab" aria-selected={filters.status === t.value} className={`chip ${filters.status === t.value ? "on" : ""}`} onClick={() => set({ status: t.value })}>
                {t.label} ({data.counts[t.key] ?? 0})
              </button>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search code or description…" aria-label="Search promotions" />
          </div>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table" style={{ minWidth: 1000, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Applies to</th>
                <th>Conditions</th>
                <th>Eligibility</th>
                <th>Usage</th>
                <th>Ends</th>
                <th>Status</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.promotions.length === 0 && (
                <tr>
                  <td colSpan={9}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="percent" size="lg" />
                      </span>
                      <h4>No promotions</h4>
                      <p>{filters.q || filters.status !== "all" ? "Try a different search." : "Create a code and customers can use it at checkout."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.promotions.map((p) => (
                <tr key={p.code}>
                  <td>
                    <code className="td-strong">{p.code}</code>
                    {p.description && <div className="muted xs">{p.description}</div>}
                  </td>
                  <td className="td-strong">{p.valueLabel}</td>
                  <td>{p.scopeLabel}</td>
                  <td className="sm">
                    {p.minSpendPence > 0 ? `Min spend ${money(p.minSpendPence)}` : "No minimum"}
                    {p.perCustomerLimit ? <div className="muted xs">{p.perCustomerLimit} per customer</div> : null}
                  </td>
                  <td className="sm">{p.newCustomersOnly ? "New customers" : "All customers"}</td>
                  <td style={{ minWidth: 120 }}>
                    <div className="sm">
                      {p.used}
                      {p.usageLimit ? ` / ${p.usageLimit}` : " used"}
                    </div>
                    {p.usageLimit ? (
                      <div className="bar-bg" aria-hidden="true">
                        <div className="bar-fill" style={{ width: `${ratio(p.used, p.usageLimit)}%` }} />
                      </div>
                    ) : null}
                  </td>
                  <td className="sm">{p.endsOn ? dayLabel(p.endsOn) : "No end date"}</td>
                  <td>
                    <span className={`badge ${PROMO_BADGE[p.status]}`}>{PROMO_LABEL[p.status]}</span>
                  </td>
                  <td>
                    <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                      <label className="switch green" style={{ margin: 0, opacity: switching === p.code || p.status === "expired" ? 0.5 : 1 }} title={p.status === "expired" ? "Expired codes can't be switched back on" : undefined}>
                        <input type="checkbox" role="switch" checked={p.active} disabled={switching === p.code || p.status === "expired"} aria-label={`${p.code} is switched on`} onChange={(e) => toggle(p, e.target.checked)} />
                        <span className="track" />
                      </label>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => view(p)}>
                        Details
                      </button>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setEditing(p)}>
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "promotion" : "promotions"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </div>
      </div>

      {editing && (
        <PromotionEditor
          promotion={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async (code, created) => {
            setEditing(null);
            toast(created ? `${code} created` : `${code} saved`);
            await reload();
          }}
        />
      )}
      {viewing && <DetailDialog data={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

function DetailDialog({ data, onClose }: { data: { promotion: Promotion; redemptions: Redemption[] }; onClose: () => void }) {
  const p = data.promotion;
  return (
    <Modal
      wide
      title={`Promotion ${p.code}`}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
        <span className={`badge ${PROMO_BADGE[p.status]}`}>{PROMO_LABEL[p.status]}</span>
        <span className="badge b-gold">{p.valueLabel}</span>
        <span className="badge b-gray">{p.scopeLabel}</span>
      </div>
      <dl className="detail-list">
        <dt>Description</dt>
        <dd>{p.description || "—"}</dd>
        <dt>Minimum spend</dt>
        <dd>{p.minSpendPence ? money(p.minSpendPence) : "None"}</dd>
        <dt>Who can use it</dt>
        <dd>{p.newCustomersOnly ? "New customers only (signed in)" : "Everyone"}</dd>
        <dt>Dates</dt>
        <dd>
          {p.startsOn ? dayLabel(p.startsOn) : "Starts immediately"} to {p.endsOn ? dayLabel(p.endsOn) : "no end date"}
        </dd>
        <dt>Limits</dt>
        <dd>
          {p.usageLimit ? `${p.usageLimit} uses in total` : "No overall limit"} · {p.perCustomerLimit ? `${p.perCustomerLimit} per customer` : "no per-customer limit"}
        </dd>
        <dt>Used</dt>
        <dd>{p.used}</dd>
      </dl>
      <div className="sect-label">Recent redemptions</div>
      {data.redemptions.length === 0 ? (
        <p className="muted sm">Nobody has used this code yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="table table-tight">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Discount</th>
                <th>Payment</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {data.redemptions.map((r) => (
                <tr key={r.orderId}>
                  <td className="td-strong">{r.orderRef}</td>
                  <td>{r.customer}</td>
                  <td>{money(r.discountPence)}</td>
                  <td>
                    <span className={`badge ${r.paid ? "b-green" : "b-amber"}`}>{r.paid ? "Paid" : "Awaiting payment"}</span>
                  </td>
                  <td className="muted sm">{stamp(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

function PromotionEditor({ promotion, onClose, onSaved }: { promotion: Promotion | null; onClose: () => void; onSaved: (code: string, created: boolean) => void | Promise<void> }) {
  const [form, setForm] = useState<PromotionDraft>(promotion ? toDraft(promotion) : EMPTY_PROMO);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<PromotionDraft>) => setForm((f) => ({ ...f, ...patch }));
  const percent = form.kind === "percent";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    const code = form.code.trim().toUpperCase();
    if (!promotion && !/^[A-Z0-9_-]{3,40}$/.test(code)) local.code = "Use 3-40 letters, numbers, dashes or underscores (for example WELCOME10).";
    const value = percent ? whole(form.value) : poundsToPence(form.value);
    if (value === null || value < 1 || (percent && value > 100)) local.value = percent ? "Enter a percentage from 1 to 100." : "Enter an amount in pounds, for example 5.00.";
    const min = form.minSpend.trim() ? poundsToPence(form.minSpend) : 0;
    if (min === null) local.minSpendPence = "Enter an amount in pounds, or leave it empty.";
    const limit = form.usageLimit.trim() ? whole(form.usageLimit) : null;
    if (form.usageLimit.trim() && (limit === null || limit < 1)) local.usageLimit = "Enter a whole number, or leave it empty for no limit.";
    const per = form.perCustomerLimit.trim() ? whole(form.perCustomerLimit) : null;
    if (form.perCustomerLimit.trim() && (per === null || per < 1)) local.perCustomerLimit = "Enter a whole number, or leave it empty for no limit.";
    if (form.startsOn && form.endsOn && form.endsOn < form.startsOn) local.endsOn = "The end date can't be before the start date.";
    setErrors(local);
    if (Object.keys(local).length) return;
    const body = {
      ...(promotion ? {} : { code }),
      kind: form.kind,
      value,
      description: form.description.trim(),
      scope: form.scope,
      minSpendPence: min,
      newCustomersOnly: form.newCustomersOnly,
      startsOn: form.startsOn || null,
      endsOn: form.endsOn || null,
      usageLimit: limit,
      perCustomerLimit: per,
    };
    setSaving(true);
    setFormError(null);
    const res = promotion ? await marketingApi.updatePromotion(promotion.code, body) : await marketingApi.createPromotion(body);
    setSaving(false);
    if (res.ok) {
      await onSaved(res.data.promotion.code, !promotion);
      return;
    }
    const f = failure(res.data);
    setErrors(f.fields);
    setFormError(f.message);
  };

  const err = (k: string) => errors[k] && <span className="field-error">{errors[k]}</span>;

  return (
    <Modal
      wide
      title={promotion ? `Edit ${promotion.code}` : "New promotion"}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="promo-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : promotion ? "Save promotion" : "Create promotion"}
          </button>
        </>
      }
    >
      <form id="promo-form" onSubmit={submit} noValidate>
        {formError && (
          <div className="warn-strip mb16" role="alert">
            <Icon name="alert" size="sm" />
            <span>{formError}</span>
          </div>
        )}
        <div className="form-grid">
          <div className="field">
            <label className="label" htmlFor="promo-code">
              Code
            </label>
            <input id="promo-code" className={`input ${errors.code ? "invalid" : ""}`} value={form.code} disabled={Boolean(promotion)} maxLength={40} onChange={(e) => set({ code: e.target.value.toUpperCase() })} placeholder="WELCOME10" autoCapitalize="characters" />
            {errors.code ? err("code") : <span className="hint">{promotion ? "A code can't be renamed once it exists." : "Customers type this at checkout."}</span>}
          </div>
          <div className="field">
            <label className="label" htmlFor="promo-scope">
              Applies to
            </label>
            <select id="promo-scope" className="select" value={form.scope} onChange={(e) => set({ scope: e.target.value as PromotionDraft["scope"] })}>
              <option value="all">Everything in the basket</option>
              <option value="products">Products only</option>
              <option value="bundles">Bundles only</option>
            </select>
            {err("scope")}
          </div>
          <div className="field">
            <label className="label" htmlFor="promo-kind">
              Discount type
            </label>
            <select id="promo-kind" className="select" value={form.kind} onChange={(e) => set({ kind: e.target.value as PromotionDraft["kind"], value: "" })}>
              <option value="percent">Percentage off</option>
              <option value="fixed">Fixed amount off</option>
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="promo-value">
              {percent ? "Percentage (%)" : "Amount off (£)"}
            </label>
            <input id="promo-value" className={`input ${errors.value ? "invalid" : ""}`} inputMode="decimal" value={form.value} onChange={(e) => set({ value: e.target.value })} placeholder={percent ? "10" : "5.00"} />
            {err("value")}
          </div>
          <div className="field span2">
            <label className="label" htmlFor="promo-desc">
              Description (for your team)
            </label>
            <input id="promo-desc" className="input" value={form.description} maxLength={200} onChange={(e) => set({ description: e.target.value })} placeholder="For example: 10% off your first order" />
          </div>
          <div className="field">
            <label className="label" htmlFor="promo-min">
              Minimum spend (£)
            </label>
            <input id="promo-min" className={`input ${errors.minSpendPence ? "invalid" : ""}`} inputMode="decimal" value={form.minSpend} onChange={(e) => set({ minSpend: e.target.value })} placeholder="No minimum" />
            {err("minSpendPence")}
          </div>
          <div className="field">
            <span className="label">Who can use it</span>
            <label className="row" style={{ gap: 10 }}>
              <span className="switch green" style={{ margin: 0 }}>
                <input type="checkbox" role="switch" checked={form.newCustomersOnly} onChange={(e) => set({ newCustomersOnly: e.target.checked })} aria-label="New customers only" />
                <span className="track" />
              </span>
              <span>New customers only</span>
            </label>
            <span className="hint">Customers must be signed in so we can check.</span>
          </div>
          <div className="field">
            <label className="label" htmlFor="promo-start">
              Starts on
            </label>
            <input id="promo-start" type="date" className={`input ${errors.startsOn ? "invalid" : ""}`} value={form.startsOn} onChange={(e) => set({ startsOn: e.target.value })} />
            {errors.startsOn ? err("startsOn") : <span className="hint">Leave empty to start straight away.</span>}
          </div>
          <div className="field">
            <label className="label" htmlFor="promo-end">
              Ends on
            </label>
            <input id="promo-end" type="date" className={`input ${errors.endsOn ? "invalid" : ""}`} value={form.endsOn} onChange={(e) => set({ endsOn: e.target.value })} />
            {errors.endsOn ? err("endsOn") : <span className="hint">The code works until the end of this day.</span>}
          </div>
          <div className="field">
            <label className="label" htmlFor="promo-limit">
              Total uses allowed
            </label>
            <input id="promo-limit" className={`input ${errors.usageLimit ? "invalid" : ""}`} inputMode="numeric" value={form.usageLimit} onChange={(e) => set({ usageLimit: e.target.value })} placeholder="No limit" />
            {err("usageLimit")}
          </div>
          <div className="field">
            <label className="label" htmlFor="promo-per">
              Uses per customer
            </label>
            <input id="promo-per" className={`input ${errors.perCustomerLimit ? "invalid" : ""}`} inputMode="numeric" value={form.perCustomerLimit} onChange={(e) => set({ perCustomerLimit: e.target.value })} placeholder="No limit" />
            {errors.perCustomerLimit ? err("perCustomerLimit") : <span className="hint">Customers must be signed in so we can count.</span>}
          </div>
        </div>
      </form>
    </Modal>
  );
}
