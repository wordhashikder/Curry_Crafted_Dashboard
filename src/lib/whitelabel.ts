/*
 * White-label Supply: enquiries from businesses that want Curry Crafted food sold under their own brand.
 * This file holds the types, the demo data and the pure functions the screen uses (filter, count, change, export).
 *
 * DEMO PHASE: there is no white-label enquiry API yet, so the page runs on the clearly labelled fixtures below. Nothing here is saved.
 * When the API exists, replace `demoWhiteLabel()` with a fetch and each `with…` change function with its API call.
 *
 * On purpose, nothing here defines prices, minimum order quantities (MOQ), production capabilities, contracts or commitments.
 * Packaging, labelling, product, quantity and frequency are only what the enquirer says they want. Whether and how any of it can be met
 * is decided later, by people. The quantity bands exist only to filter the list: they are not price breaks, tiers or minimums.
 * Review checks only record that staff looked at something; ticking one approves nothing.
 */
import { addDays } from "./dates";
import { dayLabel } from "./download";
import { activity, type ActivityEntry, csvText, demoStamp, followUpState } from "./enquiries";

export const BUSINESS_TYPES = ["Food brand or producer", "Restaurant or café group", "Retailer or shop", "Online food seller", "Corporate or catering company", "Other"] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

/** Where the enquirer's business is today, as they describe it. */
export const STAGES = ["Already trading", "Launching soon", "Still planning"] as const;
export type Stage = (typeof STAGES)[number];

/** How they picture the packaging. These are wishes, not options Curry Crafted has promised. */
export const PACKAGING_NEEDS = ["Their label on Curry Crafted packaging", "Their own packaging design", "Branded sleeve or box", "Plain packaging, labels only", "Packaging advice needed", "Not decided yet"] as const;
export type PackagingNeed = (typeof PACKAGING_NEEDS)[number];

/** What they would want printed or shown on the pack. Requests only. */
export const LABEL_NEEDS = ["Their logo and brand name", "Barcode", "Allergen information", "Ingredients list", "Nutrition information", "Cooking instructions", "Best-before date"] as const;

/** How they want the food itself to come about. */
export const PRODUCT_ROUTES = ["Existing dishes under their brand", "Adapted version of an existing dish", "Their own recipe", "A new dish developed together", "Not sure yet"] as const;
export type ProductRoute = (typeof PRODUCT_ROUTES)[number];

export const FREQUENCIES = ["One-off order", "Weekly", "Fortnightly", "Monthly", "Seasonal or occasional", "Not sure yet"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

/** When they would like to start, as they put it. It is a wish, not a plan. */
export const START_TIMES = ["As soon as possible", "Within three months", "More than three months away", "No fixed timing"] as const;
export type StartTime = (typeof START_TIMES)[number];

/** Bands for filtering the list by the quantity the enquirer estimated. Not price breaks, tiers or minimums. */
export const QUANTITY_BANDS = [
  { value: "s", label: "Up to 100 portions", test: (n: number) => n <= 100 },
  { value: "m", label: "101 to 500 portions", test: (n: number) => n >= 101 && n <= 500 },
  { value: "l", label: "501 to 2,000 portions", test: (n: number) => n >= 501 && n <= 2000 },
  { value: "xl", label: "Over 2,000 portions", test: (n: number) => n > 2000 },
] as const;
export type QuantityBand = (typeof QUANTITY_BANDS)[number]["value"];

export const STATUSES = [
  { value: "new", label: "New" },
  { value: "review", label: "Under review" },
  { value: "info", label: "Awaiting information" },
  { value: "talks", label: "In discussion" },
  { value: "quoted", label: "Quotation sent" },
  { value: "forward", label: "Taken forward" },
  { value: "declined", label: "Not taking forward" },
] as const;
export type Status = (typeof STATUSES)[number]["value"];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.value, s.label])) as Record<Status, string>;
const OPEN: readonly Status[] = ["new", "review", "info", "talks", "quoted"];
export const isOpen = (s: Status): boolean => OPEN.includes(s);
/** Statuses where missing details still matter (once a quotation is out or the enquiry is closed, the gaps are no longer the next job). */
const GATHERING: readonly Status[] = ["new", "review", "info", "talks"];

