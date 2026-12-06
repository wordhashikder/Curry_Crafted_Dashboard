"use client";

/** Fallback when the admin can't load at all (usually: the backend can't be reached). */
export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="login-page">
      <div className="card" style={{ maxWidth: 420, width: "100%" }}>
        <div className="empty">
          <h4>Couldn&apos;t load the Admin Dashboard</h4>
          <p>The Curry Crafted server can&apos;t be reached right now. Please try again shortly.</p>
          <button className="btn btn-primary" type="button" onClick={reset}>
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}
