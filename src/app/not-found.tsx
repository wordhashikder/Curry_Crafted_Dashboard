import Link from "next/link";

export default function NotFound() {
  return (
    <div className="login-page">
      <div className="card" style={{ maxWidth: 420, width: "100%" }}>
        <div className="empty">
          <h4>Page not found</h4>
          <p>This admin page does not exist.</p>
          <Link className="btn btn-primary" href="/dashboard">
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
