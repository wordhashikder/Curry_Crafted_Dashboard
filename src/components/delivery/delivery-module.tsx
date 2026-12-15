"use client";

import { useId, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { Icon } from "@/components/icons";
import { type DeliveryForm, type DeliverySettings, deliveryApi, hourText, type MoneyForm, summary, toForm, WEEKDAYS } from "@/lib/delivery";
import { NAV_ITEMS } from "@/lib/nav";

const PAGE = NAV_ITEMS.find((i) => i.slug === "delivery");
const MAX_SLOTS = 8;
const HOURS = Array.from({ length: 24 }, (_, h) => h);

type Props = { initial: DeliverySettings; canEdit: boolean; /** Shown inside the Delivery Management tabs, which already carry the page title. */ embedded?: boolean };

/**
 * Delivery Management: delivery days, time slots, order cut-offs, delivery charges and minimum orders.
 * Saved changes apply to the public website straight away; every save is audit-logged by the backend.
 */
export function DeliveryModule({ initial, canEdit, embedded }: Props) {
  const { toast } = useShell();
  const idBase = useId();
  const [saved, setSaved] = useState<DeliverySettings>(initial);
  const [form, setForm] = useState<DeliveryForm>(() => toForm(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(saved));
  const fid = (k: string) => `${idBase}-${k}`;

  const edit = (patch: Partial<DeliveryForm>, ...clear: string[]) => {
    setForm((f) => ({ ...f, ...patch }));
    if (clear.length) {
      setErrors((e) => {
        const next = { ...e };
        for (const k of clear) delete next[k];
        return next;
      });
    }
  };
  const editMoney = (range: "chilled" | "frozen", key: keyof MoneyForm, value: string) => {
    setForm((f) => ({ ...f, [range]: { ...f[range], [key]: value } }));
    setErrors((e) => {
      const { [`${range}.${key === "min" ? "minOrderPence" : key === "charge" ? "chargePence" : "freeOverPence"}`]: _, ...rest } = e;
      return rest;
    });
  };

  const toggleDay = (value: number) =>
    edit({ weekdays: form.weekdays.includes(value) ? form.weekdays.filter((d) => d !== value) : [...form.weekdays, value] }, "deliveryWeekdays");
  const setSlot = (i: number, label: string) => edit({ slots: form.slots.map((s, n) => (n === i ? { ...s, label } : s)) }, "slots");
  const addSlot = () => form.slots.length < MAX_SLOTS && edit({ slots: [...form.slots, { id: "", label: "" }] }, "slots");
  const removeSlot = (i: number) => edit({ slots: form.slots.filter((_, n) => n !== i) }, "slots");

  async function save() {
    setSaving(true);
    setFormError(null);
    const res = await deliveryApi.save(form);
    setSaving(false);
    if (res.ok) {
      setSaved(res.data.settings);
      setForm(toForm(res.data.settings));
      setErrors({});
      toast("Delivery settings saved. The website now uses them.");
      return;
    }
    const fields = (res.data as { fields?: Record<string, string> }).fields;
    if (res.status === 422 && fields) {
      setErrors(fields);
      setFormError(res.data.error ?? "Please check the highlighted fields.");
    } else {
      setFormError(res.data.error ?? "Couldn't save. Nothing was changed.");
    }
  }

  const discard = () => {
    setForm(toForm(saved));
    setErrors({});
    setFormError(null);
  };

  const money = (range: "chilled" | "frozen", label: string) => (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-head">
        <div className="card-title">{label}: minimum order and delivery charge</div>
      </div>
      <div className="card-body">
        <div className="form-grid">
          {(
            [
              ["min", "Minimum order (£)", "minOrderPence", "The smallest basket value that can be ordered."],
              ["charge", "Delivery charge (£)", "chargePence", "Charged on every order below the free-delivery amount."],
              ["freeOver", "Free delivery from (£)", "freeOverPence", "Orders of this amount or more are delivered free. Leave empty for no free delivery."],
            ] as const
          ).map(([key, text, errKey, hint]) => (
            <div className="field" key={key}>
              <label className="label" htmlFor={fid(`${range}-${key}`)}>
                {text}
              </label>
              <input
                id={fid(`${range}-${key}`)}
                className={`input${errors[`${range}.${errKey}`] ? " invalid" : ""}`}
                inputMode="decimal"
                value={form[range][key]}
                disabled={!canEdit}
                onChange={(e) => editMoney(range, key, e.target.value)}
                aria-invalid={errors[`${range}.${errKey}`] ? true : undefined}
                style={{ width: "100%" }}
              />
              {errors[`${range}.${errKey}`] && <div className="field-error">{errors[`${range}.${errKey}`]}</div>}
              <div className="hint">{hint}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const num = (key: "capacity" | "cutoffDaysBefore" | "horizonDays", errKey: string, label: string, hint: string) => (
    <div className="field">
      <label className="label" htmlFor={fid(key)}>
        {label}
      </label>
      <input
        id={fid(key)}
        className={`input${errors[errKey] ? " invalid" : ""}`}
        inputMode="numeric"
        value={form[key]}
        disabled={!canEdit}
        onChange={(e) => edit({ [key]: e.target.value } as Partial<DeliveryForm>, errKey)}
        aria-invalid={errors[errKey] ? true : undefined}
        style={{ width: "100%" }}
      />
      {errors[errKey] && <div className="field-error">{errors[errKey]}</div>}
      <div className="hint">{hint}</div>
    </div>
  );

  return (
    <>
      <div className="page-head">
        {embedded ? (
          <div />
        ) : (
          <div>
            <h2 className="page-title">Delivery Management</h2>
            <p className="page-sub">{PAGE?.sub}</p>
          </div>
        )}
        <div className="row wrap">
          <button type="button" className="btn btn-ghost" onClick={discard} disabled={!dirty || saving}>
            Discard changes
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={!canEdit || !dirty || saving}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>

      {!canEdit && (
        <div className="info-strip" style={{ marginBottom: 16 }}>
          <Icon name="alert" size="sm" />
          <span>You can view these settings. Only a Super Admin can change them.</span>
        </div>
      )}
      {formError && (
        <div className="warn-strip" style={{ marginBottom: 16 }} role="alert">
          <Icon name="alert" size="sm" />
          <span>{formError}</span>
        </div>
      )}

      {money("chilled", "Chilled")}
      {money("frozen", "Frozen")}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <div className="card-title">Chilled delivery days, time slots and cut-off</div>
        </div>
        <div className="card-body">
          <div className="sect-label" style={{ marginTop: 0 }}>
            Delivery days
          </div>
          <fieldset className="row wrap" aria-label="Delivery days" style={{ gap: 8, border: 0, padding: 0, margin: 0 }}>
            {WEEKDAYS.map((d) => (
              <label key={d.value} className="switch">
                <input type="checkbox" checked={form.weekdays.includes(d.value)} disabled={!canEdit} onChange={() => toggleDay(d.value)} />
                <span className="track" />
                <span>{d.label}</span>
              </label>
            ))}
          </fieldset>
          {errors.deliveryWeekdays && <div className="field-error">{errors.deliveryWeekdays}</div>}

          <div className="sect-label">Time slots</div>
          {form.slots.map((s, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: slots have no stable key until saved (new ones have no id yet)
            <div className="row" key={i} style={{ gap: 8, marginBottom: 8 }}>
              <input
                className="input"
                aria-label={`Time slot ${i + 1}`}
                value={s.label}
                disabled={!canEdit}
                placeholder="e.g. 10am – 1pm"
                maxLength={40}
                onChange={(e) => setSlot(i, e.target.value)}
                style={{ flex: 1 }}
              />
              {canEdit && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeSlot(i)} disabled={form.slots.length <= 1} aria-label={`Remove time slot ${i + 1}`}>
                  Remove
                </button>
              )}
            </div>
          ))}
          {errors.slots && <div className="field-error">{errors.slots}</div>}
          {canEdit && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={addSlot} disabled={form.slots.length >= MAX_SLOTS}>
              <Icon name="plus" size="sm" />
              Add time slot
            </button>
          )}
          <div className="hint" style={{ marginTop: 6 }}>
            Customers choose one slot at checkout. Orders already placed keep the slot they booked.
          </div>

          <div className="sect-label">Order cut-off and capacity</div>
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor={fid("cutoffHour")}>
                Orders close at
              </label>
              <select
                id={fid("cutoffHour")}
                className={`select${errors.cutoffHour ? " invalid" : ""}`}
                value={form.cutoffHour}
                disabled={!canEdit}
                onChange={(e) => edit({ cutoffHour: e.target.value }, "cutoffHour")}
                style={{ width: "100%" }}
              >
                {HOURS.map((h) => (
                  <option key={h} value={String(h)}>
                    {hourText(h)}
                  </option>
                ))}
              </select>
              {errors.cutoffHour && <div className="field-error">{errors.cutoffHour}</div>}
              <div className="hint">UK time.</div>
            </div>
            {num("cutoffDaysBefore", "cutoffDaysBefore", "Days before delivery", "1 means orders close the day before. 0 means on the delivery day.")}
            {num("capacity", "capacityPerSlot", "Orders per time slot", "A slot closes to new bookings when it is full.")}
            {num("horizonDays", "horizonDays", "Booking window (days)", "How far ahead customers can book.")}
          </div>
        </div>
      </div>

      <div className="info-strip">
        <Icon name="alert" size="sm" />
        <span>
          <b>What customers will see:</b> {summary(form)}
        </span>
      </div>
    </>
  );
}
