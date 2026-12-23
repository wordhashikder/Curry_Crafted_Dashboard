/** Same rule as the website: https, mailto, tel and this site's own pages. */
export function normaliseLink(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^https:\/\/\S+$/i.test(v) || /^mailto:\S+$/i.test(v) || /^tel:[+\d\s()-]+$/i.test(v) || /^\/(?!\/)\S*$/.test(v)) return v;
  if (/^http:\/\/\S+$/i.test(v)) return v.replace(/^http:/i, "https:");
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(v)) return `mailto:${v}`;
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)) return `https://${v}`;
  return null;
}

