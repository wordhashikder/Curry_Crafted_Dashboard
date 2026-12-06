"use client";

import { Icon } from "@/components/icons";

/** Shown inside the admin shell when the backend can't complete a request for this page. */
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card err-card">
      <div className="empty">
        <span className="em-ic" style={{ background: "var(--redbg)", color: "var(--red)" }}>
          <Icon name="alert" size="lg" />
        </span>
        <h4>Couldn&apos;t load this page</h4>
        <p>{error.digest ? "The server couldn't complete this request. Please try again." : error.message}</p>
        <button className="btn btn-primary" type="button" onClick={reset}>
          <Icon name="refresh" />
          Retry
        </button>
      </div>
    </div>
  );
}
