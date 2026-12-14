import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";

/** Shared frame for the staff sign-in, password-reset and change-password screens: brand artwork beside the form. */
export function AuthCard({ title, sub, children, footer }: { title: string; sub: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="auth-split">
      <aside className="auth-art">
        {/* The artwork already carries the logo and "Admin Console"; only the headline is set as live text. */}
        {/* biome-ignore lint/performance/noImgElement: static brand artwork, sized by CSS */}
        <img className="auth-art-img" src="/brand/auth-admin.webp" width={1268} height={1241} alt="Curry Crafted Admin Console" fetchPriority="high" decoding="async" />
        <h2 className="auth-headline">
          Run Curry Crafted <em>with confidence.</em>
        </h2>
      </aside>

      <section className="auth-pane">
        <div className="auth-box">
          <div className="auth-mobile-logo">
            <BrandLogo variant="stacked" width={120} />
          </div>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-sub">{sub}</p>
          {children}
          {footer && <div className="auth-foot">{footer}</div>}
        </div>
        <p className="auth-copy">© {new Date().getFullYear()} Curry Crafted. Authorised staff only.</p>
      </section>
    </main>
  );
}
