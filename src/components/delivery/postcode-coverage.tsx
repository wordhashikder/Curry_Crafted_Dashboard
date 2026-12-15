"use client";

import { useState } from "react";
import { useShell } from "@/components/admin-shell";
import { Icon } from "@/components/icons";
import { ordersApi, type Postcode, type PostcodeList } from "@/lib/orders";

/** Chilled delivery coverage: which postcode areas customers can order to. Frozen is UK-wide and set elsewhere. */
export function PostcodeCoverage({ initial, canEdit }: { initial: PostcodeList; canEdit: boolean }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [prefix, setPrefix] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const reload = async () => {
    const res = await ordersApi.postcodes();
    if (res.ok) setData(res.data);
  };

  const toggle = async (p: Postcode, active: boolean) => {
    setBusy(p.prefix);
    const res = await ordersApi.setPostcodeActive(p.prefix, active);
    setBusy(null);
    toast(res.ok ? `${p.prefix} ${active ? "is now covered" : "is no longer covered"}` : (res.data.error ?? "That change couldn't be saved."));
    await reload();
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = prefix.trim().toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z]{1,2}\d{0,2}[A-Z]?$/.test(clean)) {
      setError("Enter a postcode area (such as DY) or outward code (such as DY9).");
      return;
    }
    setAdding(true);
    setError(null);
    const res = await ordersApi.addPostcode(clean, label.trim());
    setAdding(false);
    if (res.ok) {
      setPrefix("");
      setLabel("");
      toast(`${clean} added. Customers there can now order chilled food.`);
      await reload();
    } else {
      const fields = (res.data as { fields?: Record<string, string> }).fields;
      setError(fields?.prefix ?? res.data.error ?? "That postcode couldn't be added.");
    }
  };

  return (
    <>
      <div className="info-strip mb16">
        <Icon name="alert" size="sm" />
        <span>
          Customers can order chilled food to the {data.active} active postcodes below (of {data.total}). Switching one off stops new orders there straight away; existing orders are not affected. Postcodes can be switched off but never deleted.
        </span>
      </div>
      {!canEdit && (
        <div className="info-strip mb16">
          <Icon name="alert" size="sm" />
          <span>You can view the coverage. Only a Super Admin can change it.</span>
        </div>
      )}
      {canEdit && (
        <form className="card mb16" style={{ padding: 16 }} onSubmit={add} noValidate>
          <div className="row wrap" style={{ gap: 10, alignItems: "flex-end" }}>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="pc-prefix">Postcode</label>
              <input id="pc-prefix" className={`input ${error ? "invalid" : ""}`} style={{ width: 130 }} value={prefix} maxLength={5} placeholder="e.g. WV14" onChange={(e) => setPrefix(e.target.value)} />
            </div>
            <div className="field" style={{ margin: 0, flex: "1 1 200px" }}>
              <label className="label" htmlFor="pc-label">Area name (optional)</label>
              <input id="pc-label" className="input" value={label} maxLength={80} placeholder="e.g. Bilston" onChange={(e) => setLabel(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={adding}>
              <Icon name="plus" size="sm" />
              {adding ? "Adding…" : "Add postcode"}
            </button>
          </div>
          {error && <div className="field-error" style={{ marginTop: 8 }} role="alert">{error}</div>}
        </form>
      )}
      <div className="card">
        <div className="postcode-grid">
          {data.postcodes.map((p) => (
            <div key={p.prefix} className={`postcode-tile ${p.active ? "" : "off"}`}>
              <div>
                <div className="td-strong">{p.prefix}</div>
                <div className="muted xs">{p.label || "—"}</div>
              </div>
              <label className="switch green" style={{ margin: 0, opacity: busy === p.prefix ? 0.6 : 1 }}>
                <input type="checkbox" role="switch" aria-label={`${p.prefix} is covered`} checked={p.active} disabled={!canEdit || busy === p.prefix} onChange={(e) => toggle(p, e.target.checked)} />
                <span className="track" />
              </label>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
