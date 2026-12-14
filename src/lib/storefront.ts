/*
 * Where catalogue photos that still live with the public website ("/images/...") are served from.
 *
 * STOREFRONT_URL must be set (runtime variable) on the dashboard in production, e.g. https://currycrafted.co.uk.
 * Without it there is nothing correct to point at, so photos fall back to a neutral placeholder and a warning is
 * logged. We never guess "http://localhost:3000" outside development: from a real website that is a blocked
 * mixed-content request to the visitor's own computer, which is why photos showed as broken images.
 */
let warned = false;

export function getStorefrontUrl(): string {
  const configured = process.env.STOREFRONT_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
  if (!warned) {
    warned = true;
    console.warn("[dashboard] STOREFRONT_URL is not set: catalogue photos stored with the website cannot be shown. Set it to the public website address.");
  }
  return "";
}
