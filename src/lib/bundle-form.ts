/*
 * Bundle editor: the form's state, and the conversion to and from what the backend stores. Kept apart from the
 * component so it can be tested without a browser. Money is typed in pounds and sent as pence.
 */
import type { Bundle, BundleAddon, BundleConfig, BundleDish, BundleStep } from "./catalogue";
import { penceToInput, poundsToPence } from "./download";

export type Pick = { mode: "included" | "upgrade"; price: string };
export type FixedForm = { slug: string; label: string; qty: string };
export type StepForm = { title: string; subtitle: string; requiredQty: string; picks: Record<string, Pick> };
export type AddonForm = { title: string; price: string; was: string; qty: string; picks: Record<string, Pick> };
export type BundleForm = {
  name: string;
  range: "chilled" | "frozen";
  tagline: string;
  serves: string;
  description: string;
  price: string;
  was: string;
  mains: string;
  sides: string;
  sortOrder: string;
  image: string;
  structured: boolean;
  fixed: FixedForm[];
  steps: StepForm[];
  addons: AddonForm[];
};

export const EMPTY_STEP: StepForm = { title: "", subtitle: "", requiredQty: "1", picks: {} };

export function blankBundle(sortOrder: number): BundleForm {
  return { name: "", range: "chilled", tagline: "", serves: "", description: "", price: "", was: "", mains: "1", sides: "0", sortOrder: String(sortOrder), image: "", structured: true, fixed: [], steps: [{ ...EMPTY_STEP, picks: {} }], addons: [] };
}

function picksOf(step: BundleStep): Record<string, Pick> {
  const out: Record<string, Pick> = {};
  for (const s of step.includedSlugs) out[s] = { mode: "included", price: "" };
  for (const u of step.upgradeOptions) out[u.slug] = { mode: "upgrade", price: penceToInput(u.surchargePence) };
  return out;
}

export function toBundleForm(b: Bundle): BundleForm {
  const cfg = b.config;
  return {
    name: b.name,
    range: b.range,
    tagline: b.tagline,
    serves: b.serves,
    description: b.description,
    price: b.priceTbc ? "" : penceToInput(b.pricePence),
    was: b.originalPricePence ? penceToInput(b.originalPricePence) : "",
    mains: String(b.mainsCount),
    sides: String(b.sidesCount),
    sortOrder: String(b.sortOrder),
    image: b.image,
    structured: Boolean(cfg),
    fixed: (cfg?.fixedItems ?? []).map((f) => ({ slug: f.slug, label: f.label, qty: String(f.qty) })),
    steps: (cfg?.steps ?? []).map((s) => ({ title: s.title, subtitle: s.subtitle, requiredQty: String(s.requiredQty), picks: picksOf(s) })),
    addons: (cfg?.addons ?? []).map((a) => ({ title: a.title, price: penceToInput(a.pricePence), was: penceToInput(a.originalPricePence), qty: String(a.requiredQty), picks: Object.fromEntries(a.eligibleSlugs.map((s) => [s, { mode: "included" as const, price: "" }])) })),
  };
}

const whole = (s: string, min: number, max: number): number | null => (/^\d{1,4}$/.test(s.trim()) && Number(s) >= min && Number(s) <= max ? Number(s) : null);

