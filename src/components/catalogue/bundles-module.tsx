"use client";

import { useMemo, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { Modal, PageHead } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { type Bundle, type BundleDish, type BundleList, catalogueApi, firstError } from "@/lib/catalogue";
import { type AddonForm, type BundleForm, blankBundle, bundleErrors, dishesFor, EMPTY_STEP, type Pick, type StepForm, stepSummary, toBundleForm, toBundlePayload } from "@/lib/bundle-form";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";

const PAGE = NAV_ITEMS.find((i) => i.slug === "bundles");

/** Bundles: the meal deals customers build on the website, with their steps, paid upgrades, add-ons and savings. */
export function BundlesModule({ initial }: { initial: BundleList }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [editing, setEditing] = useState<Bundle | "new" | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const reload = async () => {
    const res = await catalogueApi.bundles();
    if (res.ok) setData(res.data);
    else toast(res.data.error ?? "The bundles couldn't be refreshed.");
  };

  const toggle = async (b: Bundle) => {
    setBusyId(b.id);
    const res = await catalogueApi.setBundleActive(b.id, !b.active);
    setBusyId(null);
    toast(res.ok ? `${b.name} ${b.active ? "deactivated: customers no longer see it" : "is now live"}` : (res.data.error ?? "That change couldn't be saved."));
    await reload();
  };

  return (
    <>
      <PageHead title={PAGE?.title ?? "Bundles"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size="sm" />
          New bundle
        </button>
      </PageHead>

      {!data.frozenRangeEnabled && data.bundles.some((b) => b.range === "frozen") && (
        <div className="info-strip mb16">
          <Icon name="alert" size="sm" />
          <span>The Frozen range is switched off on the website, so frozen bundles stay hidden from customers even when they are active.</span>
        </div>
      )}

      <div className="bundle-grid">
        {data.bundles.length === 0 && (
          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <div className="empty">
              <span className="em-ic">
                <Icon name="gift" size="lg" />
              </span>
              <h4>No bundles yet</h4>
              <p>Create your first bundle.</p>
            </div>
          </div>
        )}
        {data.bundles.map((b) => (
          <article key={b.id} className={`card bundle-card ${b.active ? "" : "off"}`}>
            <div className="bundle-top">
              <div style={{ minWidth: 0 }}>
                <div className="row wrap" style={{ gap: 8 }}>
                  <h3 className="bundle-name">{b.name}</h3>
                  <span className={`badge ${b.live ? "b-green" : b.active ? "b-amber" : "b-gray"}`}>{b.live ? "Active" : b.active ? "Active · hidden" : "Inactive"}</span>
                  <span className="badge b-forest">{b.range === "frozen" ? "Frozen" : "Chilled"}</span>
                </div>
                {b.tagline && <div className="muted sm">{b.tagline}</div>}
              </div>
              <div className="bundle-price">
                {b.priceTbc ? (
                  <span className="badge b-amber">Price TBC</span>
                ) : (
                  <>
                    <div className="val">{money(b.pricePence)}</div>
                    {b.savePence > 0 && <div className="save">Save {money(b.savePence)}</div>}
                  </>
                )}
              </div>
            </div>

            {b.description && <p className="muted sm bundle-desc">{b.description}</p>}

            {b.structured ? (
              <div className="bundle-section">
                {b.components.length > 0 && (
                  <div>
                    <div className="mini-label">Always included</div>
                    <div className="row wrap" style={{ gap: 6 }}>
                      {b.components.map((c) => (
                        <span key={c.name} className="chip">
                          {c.qty} × {c.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {b.structure.map((s) => (
                  <div key={s.title} className="step-line">
                    <span className="td-strong">{s.title}</span>
                    <span className="muted xs">{stepSummary(s)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bundle-section">
                <span className="muted sm">
                  Customers pick any {b.mainsCount} {b.mainsCount === 1 ? "main" : "mains"} and {b.sidesCount} {b.sidesCount === 1 ? "side" : "sides"}.
                </span>
              </div>
            )}

            <div className="row bundle-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(b)}>
                <Icon name="gear" size="sm" />
                Configure
              </button>
              <button type="button" className={`btn btn-sm ${b.active ? "btn-ghost" : "btn-primary"}`} disabled={busyId === b.id || (!b.active && b.priceTbc)} title={!b.active && b.priceTbc ? "Set a price first" : undefined} onClick={() => toggle(b)}>
                {b.active ? "Deactivate" : "Activate"}
              </button>
            </div>
          </article>
        ))}
      </div>

      {editing && (
        <BundleEditor
          bundle={editing === "new" ? null : editing}
          dishes={data.products}
          nextOrder={Math.max(0, ...data.bundles.map((b) => b.sortOrder)) + 1}
          onClose={() => setEditing(null)}
          onSaved={async (name, created) => {
            setEditing(null);
            toast(created ? `${name} created. It stays hidden until you activate it.` : `${name} saved`);
            await reload();
          }}
        />
      )}
    </>
  );
}

function BundleEditor({ bundle, dishes, nextOrder, onClose, onSaved }: { bundle: Bundle | null; dishes: BundleDish[]; nextOrder: number; onClose: () => void; onSaved: (name: string, created: boolean) => void | Promise<void> }) {
  const [form, setForm] = useState<BundleForm>(() => (bundle ? toBundleForm(bundle) : blankBundle(nextOrder)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const usable = useMemo(() => dishesFor(form.range, dishes), [form.range, dishes]);
  const names = useMemo(() => Object.fromEntries(dishes.map((d) => [d.slug, d.name])), [dishes]);
  const set = <K extends keyof BundleForm>(k: K, v: BundleForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const isNew = !bundle;
  const formId = "bundle-form";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local = bundleErrors(form);
    setErrors(local);
    if (Object.keys(local).length) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setSaving(true);
    setFormError(null);
    const body = toBundlePayload(form);
    const res = bundle ? await catalogueApi.updateBundle(bundle.id, body) : await catalogueApi.createBundle(body);
    setSaving(false);
    if (res.ok) {
      await onSaved(body.name, isNew);
      return;
    }
    const fields = (res.data as { fields?: Record<string, string> }).fields;
    if (fields) setErrors(fields);
    setFormError(firstError(res.data as { error?: string; fields?: Record<string, string> }));
  };

  const err = (k: string) => (errors[k] ? <span className="field-error">{errors[k]}</span> : null);

  return (
    <Modal
      wide
      title={bundle ? `Configure ${bundle.name}` : "New bundle"}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : bundle ? "Save bundle" : "Create bundle"}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        {formError && (
          <div className="warn-strip mb16" role="alert">
            <Icon name="alert" size="sm" />
            <span>{formError}</span>
          </div>
        )}
        <div className="sect-label">Details</div>
        <div className="form-grid">
          <div className="field span2">
            <label className="label" htmlFor="b-name">Bundle name</label>
            <input id="b-name" className={`input ${errors.name ? "invalid" : ""}`} value={form.name} maxLength={160} onChange={(e) => set("name", e.target.value)} />
            {err("name")}
          </div>
          <div className="field">
            <label className="label" htmlFor="b-range">Range</label>
            <select id="b-range" className="select" value={form.range} disabled={!isNew} onChange={(e) => setForm((f) => ({ ...f, range: e.target.value as "chilled" | "frozen", fixed: [], steps: [{ ...EMPTY_STEP, picks: {} }], addons: [] }))}>
              <option value="chilled">Chilled</option>
              <option value="frozen">Frozen</option>
            </select>
            <span className="hint">{isNew ? "Choosing the range clears the dishes below." : "A bundle's range can't be changed after it is created."}</span>
            {err("range")}
          </div>
          <div className="field">
            <label className="label" htmlFor="b-serves">Serves</label>
            <input id="b-serves" className="input" value={form.serves} maxLength={80} placeholder="Serves 2" onChange={(e) => set("serves", e.target.value)} />
          </div>
          <div className="field span2">
            <label className="label" htmlFor="b-tag">Short tagline</label>
            <input id="b-tag" className="input" value={form.tagline} maxLength={160} onChange={(e) => set("tagline", e.target.value)} />
          </div>
          <div className="field span2">
            <label className="label" htmlFor="b-desc">Description</label>
            <textarea id="b-desc" className="input" rows={2} value={form.description} maxLength={600} onChange={(e) => set("description", e.target.value)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="b-price">Price (£)</label>
            <input id="b-price" className={`input ${errors.price || errors.pricePence ? "invalid" : ""}`} inputMode="decimal" value={form.price} placeholder="Empty = Price TBC" onChange={(e) => set("price", e.target.value)} />
            {err("price")}
            {err("pricePence")}
            <span className="hint">A bundle with no price stays hidden from customers.</span>
          </div>
          <div className="field">
            <label className="label" htmlFor="b-was">Price before savings (£)</label>
            <input id="b-was" className={`input ${errors.was || errors.originalPricePence ? "invalid" : ""}`} inputMode="decimal" value={form.was} placeholder="Optional" onChange={(e) => set("was", e.target.value)} />
            {err("was")}
            {err("originalPricePence")}
            <span className="hint">The difference is shown to customers as “Save £X”.</span>
          </div>
          <div className="field">
            <label className="label" htmlFor="b-mains">Mains</label>
            <input id="b-mains" className={`input ${errors.mains || errors.mainsCount ? "invalid" : ""}`} inputMode="numeric" value={form.mains} onChange={(e) => set("mains", e.target.value)} />
            {err("mains")}
            {err("mainsCount")}
          </div>
          <div className="field">
            <label className="label" htmlFor="b-sides">Sides</label>
            <input id="b-sides" className={`input ${errors.sides || errors.sidesCount ? "invalid" : ""}`} inputMode="numeric" value={form.sides} onChange={(e) => set("sides", e.target.value)} />
            {err("sides")}
            {err("sidesCount")}
          </div>
          <div className="field">
            <label className="label" htmlFor="b-order">Display order</label>
            <input id="b-order" className={`input ${errors.sortOrder ? "invalid" : ""}`} inputMode="numeric" value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            {err("sortOrder")}
          </div>
        </div>

        {form.structured ? (
          <>
            <div className="sect-label">Always included</div>
            {form.fixed.map((fx, i) => (
              <div key={i} className="row wrap" style={{ gap: 8, marginBottom: 8 }}>
                <select className="select" style={{ flex: "2 1 200px" }} aria-label="Included dish" value={fx.slug} onChange={(e) => set("fixed", form.fixed.map((x, j) => (j === i ? { ...x, slug: e.target.value, label: x.label || (names[e.target.value] ?? "") } : x)))}>
                  <option value="">Choose a dish…</option>
                  {usable.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <input className="input" style={{ flex: "1 1 120px" }} aria-label="Name shown to customers" placeholder="Name shown" value={fx.label} maxLength={60} onChange={(e) => set("fixed", form.fixed.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <input className="input" style={{ width: 70 }} aria-label="Quantity" inputMode="numeric" value={fx.qty} onChange={(e) => set("fixed", form.fixed.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} />
                <button type="button" className="btn btn-ghost btn-icon danger" aria-label="Remove included dish" onClick={() => set("fixed", form.fixed.filter((_, j) => j !== i))}>
                  <Icon name="trash" size="sm" />
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => set("fixed", [...form.fixed, { slug: "", label: "", qty: "1" }])} disabled={form.fixed.length >= 12}>
              <Icon name="plus" size="sm" />
              Add an included dish
            </button>

            <div className="sect-label">Steps customers complete</div>
            {form.steps.map((s, i) => (
              <StepEditor
                key={i}
                index={i}
                step={s}
                dishes={usable}
                onChange={(next) => set("steps", form.steps.map((x, j) => (j === i ? next : x)))}
                onRemove={() => set("steps", form.steps.filter((_, j) => j !== i))}
                onMove={(d) => {
                  const to = i + d;
                  if (to < 0 || to >= form.steps.length) return;
                  const copy = [...form.steps];
                  [copy[i], copy[to]] = [copy[to], copy[i]];
                  set("steps", copy);
                }}
              />
            ))}
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => set("steps", [...form.steps, { ...EMPTY_STEP, picks: {} }])} disabled={form.steps.length >= 8}>
              <Icon name="plus" size="sm" />
              Add a step
            </button>

            <div className="sect-label">Optional paid add-ons</div>
            {form.addons.map((a, i) => (
              <AddonEditor key={i} addon={a} dishes={usable} onChange={(next) => set("addons", form.addons.map((x, j) => (j === i ? next : x)))} onRemove={() => set("addons", form.addons.filter((_, j) => j !== i))} />
            ))}
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => set("addons", [...form.addons, { title: "", price: "", was: "", qty: "1", picks: {} }])} disabled={form.addons.length >= 6}>
              <Icon name="plus" size="sm" />
              Add an add-on
            </button>
            {err("config")}
          </>
        ) : (
          <div className="info-strip" style={{ marginTop: 14 }}>
            <Icon name="alert" size="sm" />
            <span>This bundle lets customers pick any {form.mains} mains and {form.sides} sides, so there are no steps to configure. Change the numbers above to change the offer.</span>
          </div>
        )}
      </form>
    </Modal>
  );
}

function StepEditor({ index, step, dishes, onChange, onRemove, onMove }: { index: number; step: StepForm; dishes: BundleDish[]; onChange: (s: StepForm) => void; onRemove: () => void; onMove: (delta: number) => void }) {
  return (
    <div className="step-box">
      <div className="row" style={{ gap: 8, marginBottom: 8 }}>
        <span className="step-no">{index + 1}</span>
        <input className="input" style={{ flex: 1 }} aria-label={`Step ${index + 1} title`} placeholder="e.g. Pick Your Chicken Curry" value={step.title} maxLength={80} onChange={(e) => onChange({ ...step, title: e.target.value })} />
        <input className="input" style={{ width: 64 }} aria-label="How many to pick" inputMode="numeric" title="How many the customer picks" value={step.requiredQty} onChange={(e) => onChange({ ...step, requiredQty: e.target.value })} />
        <button type="button" className="btn btn-ghost btn-icon" aria-label="Move step up" onClick={() => onMove(-1)}>
          <Icon name="up" size="sm" />
        </button>
        <button type="button" className="btn btn-ghost btn-icon" aria-label="Move step down" onClick={() => onMove(1)}>
          <Icon name="down" size="sm" />
        </button>
        <button type="button" className="btn btn-ghost btn-icon danger" aria-label="Remove step" onClick={onRemove}>
          <Icon name="trash" size="sm" />
        </button>
      </div>
      <input className="input" style={{ width: "100%", marginBottom: 8 }} aria-label="Step instructions" placeholder="Short instruction shown to customers" value={step.subtitle} maxLength={160} onChange={(e) => onChange({ ...step, subtitle: e.target.value })} />
      <DishPicker dishes={dishes} picks={step.picks} allowUpgrade onChange={(picks) => onChange({ ...step, picks })} />
    </div>
  );
}

function AddonEditor({ addon, dishes, onChange, onRemove }: { addon: AddonForm; dishes: BundleDish[]; onChange: (a: AddonForm) => void; onRemove: () => void }) {
  return (
    <div className="step-box">
      <div className="row wrap" style={{ gap: 8, marginBottom: 8 }}>
        <input className="input" style={{ flex: "2 1 180px" }} aria-label="Add-on title" placeholder="e.g. Add Chicken Pakora" value={addon.title} maxLength={80} onChange={(e) => onChange({ ...addon, title: e.target.value })} />
        <input className="input" style={{ width: 100 }} aria-label="Add-on price in pounds" placeholder="Price £" inputMode="decimal" value={addon.price} onChange={(e) => onChange({ ...addon, price: e.target.value })} />
        <input className="input" style={{ width: 100 }} aria-label="Usual price in pounds" placeholder="Was £" inputMode="decimal" value={addon.was} onChange={(e) => onChange({ ...addon, was: e.target.value })} />
        <input className="input" style={{ width: 64 }} aria-label="Quantity" inputMode="numeric" value={addon.qty} onChange={(e) => onChange({ ...addon, qty: e.target.value })} />
        <button type="button" className="btn btn-ghost btn-icon danger" aria-label="Remove add-on" onClick={onRemove}>
          <Icon name="trash" size="sm" />
        </button>
      </div>
      <DishPicker dishes={dishes} picks={addon.picks} onChange={(picks) => onChange({ ...addon, picks })} />
    </div>
  );
}

/** A searchable list of dishes. Each can be left out, included, or (where allowed) offered as a paid upgrade. */
function DishPicker({ dishes, picks, allowUpgrade, onChange }: { dishes: BundleDish[]; picks: Record<string, Pick>; allowUpgrade?: boolean; onChange: (p: Record<string, Pick>) => void }) {
  const [q, setQ] = useState("");
  // Dishes already chosen when the editor opened are listed first (the order does not jump while ticking boxes).
  const [startedWith] = useState(() => new Set(Object.keys(picks)));
  const shown = dishes
    .filter((d) => !q.trim() || d.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Number(startedWith.has(b.slug)) - Number(startedWith.has(a.slug)));
  const chosen = Object.keys(picks).length;
  const setPick = (slug: string, next: Pick | null) => {
    const copy = { ...picks };
    if (next) copy[slug] = next;
    else delete copy[slug];
    onChange(copy);
  };
  return (
    <div className="picker">
      <div className="row" style={{ gap: 8, padding: "6px 8px", borderBottom: "1px solid var(--line2)" }}>
        <Icon name="search" size="sm" />
        <input className="picker-search" aria-label="Search dishes" placeholder="Search dishes…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="muted xs" style={{ whiteSpace: "nowrap" }}>
          {chosen} chosen
        </span>
      </div>
      <div className="picker-list">
        {shown.length === 0 && <div className="muted sm" style={{ padding: 10 }}>No dishes match.</div>}
        {shown.map((d) => {
          const p = picks[d.slug];
          return (
            <div key={d.slug} className="picker-row">
              <span className="sm" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                {d.name}
              </span>
              {allowUpgrade ? (
                <select className="select picker-mode" aria-label={`${d.name}: how it is offered`} value={p ? p.mode : ""} onChange={(e) => setPick(d.slug, e.target.value === "" ? null : { mode: e.target.value as Pick["mode"], price: p?.price ?? "" })}>
                  <option value="">Not offered</option>
                  <option value="included">Included</option>
                  <option value="upgrade">Paid upgrade</option>
                </select>
              ) : (
                <label className="checkline" style={{ padding: 0 }}>
                  <input type="checkbox" checked={Boolean(p)} onChange={(e) => setPick(d.slug, e.target.checked ? { mode: "included", price: "" } : null)} />
                  Eligible
                </label>
              )}
              {p?.mode === "upgrade" && <input className="input picker-price" aria-label={`${d.name}: upgrade price in pounds`} placeholder="+ £" inputMode="decimal" value={p.price} onChange={(e) => setPick(d.slug, { ...p, price: e.target.value })} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