/** What staff looked at while reviewing the requirements. Ticking one only records that it was done. */
export const CHECKS = [
  { key: "business", label: "Business details checked" },
  { key: "packaging", label: "Packaging requirements reviewed" },
  { key: "products", label: "Product requirements reviewed" },
  { key: "quantity", label: "Quantities and supply frequency discussed" },
  { key: "labels", label: "Labelling needs reviewed" },
] as const;
export type CheckKey = (typeof CHECKS)[number]["key"];
export type Checks = Record<CheckKey, boolean>;
export const checksDone = (c: Checks): number => CHECKS.filter((x) => c[x.key]).length;

export type WhiteLabelEnquiry = {
  id: number;
  ref: string;
  business: string;
  businessType: BusinessType;
  stage: Stage;
  /** Host name or address, as typed. Only turned into a link by `websiteHref`. */
  website: string | null;
  town: string;
  postcode: string;
  contactName: string;
  jobTitle: string;
  email: string;
  phone: string;
  packaging: PackagingNeed;
  labelNeeds: string[];
  packagingNotes: string;
  productRoute: ProductRoute;
  /** The dishes or product ideas they named, in their words. */
  products: string[];
  dietary: string[];
  productNotes: string;
  /** Portions they estimate wanting each time, or null when they didn't say. */
  quantity: number | null;
  frequency: Frequency;
  start: StartTime;
  message: string;
  status: Status;
  checks: Checks;
  followUpOn: string | null;
  receivedAt: string;
  activity: ActivityEntry[];
};

export type Filters = {
  q: string;
  status: "all" | Status;
  businessType: "all" | BusinessType;
  packaging: "all" | PackagingNeed;
  frequency: "all" | Frequency;
  quantity: "all" | QuantityBand | "unknown";
  sort: "newest" | "followup" | "quantity" | "name";
  page: number;
};
export const DEFAULT_FILTERS: Filters = { q: "", status: "all", businessType: "all", packaging: "all", frequency: "all", quantity: "all", sort: "newest", page: 1 };
export const PAGE_SIZE = 8;

export function quantityText(e: Pick<WhiteLabelEnquiry, "quantity">): string {
  return e.quantity === null ? "Not given" : `${e.quantity.toLocaleString("en-GB")} ${e.quantity === 1 ? "portion" : "portions"}`;
}

export const locationText = (e: Pick<WhiteLabelEnquiry, "town" | "postcode">): string => `${e.town} ${e.postcode}`.trim();

/**
 * What the enquirer has not yet told us that staff need before they can talk about anything else: how much, how often,
 * what packaging and what food. Only for enquiries still being gathered. "Packaging advice needed" counts as an answer.
 */
export function missingDetails(e: Pick<WhiteLabelEnquiry, "status" | "quantity" | "frequency" | "packaging" | "products" | "productRoute">): string[] {
  if (!GATHERING.includes(e.status)) return [];
  const out: string[] = [];
  if (e.quantity === null) out.push("Quantity");
  if (e.frequency === "Not sure yet") out.push("Supply frequency");
  if (e.packaging === "Not decided yet") out.push("Packaging");
  if (e.products.length === 0 && e.productRoute === "Not sure yet") out.push("Products");
  return out;
}

/* ---- Filtering ---- */

function matchesText(e: WhiteLabelEnquiry, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [e.ref, e.business, e.businessType, e.contactName, e.email, e.town, e.postcode, ...e.products].some((v) => v.toLowerCase().includes(needle));
}

