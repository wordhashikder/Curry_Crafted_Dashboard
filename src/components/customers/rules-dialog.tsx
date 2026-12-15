"use client";

import { useState } from "react";
import { useShell } from "@/components/admin-shell";
import { Modal } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { poundsToPence, penceToInput } from "@/lib/download";
import { type RewardRules, customersApi } from "@/lib/customers";
import { failure, whole } from "@/lib/ui";

type Form = { pointsPerPound: string; pointValue: string; minRedeem: string; expiry: string; doubleActive: boolean; doubleLabel: string; referrer: string; friend: string; minOrder: string };
type Errors = Partial<Record<keyof Form, string>>;

const FIELD_MAP: Record<string, keyof Form> = {
  "rewards.pointsPerPound": "pointsPerPound",
  "rewards.pointValuePence": "pointValue",
  "rewards.minRedeemPoints": "minRedeem",
  "rewards.expiryMonths": "expiry",
  "rewards.doublePoints": "doubleLabel",
  "rewards.doublePoints.label": "doubleLabel",
  "referral.referrerPoints": "referrer",
  "referral.friendPoints": "friend",
  "referral.minQualifyingOrderPence": "minOrder",
};

function toForm(r: RewardRules): Form {
  return {
    pointsPerPound: String(r.rewards.pointsPerPound),
    pointValue: String(r.rewards.pointValuePence),
    minRedeem: String(r.rewards.minRedeemPoints),
    expiry: String(r.rewards.expiryMonths),
    doubleActive: r.rewards.doublePoints.active,
    doubleLabel: r.rewards.doublePoints.label,
    referrer: String(r.referral.referrerPoints),
    friend: String(r.referral.friendPoints),
    minOrder: penceToInput(r.referral.minQualifyingOrderPence),
  };
}

/** Edit the earning/redemption rules (section "rewards") or the referral rewards (section "referral"). Saved rules apply to the website at once. */
export function RulesDialog({ rules, section, onClose, onSaved }: { rules: RewardRules; section: "rewards" | "referral"; onClose: () => void; onSaved: (r: RewardRules) => void }) {
  const { toast } = useShell();
  const [form, setForm] = useState<Form>(toForm(rules));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const formId = "rules-form";
  const rewards = section === "rewards";

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Errors = {};
    const ppp = whole(form.pointsPerPound);
    const val = whole(form.pointValue);
    const min = whole(form.minRedeem);
    const exp = whole(form.expiry);
    const ref = whole(form.referrer);
    const fr = whole(form.friend);
    const mo = poundsToPence(form.minOrder);
    if (rewards) {
      if (ppp === null || ppp < 0 || ppp > 100) local.pointsPerPound = "Enter 0 to 100 points per £1.";
      if (val === null || val < 1 || val > 100) local.pointValue = "Enter 1 to 100 pence per point.";
      if (min === null || min < 1) local.minRedeem = "Enter the smallest number of points that can be used.";
      if (exp === null || exp < 1 || exp > 60) local.expiry = "Enter 1 to 60 months.";
      if (form.doubleActive && form.doubleLabel.trim().length < 3) local.doubleLabel = "Describe the bonus so customers can see it.";
    } else {
      if (ref === null || ref > 10000) local.referrer = "Enter 0 to 10,000 points.";
      if (fr === null || fr > 10000) local.friend = "Enter 0 to 10,000 points.";
      if (mo === null) local.minOrder = "Enter an amount in pounds, for example 25.00.";
    }
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    const next: RewardRules = {
      rewards: rewards
        ? { pointsPerPound: ppp ?? 0, pointValuePence: val ?? 1, minRedeemPoints: min ?? 1, expiryMonths: exp ?? 12, doublePoints: { active: form.doubleActive, label: form.doubleLabel.trim() } }
        : rules.rewards,
      referral: rewards ? rules.referral : { referrerPoints: ref ?? 0, friendPoints: fr ?? 0, minQualifyingOrderPence: mo ?? 0 },
    };
    setSaving(true);
    setFormError(null);
    setErrors({});
    const res = await customersApi.saveRules(next);
    setSaving(false);
    if (res.ok) {
      toast(rewards ? "Earning and redemption rules saved" : "Referral rewards saved");
      onSaved(res.data.rules);
      return;
    }
    const f = failure(res.data);
    const mapped: Errors = {};
    for (const [k, v] of Object.entries(f.fields)) if (FIELD_MAP[k]) mapped[FIELD_MAP[k]] = v;
    setErrors(mapped);
    setFormError(f.message);
  };

  const num = (id: string, label: string, key: keyof Form, hint?: string, prefix?: string) => (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="row" style={{ gap: 6 }}>
        {prefix && <span className="muted">{prefix}</span>}
        <input id={id} className={`input ${errors[key] ? "invalid" : ""}`} inputMode="decimal" value={String(form[key])} onChange={(e) => set({ [key]: e.target.value } as Partial<Form>)} />
      </div>
      {errors[key] ? <span className="field-error">{errors[key]}</span> : hint && <span className="hint">{hint}</span>}
    </div>
  );

  return (
    <Modal
      title={rewards ? "Earning & redemption rules" : "Referral rewards"}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save rules"}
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
        <div className="info-strip mb16">
          <Icon name="alert" size="sm" />
          <span>New rules apply to the website, basket and checkout straight away. Points customers already hold keep their value. Every change is saved in the audit log.</span>
        </div>
        {rewards ? (
          <>
            <div className="form-grid">
              {num("rule-ppp", "Points earned per £1 spent", "pointsPerPound")}
              {num("rule-val", "Value of one point (pence)", "pointValue", "100 points are worth this many pounds: points × pence ÷ 100.")}
              {num("rule-min", "Minimum points to redeem", "minRedeem")}
              {num("rule-exp", "Points expire after (months)", "expiry")}
            </div>
            <div className="field">
              <span className="label">Bonus campaign</span>
              <label className="row" style={{ gap: 10 }}>
                <span className="switch green" style={{ margin: 0 }}>
                  <input type="checkbox" role="switch" checked={form.doubleActive} onChange={(e) => set({ doubleActive: e.target.checked })} aria-label="Double points campaign is on" />
                  <span className="track" />
                </span>
                <span>Double points on every order</span>
              </label>
              <input className={`input ${errors.doubleLabel ? "invalid" : ""}`} aria-label="Campaign wording shown to customers" value={form.doubleLabel} maxLength={80} onChange={(e) => set({ doubleLabel: e.target.value })} placeholder="Wording customers see, for example Double points this month" />
              {errors.doubleLabel ? <span className="field-error">{errors.doubleLabel}</span> : <span className="hint">Shown on the website while the campaign is on.</span>}
            </div>
          </>
        ) : (
          <div className="form-grid">
            {num("ref-referrer", "Points for the person who refers", "referrer")}
            {num("ref-friend", "Points for the friend who joins", "friend")}
            {num("ref-min", "Friend's first order must be at least", "minOrder", "The reward is released once their order is paid.", "£")}
          </div>
        )}
      </form>
    </Modal>
  );
}
