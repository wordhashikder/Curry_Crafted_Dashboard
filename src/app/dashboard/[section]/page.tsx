import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { NAV_ITEMS } from "@/lib/nav";

type Params = { params: Promise<{ section: string }> };

// Modules that are built have their own route folder (Dashboard, Catalogue, Orders & Fulfilment, Customers, Marketing, Website, Finance, Administration, Wholesale & Trade, Corporate Catering, Outside Catering, Partnerships, White-label); the rest are placeholders.
const BUILT = new Set(["dashboard", "products", "categories", "bundles", "meal-plans", "subscriptions", "orders", "group-orders", "production", "packing", "delivery", "wholesale", "corporate-catering", "outside-catering", "partnerships", "white-label", "reviews", "customers", "guest-orders", "loyalty", "referrals", "promotions", "newsletter", "cms-faqs", "payments", "refunds", "reports", "staff", "settings"]);
const sections = () => NAV_ITEMS.filter((i) => !BUILT.has(i.slug));

export function generateStaticParams() {
  return sections().map((i) => ({ section: i.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { section } = await params;
  const item = sections().find((i) => i.slug === section);
  return { title: item?.title ?? "Not found" };
}

/** Placeholder for every sidebar module not built yet (all except the built modules), by design. */
export default async function SectionPlaceholder({ params }: Params) {
  const { section } = await params;
  const item = sections().find((i) => i.slug === section);
  if (!item) notFound();

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">{item.title}</h2>
          <p className="page-sub">{item.sub}</p>
        </div>
      </div>
      <div className="card">
        <div className="empty">
          <span className="em-ic">
            <Icon name={item.icon} size="lg" />
          </span>
          <h4>{item.title} is coming soon</h4>
          <p>This module is part of the admin design and will be built in a later phase. Nothing here is connected yet.</p>
          <Link className="btn btn-ghost" href="/dashboard">
            Back to Dashboard
          </Link>
        </div>
      </div>
    </>
  );
}