function matchesQuantity(e: WhiteLabelEnquiry, g: Filters["quantity"]): boolean {
  if (g === "all") return true;
  if (e.quantity === null) return g === "unknown";
  const band = QUANTITY_BANDS.find((b) => b.value === g);
  return band ? band.test(e.quantity) : false;
}

/** Everything except the status tab, so the tab counts always match what the other filters would show. */
function matchesOthers(e: WhiteLabelEnquiry, f: Filters): boolean {
  return matchesText(e, f.q) && (f.businessType === "all" || e.businessType === f.businessType) && (f.packaging === "all" || e.packaging === f.packaging) && (f.frequency === "all" || e.frequency === f.frequency) && matchesQuantity(e, f.quantity);
}

export function statusCounts(list: WhiteLabelEnquiry[], f: Filters): Record<"all" | Status, number> {
  const out = { all: 0, new: 0, review: 0, info: 0, talks: 0, quoted: 0, forward: 0, declined: 0 } as Record<"all" | Status, number>;
  for (const e of list) {
    if (!matchesOthers(e, f)) continue;
    out.all += 1;
    out[e.status] += 1;
  }
  return out;
}

export function filterWhiteLabel(list: WhiteLabelEnquiry[], f: Filters): WhiteLabelEnquiry[] {
  const rows = list.filter((e) => matchesOthers(e, f) && (f.status === "all" || e.status === f.status));
  const newest = (a: WhiteLabelEnquiry, b: WhiteLabelEnquiry) => b.receivedAt.localeCompare(a.receivedAt) || b.id - a.id;
  if (f.sort === "followup") {
    // Open enquiries with a follow-up first (soonest first), then open ones without, then finished ones.
    const rank = (e: WhiteLabelEnquiry) => (!isOpen(e.status) ? 2 : e.followUpOn ? 0 : 1);
    return rows.sort((a, b) => rank(a) - rank(b) || (a.followUpOn ?? "").localeCompare(b.followUpOn ?? "") || newest(a, b));
  }
  if (f.sort === "quantity") return rows.sort((a, b) => (b.quantity ?? -1) - (a.quantity ?? -1) || newest(a, b));
  if (f.sort === "name") return rows.sort((a, b) => a.business.localeCompare(b.business, "en-GB", { sensitivity: "base" }) || newest(a, b));
  return rows.sort(newest);
}

export type WhiteLabelPage = { rows: WhiteLabelEnquiry[]; total: number; page: number; pages: number };
export function pageOf(rows: WhiteLabelEnquiry[], page: number, size = PAGE_SIZE): WhiteLabelPage {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), total: rows.length, page: p, pages };
}

export type Kpis = { fresh: number; reviewing: number; missing: number; quotesOut: number; followUpsDue: number };
export function whiteLabelKpis(list: WhiteLabelEnquiry[], today: string): Kpis {
  const k: Kpis = { fresh: 0, reviewing: 0, missing: 0, quotesOut: 0, followUpsDue: 0 };
  for (const e of list) {
    if (e.status === "new") k.fresh += 1;
    if (e.status === "review" || e.status === "info") k.reviewing += 1;
    if (e.status === "quoted") k.quotesOut += 1;
    if (missingDetails(e).length > 0) k.missing += 1;
    const f = followUpState(e.followUpOn, today);
    if (isOpen(e.status) && (f === "overdue" || f === "today")) k.followUpsDue += 1;
  }
  return k;
}

/* ---- Changes. Each returns a new enquiry with a history entry; the screen decides who and when. ---- */

export function withStatus(e: WhiteLabelEnquiry, status: Status, by: string, at: string): WhiteLabelEnquiry {
  if (status === e.status) return e;
  return { ...e, status, activity: [...e.activity, activity("status", `Status changed from ${STATUS_LABEL[e.status]} to ${STATUS_LABEL[status]}`, by, at)] };
}

export function withFollowUp(e: WhiteLabelEnquiry, date: string | null, by: string, at: string): WhiteLabelEnquiry {
  if (date === e.followUpOn) return e;
  return { ...e, followUpOn: date, activity: [...e.activity, activity("followup", date ? `Follow-up set for ${dayLabel(date)}` : "Follow-up cleared", by, at)] };
}

