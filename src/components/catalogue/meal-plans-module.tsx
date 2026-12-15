"use client";

import { useState } from "react";
import { useShell } from "@/components/admin-shell";
import { Modal, PageHead } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { catalogueApi, firstError, type MealPlan, type MealPlanList } from "@/lib/catalogue";
import { penceToInput, poundsToPence } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";

const PAGE = NAV_ITEMS.find((i) => i.slug === "meal-plans");

/** Meal Plans: the subscription offerings (five-day box, seven-day plan…). Unconfirmed prices stay marked TBC and stay off. */
export function MealPlansModule({ initial }: { initial: MealPlanList }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [editing, setEditing] = useState<MealPlan | "new" | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const reload = async () => {
    const res = await catalogueApi.mealPlans();
    if (res.ok) setData(res.data);
    else toast(res.data.error ?? "The meal plans couldn't be refreshed.");
  };

  const toggle = async (p: MealPlan, active: boolean) => {
    setBusyId(p.id);
    const res = await catalogueApi.setMealPlanActive(p.id, active);
    setBusyId(null);
    toast(res.ok ? `${p.name} ${active ? "is on" : "is off"}` : (res.data.error ?? "That change couldn't be saved."));
    await reload();
  };

  return (
    <>
      <PageHead title={PAGE?.title ?? "Meal Plans"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size="sm" />
          New meal plan
        </button>
      </PageHead>

      <div className="info-strip mb16">
        <Icon name="alert" size="sm" />
        <span>These are the plans you offer. Customers can&apos;t sign up for them on the website yet, and nothing here is billed. Each customer&apos;s own plan is managed under Subscriptions.</span>
      </div>

      <div className="bundle-grid">
        {data.plans.length === 0 && (
          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <div className="empty">
              <span className="em-ic">
                <Icon name="cal" size="lg" />
              </span>
              <h4>No meal plans yet</h4>
              <p>Add the first plan you want to offer.</p>
            </div>
          </div>
        )}
        {data.plans.map((p) => (
          <article key={p.id} className={`card bundle-card ${p.active ? "" : "off"}`}>
            <div className="bundle-top">
              <div style={{ minWidth: 0 }}>
                <h3 className="bundle-name">{p.name}</h3>
                <div className="muted sm">{p.frequencyLabel}</div>
              </div>
              <div className="bundle-price">{p.priceTbc ? <span className="badge b-amber">Price TBC</span> : <div className="val">{money(p.pricePence ?? 0)}</div>}</div>
            </div>
            {p.description && <p className="muted sm bundle-desc">{p.description}</p>}
            <div className="bundle-section">
              {p.bundle ? (
                <div className="step-line">
                  <span className="td-strong">Built from</span>
                  <span className="muted xs">
                    {p.bundle.name}
                    {!p.bundle.active ? " (switched off)" : ""}
                  </span>
                </div>
              ) : (
                <span className="muted xs">Not linked to a bundle</span>
              )}
              {p.notes && (
                <div className="warn-strip">
                  <Icon name="alert" size="sm" />
                  <span>{p.notes}</span>
                </div>
              )}
            </div>
            <div className="row bundle-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}>
                <Icon name="edit" size="sm" />
                Edit
              </button>
              <span style={{ flex: 1 }} />
              <span className={`badge ${p.active ? "b-green" : "b-gray"}`}>{p.active ? "On" : "Off"}</span>
              <label className="switch green" style={{ margin: 0, opacity: busyId === p.id ? 0.6 : 1 }} title={!p.active && p.priceTbc ? "Confirm the price first" : undefined}>
                <input type="checkbox" role="switch" aria-label={`${p.name} is on`} checked={p.active} disabled={busyId === p.id || (!p.active && p.priceTbc)} onChange={(e) => toggle(p, e.target.checked)} />
                <span className="track" />
              </label>
            </div>
          </article>
        ))}
      </div>

      {editing && (
        <PlanEditor
          plan={editing === "new" ? null : editing}
          data={data}
          onClose={() => setEditing(null)}
          onSaved={async (name, created) => {
            setEditing(null);
            toast(created ? `${name} added. It stays off until you switch it on.` : `${name} saved`);
            await reload();
          }}
        />
      )}
    </>
  );
}

function PlanEditor({ plan, data, onClose, onSaved }: { plan: MealPlan | null; data: MealPlanList; onClose: () => void; onSaved: (name: string, created: boolean) => void | Promise<void> }) {
  const [form, setForm] = useState({
    name: plan?.name ?? "",
    description: plan?.description ?? "",
    frequency: plan?.frequency ?? "weekly",
    billingConfirmed: plan?.billingConfirmed ?? false,
    price: penceToInput(plan?.pricePence ?? null),
    bundleId: plan?.bundle ? String(plan.bundle.id) : "",
    notes: plan?.notes ?? "",
    sortOrder: String(plan?.sortOrder ?? (data.plans.length ? Math.max(...data.plans.map((p) => p.sortOrder)) + 1 : 1)),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));
  const formId = "plan-form";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (form.name.trim().length < 2) local.name = "Enter the plan name.";
    if (form.price.trim() !== "" && (poundsToPence(form.price) ?? 0) < 1) local.price = "Enter a price such as 39.99, or leave it empty for “Price TBC”.";
    if (!/^\d{1,3}$/.test(form.sortOrder.trim())) local.sortOrder = "Enter 0 to 999.";
    setErrors(local);
    if (Object.keys(local).length) return;
    setSaving(true);
    setFormError(null);
    const body = {
      name: form.name.trim(),
      description: form.description.trim(),
      frequency: form.frequency,
      billingConfirmed: form.billingConfirmed,
      pricePence: form.price.trim() === "" ? null : poundsToPence(form.price),
      bundleId: form.bundleId === "" ? null : Number(form.bundleId),
      notes: form.notes.trim(),
      sortOrder: Number(form.sortOrder),
    };
    const res = plan ? await catalogueApi.updateMealPlan(plan.id, body) : await catalogueApi.createMealPlan(body);
    setSaving(false);
    if (res.ok) {
      await onSaved(body.name, !plan);
      return;
    }
    const fields = (res.data as { fields?: Record<string, string> }).fields;
    if (fields) setErrors({ ...fields, price: fields.pricePence ?? "" });
    setFormError(firstError(res.data as { error?: string; fields?: Record<string, string> }));
  };

  return (
    <Modal
      title={plan ? `Edit ${plan.name}` : "New meal plan"}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : plan ? "Save plan" : "Add plan"}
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
        <div className="form-grid">
          <div className="field span2">
            <label className="label" htmlFor="p-name">Plan name</label>
            <input id="p-name" className={`input ${errors.name ? "invalid" : ""}`} value={form.name} maxLength={120} onChange={(e) => set("name", e.target.value)} />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>
          <div className="field span2">
            <label className="label" htmlFor="p-desc">Description</label>
            <textarea id="p-desc" className="input" rows={2} value={form.description} maxLength={600} onChange={(e) => set("description", e.target.value)} />
          </div>
          <div className="field">
            <label className="label" htmlFor="p-freq">How often</label>
            <select id="p-freq" className="select" value={form.frequency} onChange={(e) => set("frequency", e.target.value)}>
              {data.frequencies.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            {errors.frequency && <span className="field-error">{errors.frequency}</span>}
          </div>
          <div className="field">
            <label className="label" htmlFor="p-price">Price (£)</label>
            <input id="p-price" className={`input ${errors.price ? "invalid" : ""}`} inputMode="decimal" value={form.price} placeholder="Empty = Price TBC" onChange={(e) => set("price", e.target.value)} />
            {errors.price && <span className="field-error">{errors.price}</span>}
          </div>
          <div className="field span2">
            <label className="checkline">
              <input type="checkbox" checked={form.billingConfirmed} onChange={(e) => set("billingConfirmed", e.target.checked)} />
              The billing frequency has been confirmed with the client
            </label>
            <span className="hint">Until it is confirmed, the frequency is shown as “(to confirm)”.</span>
          </div>
          <div className="field">
            <label className="label" htmlFor="p-bundle">Built from bundle</label>
            <select id="p-bundle" className="select" value={form.bundleId} onChange={(e) => set("bundleId", e.target.value)}>
              <option value="">None</option>
              {data.bundles.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.active ? "" : " (off)"}
                </option>
              ))}
            </select>
            {errors.bundleId && <span className="field-error">{errors.bundleId}</span>}
          </div>
          <div className="field">
            <label className="label" htmlFor="p-order">Display order</label>
            <input id="p-order" className={`input ${errors.sortOrder ? "invalid" : ""}`} inputMode="numeric" value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            {errors.sortOrder && <span className="field-error">{errors.sortOrder}</span>}
          </div>
          <div className="field span2">
            <label className="label" htmlFor="p-notes">Internal note</label>
            <input id="p-notes" className="input" value={form.notes} maxLength={300} placeholder="e.g. Price and billing terms awaiting client approval" onChange={(e) => set("notes", e.target.value)} />
          </div>
        </div>
      </form>
    </Modal>
  );
}
