"use client";

import { type ReactNode, useEffect, useRef } from "react";

export type ConfirmRequest = {
  title: string;
  body: ReactNode;
  okLabel: string;
  danger: boolean;
  run: () => Promise<void>;
};

/** The reference design's confirmation box: Cancel + one action. Escape cancels. */
export function ConfirmDialog({ request, busy, onCancel, onConfirm }: { request: ConfirmRequest; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  return (
    <div className="overlay top">
      <div className="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-body">
        <h4 id="confirm-title">{request.title}</h4>
        <p id="confirm-body">{request.body}</p>
        <div className="row" style={{ justifyContent: "flex-end", gap: 10 }}>
          <button type="button" className="btn btn-ghost" ref={cancelRef} onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`btn ${request.danger ? "btn-danger" : "btn-primary"}`} onClick={onConfirm} disabled={busy} data-confirm>
            {busy ? "Working…" : request.okLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
