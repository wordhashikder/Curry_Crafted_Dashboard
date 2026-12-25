"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { type ActivityEntry, type FollowUpState, cleanNote, followUpState, followUpText } from "@/lib/enquiries";
import { dayLabel, stamp } from "@/lib/download";

/** Shared by the Business enquiry modules: the demo-data notice, the follow-up control and the internal notes and activity list. */

/** Shown on every Business page while it runs on fixtures instead of the real enquiry API. */
export function DemoStrip({ children }: { children?: React.ReactNode }) {
  return (
    <div className="info-strip mb16" role="note">
      <Icon name="alert" size="sm" />
      <span>
        <b>Demo data.</b> {children ?? "These enquiries are fictional examples so the layout can be reviewed. Nothing here is saved, and changes are lost when the page is reloaded."}
      </span>
    </div>
  );
}

const FOLLOW_STYLE: Record<FollowUpState, string | undefined> = { none: undefined, overdue: "var(--red)", today: "var(--amber)", upcoming: undefined };

/** A follow-up date in a table cell: red when overdue (with the date underneath), amber when due today. `closed` enquiries need no follow-up. */
export function FollowUpCell({ date, today, closed }: { date: string | null; today: string; closed?: boolean }) {
  if (closed) return <span className="muted sm">—</span>;
  const state = followUpState(date, today);
  if (state === "none") return <span className="muted sm">—</span>;
  if (state === "overdue") {
    return (
      <>
        <div className="sm" style={{ color: FOLLOW_STYLE.overdue, fontWeight: 700 }}>
          Overdue
        </div>
        <div className="muted xs">{dayLabel(date)}</div>
      </>
    );
  }
  return (
    <span className="sm" style={{ color: FOLLOW_STYLE[state], fontWeight: state === "today" ? 700 : undefined }}>
      {followUpText(date, today)}
    </span>
  );
}

/** Set or clear the follow-up date. Disabled once an enquiry is closed. */
export function FollowUpField({ id, value, today, disabled, onSave }: { id: string; value: string | null; today: string; disabled?: boolean; onSave: (date: string | null) => void }) {
  const [draft, setDraft] = useState(value ?? "");
  const changed = draft !== (value ?? "");
  return (
    <div className="field" style={{ minWidth: 0 }}>
      <label className="label" htmlFor={id}>
        Follow-up date
      </label>
      <div className="row" style={{ gap: 8 }}>
        <input id={id} type="date" className="input" style={{ flex: 1, minWidth: 0 }} value={draft} min={today} disabled={disabled} onChange={(e) => setDraft(e.target.value)} />
        <button type="button" className="btn btn-ghost" disabled={disabled || !changed || !/^\d{4}-\d{2}-\d{2}$/.test(draft)} onClick={() => onSave(draft)}>
          Save
        </button>
        {value && (
          <button
            type="button"
            className="btn btn-ghost"
            disabled={disabled}
            onClick={() => {
              setDraft("");
              onSave(null);
            }}
          >
            Clear
          </button>
        )}
      </div>
      <span className="hint">{disabled ? "Closed enquiries have no follow-up. Reopen it to set one." : value ? followUpText(value, today) : "No follow-up set."}</span>
    </div>
  );
}

const KIND_LABEL: Record<ActivityEntry["kind"], string> = { received: "Received", status: "Status", note: "Note", sample: "Samples", followup: "Follow-up", quotation: "Quotation", checklist: "Checklist" };

/** Internal notes box plus the history of everything that happened to an enquiry, newest first. Notes are for staff only. */
export function NotesAndActivity({ entries, onAddNote, canAdd = true }: { entries: ActivityEntry[]; onAddNote: (note: string) => void; canAdd?: boolean }) {
  const [draft, setDraft] = useState("");
  const note = cleanNote(draft);
  const ordered = [...entries].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <>
      <div className="sect-label">Internal notes &amp; activity</div>
      {canAdd ? (
        <div className="field">
          <label className="label" htmlFor="enq-note">
            Add an internal note
          </label>
          <textarea id="enq-note" className="input" rows={3} maxLength={2000} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Only staff can see notes. For example: what was agreed on a call." />
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="hint">{draft.length > 0 ? `${draft.length} / 2000` : "Not shared with the business."}</span>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={!note}
              onClick={() => {
                if (!note) return;
                onAddNote(note);
                setDraft("");
              }}
            >
              Add note
            </button>
          </div>
        </div>
      ) : (
        <p className="muted xs" style={{ marginTop: 0 }}>
          Only staff who manage enquiries can add notes. They are never shown to the business.
        </p>
      )}
      <ul className="history" aria-label="Activity history">
        {ordered.map((a) => (
          <li key={a.id}>
            <span className={`badge ${a.kind === "note" ? "b-gold" : "b-gray"}`}>{KIND_LABEL[a.kind]}</span>{" "}
            <span className={a.kind === "note" ? "" : "td-strong"} style={a.kind === "note" ? { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } : undefined}>
              {a.text}
            </span>
            <div className="muted xs">
              {a.by} · {stamp(a.at)}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
