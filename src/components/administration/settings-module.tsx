"use client";

import Link from "next/link";
import { useState } from "react";
import { useShell } from "@/components/admin-shell";
import { PageHead } from "@/components/common/modal";
import { RulesDialog } from "@/components/customers/rules-dialog";
import { Icon } from "@/components/icons";
import { administrationApi, type BusinessSettings, SOCIAL_FIELDS, type SocialLinks, WEEKDAYS } from "@/lib/administration";
import { penceToInput, poundsToPence } from "@/lib/download";
import { NAV_ITEMS } from "@/lib/nav";
import { money } from "@/lib/products";
import { failure, whole } from "@/lib/ui";

const PAGE = NAV_ITEMS.find((i) => i.slug === "settings");
const TABS = ["General", "Delivery", "Collection", "Products", "Commercial", "Loyalty", "Integrations"] as const;
type Tab = (typeof TABS)[number];
const days = (list: number[]) => (list.length ? list.map((d) => WEEKDAYS[d] ?? "?").join(", ") : "None");

/** Business Settings: the central settings the whole system reads. Each tab saves on its own and is recorded in the audit log. */
export function SettingsModule({ initial }: { initial: BusinessSettings }) {
  const [s, setS] = useState(initial);
  const [tab, setTab] = useState<Tab>("General");
  const [editingLoyalty, setEditingLoyalty] = useState<"rewards" | "referral" | null>(null);

  return (
    <>
      <PageHead title={PAGE?.title ?? "Business Settings"} sub={PAGE?.sub} />
      <div className="row wrap mb16" style={{ gap: 8 }} role="tablist" aria-label="Settings sections">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`chip chip-tab ${tab === t ? "on" : ""}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === "General" && <General value={s.general} onSaved={(general) => setS((x) => ({ ...x, general }))} />}
      {tab === "Delivery" && <Delivery s={s} />}
      {tab === "Collection" && <Collection value={s.collection} onSaved={(collection) => setS((x) => ({ ...x, collection }))} />}
      {tab === "Products" && <Products s={s} />}
      {tab === "Commercial" && <Commercial value={s.commercial} onSaved={(commercial) => setS((x) => ({ ...x, commercial }))} />}
      {tab === "Loyalty" && <LoyaltyTab s={s} onEdit={setEditingLoyalty} />}
      {tab === "Integrations" && <Integrations s={s} />}

      {editingLoyalty && (
        <RulesDialog
          rules={s.loyalty}
          section={editingLoyalty}
          onClose={() => setEditingLoyalty(null)}
          onSaved={(loyalty) => {
            setS((x) => ({ ...x, loyalty }));
            setEditingLoyalty(null);
          }}
        />
      )}
    </>
  );
}

function SaveBar({ saving, error }: { saving: boolean; error: string | null }) {
  return (
    <>
      {error && (
        <div className="warn-strip mb16" role="alert">
          <Icon name="alert" size="sm" />
          <span>{error}</span>
        </div>
      )}
      <div style={{ marginTop: 6 }}>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : "Save settings"}
        </button>
      </div>
    </>
  );
}

function General({ value, onSaved }: { value: BusinessSettings["general"]; onSaved: (g: BusinessSettings["general"]) => void }) {
  const { toast } = useShell();
  const [f, setF] = useState({ email: value.email, phone: value.phone, address: value.address, hours: value.hours });
  const [social, setSocial] = useState<SocialLinks>({ ...value.social });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    const res = await administrationApi.saveGeneral({ email: f.email.trim(), phone: f.phone.trim(), address: f.address.trim(), hours: f.hours.trim(), social: Object.fromEntries(SOCIAL_FIELDS.map(({ key }) => [key, social[key].trim()])) });
    setSaving(false);
    if (res.ok) {
      setErrors({});
      onSaved(res.data.general);
      setSocial({ ...res.data.general.social });
      toast("General settings saved");
      return;
    }
    const x = failure(res.data);
    setErrors(x.fields);
    setFormError(x.message);
  };
  const row = (id: string, label: string, key: keyof typeof f, hint: string, area = false) => (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {area ? (
        <textarea id={id} className={`input ${errors[key] ? "invalid" : ""}`} rows={2} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
      ) : (
        <input id={id} className={`input ${errors[key] ? "invalid" : ""}`} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
      )}
      {errors[key] ? <span className="field-error">{errors[key]}</span> : <span className="hint">{hint}</span>}
    </div>
  );
  return (
    <form className="card pad" onSubmit={submit} noValidate>
      <div className="card-title" style={{ marginBottom: 12 }}>
        Contact details
      </div>
      <div className="form-grid">
        {row("set-email", "Public email", "email", "Shown on the website and in customer emails.")}
        {row("set-phone", "Phone", "phone", "Shown on the website. Write “To be confirmed” until you have one.")}
        {row("set-address", "Address", "address", "Your business address.", true)}
        {row("set-hours", "Customer care hours", "hours", "For example Mon-Fri 9am-5pm.", true)}
      </div>
      <div className="card-title" style={{ margin: "6px 0 4px" }}>
        Social links
      </div>
      <p className="hint" style={{ marginBottom: 12 }}>
        Shown as links in the website footer. Paste the full address of each profile. Leave a box empty to hide that link.
      </p>
      <div className="form-grid">
        {SOCIAL_FIELDS.map(({ key, label, placeholder }) => (
          <div className="field" key={key}>
            <label className="label" htmlFor={`set-social-${key}`}>
              {label}
            </label>
            <input
              id={`set-social-${key}`}
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              maxLength={300}
              placeholder={placeholder}
              className={`input ${errors[key] ? "invalid" : ""}`}
              aria-invalid={errors[key] ? true : undefined}
              value={social[key]}
              onChange={(e) => setSocial({ ...social, [key]: e.target.value })}
            />
            {errors[key] ? <span className="field-error">{errors[key]}</span> : null}
          </div>
        ))}
      </div>
      <dl className="detail-list" style={{ margin: "6px 0 14px" }}>
        <dt>Website</dt>
        <dd>{value.website}</dd>
        <dt>Currency</dt>
        <dd>{value.currency}</dd>
        <dt>Time zone</dt>
        <dd>{value.timezone}</dd>
      </dl>
      <SaveBar saving={saving} error={formError} />
    </form>
  );
}

function Delivery({ s }: { s: BusinessSettings }) {
  const d = s.delivery.delivery;
  const sch = s.delivery.chilledSchedule;
  const line = (label: string, r: { minOrderPence: number; chargePence: number; freeOverPence: number }) => (
    <>
      <dt>{label}</dt>
      <dd>
        Minimum order {money(r.minOrderPence)} · delivery {money(r.chargePence)} · free over {money(r.freeOverPence)}
      </dd>
    </>
  );
  return (
    <div className="card pad">
      <div className="card-title" style={{ marginBottom: 12 }}>
        Delivery
      </div>
      <dl className="detail-list rule-list">
        {line("Chilled", d.chilled)}
        {line("Frozen", d.frozen)}
        <dt>Delivery days</dt>
        <dd>{days(sch.deliveryWeekdays)}</dd>
        <dt>Time slots</dt>
        <dd>{sch.slots.map((x) => x.label).join(" · ") || "None"}</dd>
        <dt>Capacity</dt>
        <dd>{sch.capacityPerSlot} orders per slot</dd>
        <dt>Order cut-off</dt>
        <dd>
          {sch.cutoffHour}:00, {sch.cutoffDaysBefore} {sch.cutoffDaysBefore === 1 ? "day" : "days"} before · bookable {sch.horizonDays} days ahead
        </dd>
      </dl>
      <div className="info-strip">
        <Icon name="truck" size="sm" />
        <span>
          Delivery days, slots, charges and postcode coverage are managed in <Link href="/dashboard/delivery">Delivery Management</Link>, so there is one place to change them. This tab shows what is currently live.
          {s.delivery.updatedBy ? ` Last changed by ${s.delivery.updatedBy}.` : ""}
        </span>
      </div>
    </div>
  );
}

function Collection({ value, onSaved }: { value: BusinessSettings["collection"]; onSaved: (c: BusinessSettings["collection"]) => void }) {
  const { toast } = useShell();
  const [f, setF] = useState({ enabled: value.enabled, minOrder: penceToInput(value.minOrderPence), lead: String(value.leadHours), capacity: String(value.capacityPerSlot), name: value.location.name, instructions: value.location.instructions });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    const min = f.minOrder.trim() === "" ? 0 : poundsToPence(f.minOrder);
    const lead = whole(f.lead);
    const cap = whole(f.capacity);
    if (min === null) local.minOrderPence = "Enter an amount in pounds.";
    if (lead === null || lead > 720) local.leadHours = "Enter 0 to 720 hours.";
    if (cap === null || cap < 1 || cap > 1000) local.capacityPerSlot = "Enter 1 to 1,000 orders.";
    if (f.name.trim().length < 2) local["location.name"] = "Enter the collection point name.";
    setErrors(local);
    if (Object.keys(local).length) return;
    setSaving(true);
    setFormError(null);
    const res = await administrationApi.saveCollection({ enabled: f.enabled, minOrderPence: min, leadHours: lead, capacityPerSlot: cap, location: { name: f.name.trim(), instructions: f.instructions.trim() } });
    setSaving(false);
    if (res.ok) {
      onSaved(res.data.collection);
      toast("Collection settings saved");
      return;
    }
    const x = failure(res.data);
    setErrors(x.fields);
    setFormError(x.message);
  };

  return (
    <form className="card pad" onSubmit={submit} noValidate>
      <div className="card-title" style={{ marginBottom: 12 }}>
        Click &amp; Collect
      </div>
      <div className="field">
        <label className="row" style={{ gap: 10 }}>
          <span className="switch green" style={{ margin: 0 }}>
            <input type="checkbox" role="switch" checked={f.enabled} onChange={(e) => setF({ ...f, enabled: e.target.checked })} aria-label="Collection is available to customers" />
            <span className="track" />
          </span>
          <span>{f.enabled ? "Customers can choose collection at checkout" : "Collection is switched off"}</span>
        </label>
      </div>
      <div className="form-grid">
        <div className="field">
          <label className="label" htmlFor="col-min">
            Minimum order (£)
          </label>
          <input id="col-min" className={`input ${errors.minOrderPence ? "invalid" : ""}`} inputMode="decimal" value={f.minOrder} onChange={(e) => setF({ ...f, minOrder: e.target.value })} placeholder="No minimum" />
          {errors.minOrderPence && <span className="field-error">{errors.minOrderPence}</span>}
        </div>
        <div className="field">
          <label className="label" htmlFor="col-lead">
            Lead time (hours)
          </label>
          <input id="col-lead" className={`input ${errors.leadHours ? "invalid" : ""}`} inputMode="numeric" value={f.lead} onChange={(e) => setF({ ...f, lead: e.target.value })} />
          {errors.leadHours ? <span className="field-error">{errors.leadHours}</span> : <span className="hint">How long before collection an order must be placed.</span>}
        </div>
        <div className="field">
          <label className="label" htmlFor="col-cap">
            Orders per time slot
          </label>
          <input id="col-cap" className={`input ${errors.capacityPerSlot ? "invalid" : ""}`} inputMode="numeric" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} />
          {errors.capacityPerSlot && <span className="field-error">{errors.capacityPerSlot}</span>}
        </div>
        <div className="field">
          <label className="label" htmlFor="col-name">
            Collection point name
          </label>
          <input id="col-name" className={`input ${errors["location.name"] ? "invalid" : ""}`} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          {errors["location.name"] && <span className="field-error">{errors["location.name"]}</span>}
        </div>
        <div className="field span2">
          <label className="label" htmlFor="col-ins">
            Instructions for customers
          </label>
          <textarea id="col-ins" className={`input ${errors["location.instructions"] ? "invalid" : ""}`} rows={3} maxLength={400} value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} />
          {errors["location.instructions"] && <span className="field-error">{errors["location.instructions"]}</span>}
        </div>
      </div>
      <dl className="detail-list" style={{ margin: "6px 0 14px" }}>
        <dt>Collection days</dt>
        <dd>{days(value.weekdays)}</dd>
        <dt>Time slots</dt>
        <dd>{value.slots.map((x) => x.label).join(" · ") || "None"}</dd>
      </dl>
      <SaveBar saving={saving} error={formError} />
    </form>
  );
}

function Products({ s }: { s: BusinessSettings }) {
  const fr = s.products.frozen;
  return (
    <div className="card pad">
      <div className="card-title" style={{ marginBottom: 12 }}>
        Product ranges
      </div>
      <div className="row wrap" style={{ gap: 10, marginBottom: 12 }}>
        <span className={`badge ${fr.enabled ? "b-green" : "b-amber"}`}>Frozen range: {fr.enabled ? "on sale" : "paused"}</span>
        {fr.updatedBy && <span className="muted sm">Last changed by {fr.updatedBy}</span>}
      </div>
      <div className="info-strip">
        <Icon name="box" size="sm" />
        <span>
          The frozen range is switched on or off from the Products page (it is a single switch with its own safeguards), so it can't be changed from two places. See <Link href="/dashboard/products">Products</Link>.
        </span>
      </div>
    </div>
  );
}

function Commercial({ value, onSaved }: { value: BusinessSettings["commercial"]; onSaved: (c: BusinessSettings["commercial"]) => void }) {
  const { toast } = useShell();
  const [guest, setGuest] = useState(value.guestCheckout);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await administrationApi.saveCommercial({ guestCheckout: guest });
    setSaving(false);
    if (res.ok) {
      onSaved(res.data.commercial);
      toast(guest ? "Guest checkout is on" : "Customers must now sign in to check out");
    } else setError(res.data.error ?? "That couldn't be saved.");
  };
  return (
    <form className="card pad" onSubmit={submit} noValidate>
      <div className="card-title" style={{ marginBottom: 12 }}>
        Checkout
      </div>
      <div className="field">
        <label className="row" style={{ gap: 10 }}>
          <span className="switch green" style={{ margin: 0 }}>
            <input type="checkbox" role="switch" checked={guest} onChange={(e) => setGuest(e.target.checked)} aria-label="Allow guest checkout" />
            <span className="track" />
          </span>
          <span>Allow guest checkout</span>
        </label>
        <span className="hint">{guest ? "Customers can order without creating an account." : "Customers must sign in or register before they can check out."}</span>
      </div>
      <SaveBar saving={saving} error={error} />
    </form>
  );
}

function LoyaltyTab({ s, onEdit }: { s: BusinessSettings; onEdit: (section: "rewards" | "referral") => void }) {
  const r = s.loyalty.rewards;
  const ref = s.loyalty.referral;
  return (
    <div className="card pad">
      <div className="card-title" style={{ marginBottom: 12 }}>
        Loyalty &amp; referrals
      </div>
      <dl className="detail-list rule-list">
        <dt>Earning</dt>
        <dd>{r.pointsPerPound} points per £1 spent</dd>
        <dt>Redeeming</dt>
        <dd>
          100 points = {money(r.pointValuePence * 100)} · at least {r.minRedeemPoints} points
        </dd>
        <dt>Expiry</dt>
        <dd>{r.expiryMonths} months</dd>
        <dt>Bonus</dt>
        <dd>{r.doublePoints.active ? r.doublePoints.label : "No campaign running"}</dd>
        <dt>Referral</dt>
        <dd>
          {ref.referrerPoints} points for the referrer, {ref.friendPoints} for the friend, first order over {money(ref.minQualifyingOrderPence)}
        </dd>
      </dl>
      <div className="row wrap" style={{ gap: 10 }}>
        <button type="button" className="btn btn-primary" onClick={() => onEdit("rewards")}>
          Edit earning rules
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onEdit("referral")}>
          Edit referral rewards
        </button>
      </div>
    </div>
  );
}

function Integrations({ s }: { s: BusinessSettings }) {
  return (
    <div className="card pad">
      <div className="card-title" style={{ marginBottom: 12 }}>
        Connected services
      </div>
      <div className="table-wrap">
        <table className="table table-tight">
          <tbody>
            {s.integrations.map((i) => (
              <tr key={i.key}>
                <td className="td-strong">{i.name}</td>
                <td className="sm">{i.detail}</td>
                <td>
                  <span className={`badge ${i.connected ? "b-green" : "b-amber"}`}>{i.connected ? "Connected" : "Not connected"}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ok-strip" style={{ marginTop: 14 }}>
        <Icon name="lock" size="sm" />
        <span>
          Keys and passwords live only in the server's environment settings, never in the database or on this page. Stripe sends payment events to <code>{s.webhookPath}</code> on the API domain.
        </span>
      </div>
    </div>
  );
}
