import type { IconName } from "@/components/icons";

/** Sidebar navigation, in the order and grouping of the admin design reference. */
export type NavItem = { slug: string; label: string; icon: IconName; title: string; sub: string };
export type NavGroup = { group: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  { group: "Overview", items: [
    { slug: "dashboard", label: "Dashboard", icon: "grid", title: "Dashboard", sub: "Business-wide overview — every figure is computed from the central database records shared with the Public Website and Customer Dashboard." },
  ] },
  { group: "Catalogue", items: [
    { slug: "products", label: "Products", icon: "box", title: "Products", sub: "Complete catalogue control — content, food information, pricing, availability and the chilled/frozen ranges. Changes propagate to the Public Website through the shared backend." },
    { slug: "categories", label: "Categories", icon: "folder", title: "Categories", sub: "Category structure, display order and activation. Public-website category counts are calculated dynamically from live products." },
    { slug: "bundles", label: "Bundles", icon: "gift", title: "Bundles", sub: "Create bundles with the same build-your-bundle flow customers complete on the Public Website — ordered steps, category options, pick counts, premium supplements and live savings." },
    { slug: "meal-plans", label: "Meal Plans", icon: "cal", title: "Meal Plans", sub: "Subscription offerings — five-day boxes and seven-day plans. Unconfirmed prices and billing terms stay marked “TBC” until the client approves them." },
    { slug: "subscriptions", label: "Subscriptions", icon: "repeat", title: "Subscriptions", sub: "Customers' meal-plan subscriptions. Pause, resume, skip the next box or cancel a plan, and see each customer's plan at a glance." },
  ] },
  { group: "Orders & Fulfilment", items: [
    { slug: "orders", label: "All Orders", icon: "receipt", title: "All Orders", sub: "Every order from the shared database — registered customers and guests, with historical product and price snapshots preserved exactly as purchased." },
    { slug: "group-orders", label: "Group Orders", icon: "users", title: "Group Orders", sub: "Shared baskets started by customers: who organised each one, who joined, and what the basket adds up to." },
    { slug: "production", label: "Production", icon: "cloche", title: "Production", sub: "Product-wise quantities calculated automatically from confirmed and eligible orders — bundle components included, never double-counted." },
    { slug: "packing", label: "Packing Lists", icon: "box", title: "Packing Lists", sub: "Customer-wise packing lists generated from confirmed orders — bundle contents, add-ons and supplements included. Packing status stays aligned with the order workflow." },
    { slug: "delivery", label: "Delivery Management", icon: "truck", title: "Delivery Management", sub: "Daily delivery operations, postcode coverage, and your delivery days, time slots and charges." },
  ] },
  { group: "Customers", items: [
    { slug: "customers", label: "Customer List", icon: "users", title: "Customer List", sub: "Registered customers with order history, loyalty balances, referrals, subscriptions and consent records — one shared record across all interfaces." },
    { slug: "guest-orders", label: "Guest Orders", icon: "user", title: "Guest Orders", sub: "Guest checkout and guest group-order participation. Guests are never auto-registered; a verified linking process runs if they later create an account." },
    { slug: "reviews", label: "Reviews", icon: "star", title: "Reviews", sub: "Customer reviews written after a completed order. Approve or reject each one, and decide when the “What Our Customers Say” section appears on the website homepage." },
    { slug: "loyalty", label: "Loyalty", icon: "star", title: "Loyalty", sub: "Points, account credit and bonus campaigns — configured once, applied consistently across the website, basket, checkout and Customer Dashboard." },
    { slug: "referrals", label: "Referrals", icon: "share", title: "Referrals", sub: "Referral codes, reward conditions and activity. Rewards are linked to the correct customers with duplicate prevention enforced in the backend." },
  ] },
  { group: "Business", items: [
    { slug: "wholesale", label: "Wholesale & Trade", icon: "brief", title: "Wholesale & Trade", sub: "Restaurants, farm shops, delicatessens and retailers. Enquiry-first at launch, with business accounts and configurable wholesale pricing." },
    { slug: "corporate-catering", label: "Corporate Catering", icon: "cloche", title: "Corporate Catering", sub: "Enquiry and quotation-based at launch — no automated corporate checkout." },
    { slug: "outside-catering", label: "Outside Catering", icon: "sun", title: "Outside Catering", sub: "Personalised quotations for events — enquiry-based." },
    { slug: "partnerships", label: "Partnerships", icon: "link", title: "Partnerships", sub: "Business partnership enquiries with applicant review, notes and outcomes." },
    { slug: "white-label", label: "White-label", icon: "tag", title: "White-label Supply", sub: "Private-label enquiries with quantity estimates and MOQ tracking. Full portal not required at launch." },
  ] },
  { group: "Marketing", items: [
    { slug: "promotions", label: "Promotions", icon: "percent", title: "Promotions", sub: "Central promotional campaigns — codes, eligibility, scopes and limits. All discount calculations run on the backend." },
    { slug: "newsletter", label: "Newsletter", icon: "mail", title: "Newsletter", sub: "Subscriber management with marketing consent, export and unsubscribe tracking. Customers are never subscribed without appropriate consent." },
  ] },
  { group: "Website", items: [
    { slug: "cms-faqs", label: "FAQs", icon: "help", title: "FAQs", sub: "FAQ items with categories and display order — only active items appear on the Public Website." },
  ] },
  { group: "Finance", items: [
    { slug: "payments", label: "Payments", icon: "card", title: "Payments", sub: "Stripe payment records from the client's own Stripe account — verified via webhooks, never from frontend success messages." },
    { slug: "refunds", label: "Refunds", icon: "undo", title: "Refunds", sub: "Authorised refund workflows through Stripe — every refund is permission-controlled and audit-logged." },
    { slug: "reports", label: "Reports", icon: "chart", title: "Reports", sub: "Sales, product and operational reporting in one place — computed from real order records, exportable for finance." },
  ] },
  { group: "Administration", items: [
    { slug: "staff", label: "Staff & Roles", icon: "shield", title: "Staff & Roles", sub: "Staff accounts, role assignment and the permission matrix. Permissions are enforced by the backend API — the interface only mirrors them." },
    { slug: "settings", label: "Business Settings", icon: "gear", title: "Business Settings", sub: "Central configuration used by the backend everywhere — general, delivery, collection, product, commercial and loyalty settings." },
  ] },
];

/** Icon shown beside each collapsible sidebar section. */
export const GROUP_ICONS: Record<string, IconName> = {
  Catalogue: "box",
  "Orders & Fulfilment": "receipt",
  Customers: "users",
  Business: "brief",
  Marketing: "percent",
  Website: "store",
  Finance: "card",
  Administration: "shield",
};

export const NAV_ITEMS: NavItem[] = NAV.flatMap((g) => g.items);

/** Each person's own account page. It sits at the foot of the sidebar rather than in a section, so it is kept apart from NAV. */
export const SETTINGS_ITEM: NavItem = {
  slug: "account",
  label: "Settings",
  icon: "gear",
  title: "Settings",
  sub: "Your own account: your name, your password and where you are signed in.",
};

export function hrefFor(slug: string): string {
  return slug === "dashboard" ? "/dashboard" : `/dashboard/${slug}`;
}

export function navItemForPath(pathname: string): NavItem | undefined {
  const slug = pathname.replace(/\/+$/, "").split("/")[2] ?? "dashboard";
  return NAV_ITEMS.find((i) => i.slug === slug) ?? (slug === SETTINGS_ITEM.slug ? SETTINGS_ITEM : undefined);
}
