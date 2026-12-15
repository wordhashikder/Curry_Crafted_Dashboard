"use client";

import { type ReactNode, useEffect, useId } from "react";
import { Icon } from "@/components/icons";

/** The reference design's modal: title bar, scrolling body, footer buttons. Escape closes it unless something is saving. */
export function Modal({ title, onClose, children, footer, wide, busy }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; busy?: boolean }) {
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  return (
    <div className="overlay">
      <div className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby={id}>
        <div className="modal-head">
          <h3 id={id}>{title}</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} disabled={busy} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Previous / next page buttons with "Page 2 of 5". Renders nothing for a single page. */
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="pager">
      <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <Icon name="chevL" size="sm" />
      </button>
      <span className="muted sm" style={{ padding: "0 8px" }}>
        Page {page} of {pages}
      </span>
      <button type="button" aria-label="Next page" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        <Icon name="chevR" size="sm" />
      </button>
    </div>
  );
}

/** A red "couldn't load" strip with a Retry button. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="warn-strip" style={{ margin: "12px 16px 0" }} role="alert">
      <Icon name="alert" size="sm" />
      <span>
        {message}{" "}
        <button type="button" className="btn btn-ghost btn-xs" onClick={onRetry}>
          Retry
        </button>
      </span>
    </div>
  );
}

/** Page title block, taken from the sidebar entry so the wording stays in one place. */
export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h2 className="page-title">{title}</h2>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {children && <div className="row wrap" style={{ gap: 10 }}>{children}</div>}
    </div>
  );
}

/** Forbidden page for a role without access (the backend enforces it, this only explains). */
export function NoAccess({ module, message }: { module: string; message?: string }) {
  return (
    <div className="card">
      <div className="empty">
        <h4>No access to {module}</h4>
        <p>{message ?? "Your role doesn't have access to this."}</p>
      </div>
    </div>
  );
}