/** Field-by-field problems found before sending (the backend checks everything again). Keys: name, price, was, mains, sides, sortOrder, config. */
export function bundleErrors(f: BundleForm): Record<string, string> {
  const e: Record<string, string> = {};
  if (f.name.trim().length < 2) e.name = "Enter the bundle name.";
  if (f.price.trim() !== "" && poundsToPence(f.price) === null) e.price = "Enter a price such as 19.99, or leave it empty for “Price TBC”.";
  if (f.was.trim() !== "" && poundsToPence(f.was) === null) e.was = "Enter the price before savings such as 29.99, or leave it empty.";
  const price = poundsToPence(f.price) ?? 0;
  const was = poundsToPence(f.was) ?? 0;
  if (price && was && was < price) e.was = "The price before savings can't be lower than the bundle price.";
  if (whole(f.mains, 0, 30) === null) e.mains = "Enter 0 to 30.";
  if (whole(f.sides, 0, 40) === null) e.sides = "Enter 0 to 40.";
  if (whole(f.sortOrder, 0, 999) === null) e.sortOrder = "Enter 0 to 999.";
  if (f.structured) {
    for (const [i, fx] of f.fixed.entries()) {
      if (!fx.slug || whole(fx.qty, 1, 20) === null) e.config = `Included dish ${i + 1} needs a dish and a quantity from 1 to 20.`;
    }
    for (const [i, s] of f.steps.entries()) {
      if (!s.title.trim()) e.config = `Step ${i + 1} needs a title.`;
      else if (whole(s.requiredQty, 1, 20) === null) e.config = `${s.title}: choose how many the customer picks (1 to 20).`;
      else if (Object.keys(s.picks).length === 0) e.config = `${s.title}: choose at least one dish.`;
      else if (Object.values(s.picks).some((p) => p.mode === "upgrade" && poundsToPence(p.price) === null)) e.config = `${s.title}: every paid upgrade needs a price such as 1.99.`;
    }
    for (const [i, a] of f.addons.entries()) {
      if (!a.title.trim()) e.config = `Add-on ${i + 1} needs a title.`;
      else if (poundsToPence(a.price) === null || poundsToPence(a.was) === null || whole(a.qty, 1, 20) === null) e.config = `${a.title}: enter both prices and a quantity from 1 to 20.`;
      else if (Object.keys(a.picks).length === 0) e.config = `${a.title}: choose at least one dish.`;
    }
  }
  return e;
}

/** The body of POST/PUT /admin/bundles. Call bundleErrors first. */
export function toBundlePayload(f: BundleForm) {
  let config: BundleConfig | null = null;
  if (f.structured) {
    config = {
      fixedItems: f.fixed.map((x) => ({ slug: x.slug, label: x.label.trim(), qty: Number(x.qty) })),
      steps: f.steps.map<BundleStep>((s) => ({
        title: s.title.trim(),
        subtitle: s.subtitle.trim(),
        requiredQty: Number(s.requiredQty),
        includedSlugs: Object.entries(s.picks).filter(([, p]) => p.mode === "included").map(([slug]) => slug),
        upgradeOptions: Object.entries(s.picks).filter(([, p]) => p.mode === "upgrade").map(([slug, p]) => ({ slug, surchargePence: poundsToPence(p.price) ?? 0 })),
      })),
      addons: f.addons.map<BundleAddon>((a) => ({ title: a.title.trim(), pricePence: poundsToPence(a.price) ?? 0, originalPricePence: poundsToPence(a.was) ?? 0, requiredQty: Number(a.qty), eligibleSlugs: Object.keys(a.picks) })),
    };
  }
  return {
    name: f.name.trim(),
    range: f.range,
    tagline: f.tagline.trim(),
    serves: f.serves.trim(),
    description: f.description.trim(),
    image: f.image,
    pricePence: poundsToPence(f.price) ?? 0,
    originalPricePence: poundsToPence(f.was) ?? 0,
    mainsCount: Number(f.mains),
    sidesCount: Number(f.sides),
    sortOrder: Number(f.sortOrder),
    config,
  };
}

/** Dishes a bundle of this range may use: the same range, or dishes sold in both. */
export function dishesFor(range: "chilled" | "frozen", dishes: BundleDish[]): BundleDish[] {
  return dishes.filter((d) => d.range === range || d.range === "both");
}

/** "Pick 2 · 12 options · +£1.99 upgrade" for the card. */
export function stepSummary(line: { title: string; requiredQty: number; options: number; upgrades: { name: string; surchargePence: number }[]; addonPence?: number }): string {
  const parts = [`${line.requiredQty === 1 ? "Pick 1" : `Pick ${line.requiredQty}`}`, `${line.options} ${line.options === 1 ? "option" : "options"}`];
  if (line.upgrades.length) {
    const min = Math.min(...line.upgrades.map((u) => u.surchargePence));
    parts.push(`${line.upgrades.length} upgrade${line.upgrades.length === 1 ? "" : "s"} from +£${(min / 100).toFixed(2)}`);
  }
  if (line.addonPence !== undefined) parts.push(`add-on £${(line.addonPence / 100).toFixed(2)}`);
  return parts.join(" · ");
}