export function withCheck(e: WhiteLabelEnquiry, key: CheckKey, value: boolean, by: string, at: string): WhiteLabelEnquiry {
  if (e.checks[key] === value) return e;
  const label = CHECKS.find((c) => c.key === key)?.label ?? key;
  return { ...e, checks: { ...e.checks, [key]: value }, activity: [...e.activity, activity("checklist", `${label}: ${value ? "ticked" : "unticked"}`, by, at)] };
}

export function withNote(e: WhiteLabelEnquiry, note: string, by: string, at: string): WhiteLabelEnquiry {
  return { ...e, activity: [...e.activity, activity("note", note, by, at)] };
}

/* ---- Export ---- */

export function whiteLabelCsv(rows: WhiteLabelEnquiry[]): string {
  return csvText(
    ["Reference", "Business", "Business type", "Business stage", "Website", "Based in", "Packaging wanted", "Labelling wanted", "Packaging notes", "Product route", "Products", "Dietary needs", "Product notes", "Estimated quantity (portions)", "Supply frequency", "Hoped-for start", "Contact", "Job title", "Email", "Phone", "Status", "Review checks done", "Follow-up", "Received", "Message"],
    rows.map((e) => [e.ref, e.business, e.businessType, e.stage, e.website ?? "", locationText(e), e.packaging, e.labelNeeds.join("; "), e.packagingNotes, e.productRoute, e.products.join("; "), e.dietary.join("; "), e.productNotes, e.quantity ?? "", e.frequency, e.start, e.contactName, e.jobTitle, e.email, e.phone, STATUS_LABEL[e.status], `${checksDone(e.checks)} of ${CHECKS.length}`, e.followUpOn ?? "", e.receivedAt.slice(0, 10), e.message]),
  );
}

/* ---- Demo data (clearly fictional businesses, example.com addresses and Ofcom drama-range phone numbers) ---- */

const none: Checks = { business: false, packaging: false, products: false, quantity: false, labels: false };
const all = (...keys: CheckKey[]): Checks => ({ ...none, ...Object.fromEntries(keys.map((k) => [k, true])) });

type Seed = Omit<WhiteLabelEnquiry, "id" | "ref" | "receivedAt" | "followUpOn" | "activity"> & {
  daysAgo: number;
  time: string;
  followIn: number | null;
  log?: { daysAgo: number; time: string; kind: ActivityEntry["kind"]; text: string }[];
};

