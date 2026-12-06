import type { ReactNode } from "react";

/** Shared frame for the sign-in and change-password screens (same look as the design reference's login). */
export function AuthCard({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-top">
          <div className="brandline">
            <div className="monogram" aria-hidden="true">CC</div>
            <div>
              <div className="brandname">Curry Crafted</div>
              <div className="brandsub">Admin Dashboard</div>
            </div>
          </div>
          <p className="login-intro">
            Central business management &amp; operations system — products, orders, fulfilment, customers, subscriptions and enquiries on one shared
            backend.
          </p>
        </div>
        <div className="login-body">
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 20, marginBottom: 4, color: "var(--forest)" }}>{title}</h1>
          <p className="muted sm" style={{ marginBottom: 16 }}>
            {sub}
          </p>
          {children}
        </div>
      </div>
    </main>
  );
}