const SEEDS: Seed[] = [
  { business: "Saffron Table Foods", businessType: "Food brand or producer", stage: "Already trading", website: "saffrontable.example.com", town: "Leicester", postcode: "LE1", contactName: "Rohan Mistry", jobTitle: "Founder", email: "rohan@saffrontable.example.com", phone: "07700 900801", packaging: "Their own packaging design", labelNeeds: ["Their logo and brand name", "Barcode", "Allergen information", "Ingredients list"], packagingNotes: "We already have a pack design and would send the artwork.", productRoute: "Existing dishes under their brand", products: ["Butter chicken", "Vegetable korma"], dietary: ["Halal"], productNotes: "Both need to be halal.", quantity: 600, frequency: "Monthly", start: "Within three months", message: "We sell ready meals through local shops and would like to add a chilled curry range under our own name. Could we talk through what is possible?", status: "new", checks: none, daysAgo: 0, time: "09:05", followIn: 1 },
  { business: "Oakfield Farm Shop Group", businessType: "Retailer or shop", stage: "Already trading", website: "oakfieldfarmshops.example.com", town: "Worcester", postcode: "WR5", contactName: "Sarah Pennington", jobTitle: "Buyer", email: "sarah@oakfieldfarmshops.example.com", phone: "07700 900802", packaging: "Their label on Curry Crafted packaging", labelNeeds: ["Their logo and brand name", "Barcode", "Best-before date"], packagingNotes: "", productRoute: "Existing dishes under their brand", products: ["Chilled curries for our own-label range"], dietary: [], productNotes: "", quantity: null, frequency: "Not sure yet", start: "No fixed timing", message: "We have four farm shops and are looking at an own-label chilled curry. We have not worked out numbers yet, so would like to understand how this usually works.", status: "new", checks: none, daysAgo: 1, time: "14:50", followIn: null },
  { business: "Wild Thyme Kitchen", businessType: "Online food seller", stage: "Launching soon", website: null, town: "Bristol", postcode: "BS1", contactName: "Amelia Cross", jobTitle: "Co-founder", email: "amelia@wildthymekitchen.example.com", phone: "07700 900803", packaging: "Not decided yet", labelNeeds: [], packagingNotes: "", productRoute: "Not sure yet", products: [], dietary: ["Vegetarian"], productNotes: "", quantity: 150, frequency: "Weekly", start: "As soon as possible", message: "We are launching an online meal box and are keen to find a food partner. We are still working out the packaging and exactly which dishes to offer.", status: "new", checks: none, daysAgo: 2, time: "11:30", followIn: 0 },
  { business: "Northgate Café Group", businessType: "Restaurant or café group", stage: "Already trading", website: "northgatecafes.example.com", town: "Nottingham", postcode: "NG1", contactName: "Imran Sheikh", jobTitle: "Operations Director", email: "imran@northgatecafes.example.com", phone: "07700 900804", packaging: "Plain packaging, labels only", labelNeeds: ["Their logo and brand name", "Allergen information", "Cooking instructions"], packagingNotes: "Plain packs are fine as long as our label goes on.", productRoute: "Adapted version of an existing dish", products: ["Dal and rice dishes", "Vegetable curries"], dietary: ["Vegetarian", "Vegan"], productNotes: "Would like the spice level adjusted for our customers.", quantity: 400, frequency: "Fortnightly", start: "Within three months", message: "Our five cafés would like to sell take-home meals under our name. We would want a vegetarian and vegan selection.", status: "review", checks: all("business", "products"), daysAgo: 6, time: "10:15", followIn: -1, log: [{ daysAgo: 5, time: "15:40", kind: "note", text: "Spoke to Imran. Wants vegetarian and vegan only to begin with. Will send a list of the dishes they have in mind." }, { daysAgo: 5, time: "15:41", kind: "checklist", text: "Product requirements reviewed: ticked" }] },
  { business: "Parkside Wellness Meals", businessType: "Online food seller", stage: "Launching soon", website: "parksidewellness.example.com", town: "Manchester", postcode: "M1", contactName: "Ellie Warrington", jobTitle: "Product Manager", email: "ellie@parksidewellness.example.com", phone: "07700 900805", packaging: "Branded sleeve or box", labelNeeds: ["Their logo and brand name", "Nutrition information", "Ingredients list", "Allergen information"], packagingNotes: "We would like a branded sleeve around each meal.", productRoute: "A new dish developed together", products: ["High-protein curries"], dietary: ["Gluten-free", "Nut-free"], productNotes: "Nutrition information matters a lot to our customers.", quantity: 250, frequency: "Weekly", start: "More than three months away", message: "We are planning a wellness meal service for next year and would like to explore developing a small range together.", status: "review", checks: all("business"), daysAgo: 9, time: "13:20", followIn: 3 },
  { business: "Halcyon Hotels", businessType: "Corporate or catering company", stage: "Already trading", website: "halcyonhotels.example.com", town: "Cheltenham", postcode: "GL50", contactName: "Marcus Webb", jobTitle: "Food and Beverage Manager", email: "marcus@halcyonhotels.example.com", phone: "07700 900806", packaging: "Packaging advice needed", labelNeeds: ["Their logo and brand name", "Allergen information"], packagingNotes: "Not sure what is normal for chilled meals. Open to suggestions.", productRoute: "Existing dishes under their brand", products: ["Room-service curry selection"], dietary: ["Halal", "Vegetarian"], productNotes: "", quantity: 120, frequency: "Weekly", start: "As soon as possible", message: "We would like to offer a branded curry selection to guests in our rooms. Not sure about packaging, so any guidance would be welcome.", status: "info", checks: all("business", "packaging"), daysAgo: 12, time: "16:10", followIn: 2, log: [{ daysAgo: 10, time: "09:30", kind: "status", text: "Status changed from Under review to Awaiting information" }, { daysAgo: 10, time: "09:32", kind: "note", text: "Emailed Marcus asking for their brand files and whether every item needs allergen labelling. Waiting for his reply." }] },
  { business: "Birchwood Delicatessen", businessType: "Retailer or shop", stage: "Already trading", website: "birchwooddeli.example.com", town: "Harrogate", postcode: "HG1", contactName: "Fiona Aldridge", jobTitle: "Owner", email: "fiona@birchwooddeli.example.com", phone: "07700 900807", packaging: "Their label on Curry Crafted packaging", labelNeeds: ["Their logo and brand name", "Barcode"], packagingNotes: "", productRoute: "Existing dishes under their brand", products: ["Mild curries", "Rice sides"], dietary: ["Vegetarian"], productNotes: "Mild dishes sell best in our shop.", quantity: 80, frequency: "Weekly", start: "Within three months", message: "We would like to sell a few of your dishes in our deli under our own label. Our order would be small to begin with.", status: "talks", checks: all("business", "packaging", "products"), daysAgo: 16, time: "12:00", followIn: 0, log: [{ daysAgo: 12, time: "11:00", kind: "status", text: "Status changed from Awaiting information to In discussion" }, { daysAgo: 12, time: "11:02", kind: "note", text: "First call held. Talked through what branding files Fiona has. No terms were discussed." }] },
  { business: "Ember & Oak Events", businessType: "Corporate or catering company", stage: "Launching soon", website: "emberandoak.example.com", town: "Edinburgh", postcode: "EH1", contactName: "Callum Reid", jobTitle: "Managing Director", email: "callum@emberandoak.example.com", phone: "07700 900808", packaging: "Their own packaging design", labelNeeds: ["Their logo and brand name", "Barcode", "Best-before date", "Cooking instructions"], packagingNotes: "Boxed meals for event guests, with our own box design.", productRoute: "Adapted version of an existing dish", products: ["Curries for boxed event meals"], dietary: ["Halal"], productNotes: "", quantity: 1200, frequency: "Seasonal or occasional", start: "More than three months away", message: "We supply food to summer events and would like a branded curry option. The volume would rise and fall through the year.", status: "talks", checks: all("business", "packaging", "products", "quantity"), daysAgo: 20, time: "09:40", followIn: 5, log: [{ daysAgo: 14, time: "15:30", kind: "status", text: "Status changed from Under review to In discussion" }] },
  { business: "Greenfield Co-op", businessType: "Retailer or shop", stage: "Already trading", website: "greenfieldcoop.example.com", town: "Norwich", postcode: "NR1", contactName: "Patricia Lowe", jobTitle: "Category Manager", email: "patricia@greenfieldcoop.example.com", phone: "07700 900809", packaging: "Their own packaging design", labelNeeds: ["Their logo and brand name", "Barcode", "Allergen information", "Nutrition information", "Best-before date"], packagingNotes: "Our standard own-brand chilled meal pack.", productRoute: "Existing dishes under their brand", products: ["Chilled curries and rice dishes"], dietary: ["Halal", "Vegetarian"], productNotes: "", quantity: 2500, frequency: "Weekly", start: "As soon as possible", message: "We are reviewing suppliers for an own-brand chilled curry range across our stores.", status: "quoted", checks: all("business", "packaging", "products", "quantity"), daysAgo: 24, time: "10:50", followIn: -2, log: [{ daysAgo: 7, time: "10:00", kind: "status", text: "Status changed from In discussion to Quotation sent" }, { daysAgo: 7, time: "10:02", kind: "note", text: "Quotation emailed to Patricia. She will take it to her buying team." }] },
  { business: "Lakeview Fitness Clubs", businessType: "Other", stage: "Already trading", website: "lakeviewfitness.example.com", town: "Windermere", postcode: "LA23", contactName: "Josh Hartman", jobTitle: "General Manager", email: "josh@lakeviewfitness.example.com", phone: "07700 900810", packaging: "Plain packaging, labels only", labelNeeds: ["Their logo and brand name", "Nutrition information"], packagingNotes: "", productRoute: "Existing dishes under their brand", products: ["Post-workout meals"], dietary: ["Gluten-free"], productNotes: "", quantity: 300, frequency: "Monthly", start: "Within three months", message: "We would like to offer take-home meals to members under our club name.", status: "forward", checks: all("business", "packaging", "products", "quantity", "labels"), daysAgo: 32, time: "11:10", followIn: null, log: [{ daysAgo: 18, time: "14:20", kind: "status", text: "Status changed from Quotation sent to Taken forward" }, { daysAgo: 18, time: "14:22", kind: "note", text: "Taking this forward to the next stage of discussion. Nothing has been agreed." }] },
  { business: "Pepper Street Kitchen", businessType: "Restaurant or café group", stage: "Still planning", website: null, town: "Cardiff", postcode: "CF10", contactName: "Danielle Priestley", jobTitle: "Owner", email: "danielle@pepperstreet.example.com", phone: "07700 900811", packaging: "Not decided yet", labelNeeds: [], packagingNotes: "", productRoute: "Their own recipe", products: ["Our own curries under our own name"], dietary: [], productNotes: "", quantity: 60, frequency: "One-off order", start: "No fixed timing", message: "We are thinking about selling our own recipes as take-home meals, just as a trial.", status: "declined", checks: all("business"), daysAgo: 38, time: "15:00", followIn: null, log: [{ daysAgo: 30, time: "13:00", kind: "status", text: "Status changed from Under review to Not taking forward" }, { daysAgo: 30, time: "13:02", kind: "note", text: "Not taking this forward at this stage. Thanked Danielle and kept the details on file." }] },
  { business: "Cobalt Grocery Delivery", businessType: "Online food seller", stage: "Already trading", website: "cobaltgrocery.example.com", town: "London", postcode: "SE1", contactName: "Nisha Kapoor", jobTitle: "Head of Buying", email: "nisha@cobaltgrocery.example.com", phone: "07700 900812", packaging: "Their label on Curry Crafted packaging", labelNeeds: ["Their logo and brand name", "Barcode"], packagingNotes: "", productRoute: "Existing dishes under their brand", products: ["Chilled curries and rice dishes"], dietary: ["Halal", "Vegetarian"], productNotes: "", quantity: 5200, frequency: "Weekly", start: "Within three months", message: "We deliver groceries across London and want an own-label chilled curry range. We would like to talk about whether this is something you can do.", status: "review", checks: all("business"), daysAgo: 5, time: "17:25", followIn: 4 },
];

export function demoWhiteLabel(today: string): WhiteLabelEnquiry[] {
  return SEEDS.map((s, i) => {
    const { daysAgo, time, followIn, log, ...rest } = s;
    const receivedAt = demoStamp(daysAgo, time, today);
    const base = [activity("received", "Enquiry received from the website form (demo)", "Website", receivedAt)];
    const extra = (log ?? []).map((l) => activity(l.kind, l.text, "Demo user", demoStamp(l.daysAgo, l.time, today)));
    return { ...rest, id: 5001 + i, ref: `WL-${5001 + i}`, receivedAt, followUpOn: followIn === null ? null : addDays(today, followIn), activity: [...base, ...extra] };
  });
}
