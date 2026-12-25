/*
 * Wholesale & Trade: the enquiry types, the demo data and the pure functions the screen uses (filter, count, change, export).
 *
 * DEMO PHASE: there is no wholesale enquiry API yet, so the page runs on the clearly labelled fixtures below. Nothing here is saved.
 * When the API exists, replace `demoWholesale()` with a fetch and replace each `with…` change function with its API call; the screen,
 * filters, counts and export keep working unchanged. No prices, minimum order quantities (MOQ) or trade terms are defined here on purpose.
 */
import { activity, type ActivityEntry, csvText, demoStamp, followUpState } from "./enquiries";
import { addDays } from "./dates";
import { dayLabel } from "./download";

export const BUSINESS_TYPES = ["Restaurant", "Farm shop", "Delicatessen", "Retailer", "Other"] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const STATUSES = [
  { value: "new", label: "New" },
  { value: "review", label: "Under review" },
  { value: "info", label: "Awaiting information" },
  { value: "quoted", label: "Quotation sent" },
  { value: "accepted", label: "Accepted" },
  { value: "declined", label: "Declined" },
] as const;
export type Status = (typeof STATUSES)[number]["value"];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.value, s.label])) as Record<Status, string>;
const OPEN: readonly Status[] = ["new", "review", "info", "quoted"];
export const isOpen = (s: Status): boolean => OPEN.includes(s);

export const SAMPLE_STATES = [
  { value: "none", label: "Not requested" },
  { value: "requested", label: "Requested" },
  { value: "sent", label: "Sent" },
  { value: "feedback", label: "Feedback received" },
] as const;
export type SampleState = (typeof SAMPLE_STATES)[number]["value"];
export const SAMPLE_LABEL = Object.fromEntries(SAMPLE_STATES.map((s) => [s.value, s.label])) as Record<SampleState, string>;
export const SAMPLE_BADGE: Record<SampleState, string> = { none: "b-gray", requested: "b-amber", sent: "b-blue", feedback: "b-green" };

export type QuantityPer = "week" | "fortnight" | "month";

export type WholesaleEnquiry = {
  id: number;
  ref: string;
  business: string;
  type: BusinessType;
  contactName: string;
  email: string;
  phone: string;
  town: string;
  postcode: string;
  website: string;
  /** Portions the business thinks it would order, per `per`. null when they didn't say. */
  quantity: number | null;
  per: QuantityPer;
  products: string[];
  planningToStart: string;
  message: string;
  sample: SampleState;
  status: Status;
  followUpOn: string | null;
  receivedAt: string;
  activity: ActivityEntry[];
};

export type Filters = {
  q: string;
  status: "all" | Status;
  type: "all" | BusinessType;
  sample: "all" | SampleState;
  followUp: "all" | "due" | "none";
  sort: "newest" | "followup";
  page: number;
};
export const DEFAULT_FILTERS: Filters = { q: "", status: "all", type: "all", sample: "all", followUp: "all", sort: "newest", page: 1 };

export const PAGE_SIZE = 8;

export function quantityText(e: Pick<WholesaleEnquiry, "quantity" | "per">): string {
  return e.quantity === null ? "Not given" : `${e.quantity.toLocaleString("en-GB")} portions per ${e.per}`;
}

function matchesText(e: WholesaleEnquiry, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [e.ref, e.business, e.contactName, e.email, e.town, e.postcode, e.type].some((v) => v.toLowerCase().includes(needle));
}

/** Everything except the status tab, so the tab counts always match what the other filters would show. */
function matchesOthers(e: WholesaleEnquiry, f: Filters, today: string): boolean {
  if (!matchesText(e, f.q)) return false;
  if (f.type !== "all" && e.type !== f.type) return false;
  if (f.sample !== "all" && e.sample !== f.sample) return false;
  if (f.followUp !== "all") {
    const state = followUpState(e.followUpOn, today);
    if (f.followUp === "due" && !(isOpen(e.status) && (state === "overdue" || state === "today"))) return false;
    if (f.followUp === "none" && !(isOpen(e.status) && state === "none")) return false;
  }
  return true;
}

export function statusCounts(list: WholesaleEnquiry[], f: Filters, today: string): Record<"all" | Status, number> {
  const out = { all: 0, new: 0, review: 0, info: 0, quoted: 0, accepted: 0, declined: 0 } as Record<"all" | Status, number>;
  for (const e of list) {
    if (!matchesOthers(e, f, today)) continue;
    out.all += 1;
    out[e.status] += 1;
  }
  return out;
}

export function filterWholesale(list: WholesaleEnquiry[], f: Filters, today: string): WholesaleEnquiry[] {
  const rows = list.filter((e) => matchesOthers(e, f, today) && (f.status === "all" || e.status === f.status));
  const newest = (a: WholesaleEnquiry, b: WholesaleEnquiry) => b.receivedAt.localeCompare(a.receivedAt) || b.id - a.id;
  if (f.sort === "followup") {
    // Open enquiries with the soonest follow-up first, then open ones without a date, then closed ones.
    const rank = (e: WholesaleEnquiry) => (!isOpen(e.status) ? 2 : e.followUpOn ? 0 : 1);
    return rows.sort((a, b) => rank(a) - rank(b) || (a.followUpOn ?? "").localeCompare(b.followUpOn ?? "") || newest(a, b));
  }
  return rows.sort(newest);
}

export type WholesalePage = { rows: WholesaleEnquiry[]; total: number; page: number; pages: number };
export function pageOf(rows: WholesaleEnquiry[], page: number, size = PAGE_SIZE): WholesalePage {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), total: rows.length, page: p, pages };
}

export type Kpis = { fresh: number; inProgress: number; samplesToSend: number; followUpsDue: number; accepted: number };
export function wholesaleKpis(list: WholesaleEnquiry[], today: string): Kpis {
  const k: Kpis = { fresh: 0, inProgress: 0, samplesToSend: 0, followUpsDue: 0, accepted: 0 };
  for (const e of list) {
    if (e.status === "new") k.fresh += 1;
    if (e.status === "review" || e.status === "info" || e.status === "quoted") k.inProgress += 1;
    if (isOpen(e.status) && e.sample === "requested") k.samplesToSend += 1;
    const state = followUpState(e.followUpOn, today);
    if (isOpen(e.status) && (state === "overdue" || state === "today")) k.followUpsDue += 1;
    if (e.status === "accepted") k.accepted += 1;
  }
  return k;
}

/* ---- Changes. Each returns a new enquiry with a history entry; the screen decides who and when. ---- */

export function withStatus(e: WholesaleEnquiry, status: Status, by: string, at: string): WholesaleEnquiry {
  if (status === e.status) return e;
  return { ...e, status, activity: [...e.activity, activity("status", `Status changed from ${STATUS_LABEL[e.status]} to ${STATUS_LABEL[status]}`, by, at)] };
}

export function withSample(e: WholesaleEnquiry, sample: SampleState, by: string, at: string): WholesaleEnquiry {
  if (sample === e.sample) return e;
  return { ...e, sample, activity: [...e.activity, activity("sample", `Samples: ${SAMPLE_LABEL[e.sample]} → ${SAMPLE_LABEL[sample]}`, by, at)] };
}

export function withFollowUp(e: WholesaleEnquiry, date: string | null, by: string, at: string): WholesaleEnquiry {
  if (date === e.followUpOn) return e;
  const text = date ? `Follow-up set for ${dayLabel(date)}` : "Follow-up cleared";
  return { ...e, followUpOn: date, activity: [...e.activity, activity("followup", text, by, at)] };
}

export function withNote(e: WholesaleEnquiry, note: string, by: string, at: string): WholesaleEnquiry {
  return { ...e, activity: [...e.activity, activity("note", note, by, at)] };
}

/* ---- Export ---- */

export function wholesaleCsv(rows: WholesaleEnquiry[]): string {
  return csvText(
    ["Reference", "Business", "Type", "Contact", "Email", "Phone", "Town", "Postcode", "Estimated quantity", "Interested in", "Planning to start", "Samples", "Status", "Follow-up", "Received"],
    rows.map((e) => [e.ref, e.business, e.type, e.contactName, e.email, e.phone, e.town, e.postcode, quantityText(e), e.products.join("; "), e.planningToStart, SAMPLE_LABEL[e.sample], STATUS_LABEL[e.status], e.followUpOn ?? "", e.receivedAt.slice(0, 10)]),
  );
}

/* ---- Demo data (clearly fictional businesses, example.com addresses and Ofcom drama-range phone numbers) ---- */

type Seed = Omit<WholesaleEnquiry, "id" | "ref" | "receivedAt" | "followUpOn" | "activity"> & { daysAgo: number; time: string; followIn: number | null; log?: { daysAgo: number; time: string; kind: ActivityEntry["kind"]; text: string }[] };

const SEEDS: Seed[] = [
  { business: "Hollybush Farm Shop", type: "Farm shop", contactName: "Eleanor Whitcombe", email: "eleanor@hollybush.example.com", phone: "07700 900141", town: "Kidderminster", postcode: "DY10", website: "hollybush.example.com", quantity: 120, per: "week", products: ["Chicken", "Vegetarian", "Sides"], planningToStart: "Within a month", message: "We run a busy farm shop with a chilled ready-meals cabinet. Customers keep asking for proper curries. We would like to talk about stocking a small range and would love to try samples first.", sample: "requested", status: "new", daysAgo: 0, time: "08:42", followIn: 1 },
  { business: "The Copper Kettle Deli", type: "Delicatessen", contactName: "Marcus Bell", email: "marcus@copperkettle.example.com", phone: "07700 900152", town: "Stourbridge", postcode: "DY8", website: "", quantity: 60, per: "week", products: ["Chicken", "Lamb"], planningToStart: "As soon as possible", message: "Independent deli on the high street. Looking for a local chilled curry supplier for our weekend counter.", sample: "none", status: "new", daysAgo: 1, time: "16:20", followIn: 0 },
  { business: "Marlow & Finch Kitchen", type: "Restaurant", contactName: "Priya Nandakumar", email: "priya@marlowfinch.example.com", phone: "07700 900163", town: "Birmingham", postcode: "B15", website: "marlowfinch.example.com", quantity: 200, per: "week", products: ["Chicken", "Lamb", "Vegetarian", "Desserts"], planningToStart: "In 1 to 3 months", message: "We are adding a takeaway menu and want a consistent supplier for the curry base dishes. Can you tell us how wholesale ordering and delivery would work?", sample: "sent", status: "review", daysAgo: 4, time: "11:05", followIn: -1, log: [{ daysAgo: 3, time: "10:15", kind: "note", text: "Called Priya. Wants to compare against their current supplier. Samples to be sent to the restaurant." }, { daysAgo: 2, time: "14:30", kind: "sample", text: "Samples: Requested → Sent" }] },
  { business: "Greenfields Convenience", type: "Retailer", contactName: "Tom Ashworth", email: "tom@greenfieldsconv.example.com", phone: "07700 900174", town: "Dudley", postcode: "DY1", website: "", quantity: null, per: "week", products: ["Vegetarian", "Sides"], planningToStart: "Just exploring", message: "Interested in chilled meals for our shop freezer-and-chiller aisle. Not sure about volumes yet.", sample: "none", status: "info", daysAgo: 6, time: "09:30", followIn: 2, log: [{ daysAgo: 5, time: "12:00", kind: "status", text: "Status changed from Under review to Awaiting information" }, { daysAgo: 5, time: "12:02", kind: "note", text: "Emailed Tom asking for expected weekly volume and which days he would want deliveries." }] },
  { business: "Saffron & Sage Bistro", type: "Restaurant", contactName: "Helena Ortiz", email: "helena@saffronsage.example.com", phone: "07700 900185", town: "Worcester", postcode: "WR1", website: "saffronsage.example.com", quantity: 90, per: "week", products: ["Chicken", "Lamb", "Sides"], planningToStart: "Within a month", message: "Small bistro. We want a quality heat-and-serve curry for busy evenings. Please send details of how it would work.", sample: "feedback", status: "quoted", daysAgo: 11, time: "13:48", followIn: -3, log: [{ daysAgo: 9, time: "10:00", kind: "sample", text: "Samples: Requested → Sent" }, { daysAgo: 6, time: "15:20", kind: "sample", text: "Samples: Sent → Feedback received" }, { daysAgo: 5, time: "09:05", kind: "note", text: "Helena loved the lamb dishes. Quotation sent by email, waiting on her decision." }] },
  { business: "Bridge Street Café", type: "Other", contactName: "Dan Kowalski", email: "dan@bridgestreetcafe.example.com", phone: "07700 900196", town: "Bromsgrove", postcode: "B61", website: "", quantity: 40, per: "week", products: ["Chicken", "Vegetarian"], planningToStart: "Within a month", message: "Café with a lunchtime menu. Would like to offer curry and rice as a special.", sample: "requested", status: "review", daysAgo: 8, time: "10:12", followIn: 0, log: [{ daysAgo: 7, time: "09:40", kind: "note", text: "Dan would like to try two dishes before deciding." }] },
  { business: "Wren Valley Provisions", type: "Delicatessen", contactName: "Fiona MacLeod", email: "fiona@wrenvalley.example.com", phone: "07700 900207", town: "Shrewsbury", postcode: "SY1", website: "wrenvalley.example.com", quantity: 80, per: "fortnight", products: ["Lamb", "Desserts"], planningToStart: "In 1 to 3 months", message: "We are a deli and provisions shop. Looking to add a chilled curry range.", sample: "sent", status: "accepted", daysAgo: 24, time: "15:10", followIn: null, log: [{ daysAgo: 20, time: "11:00", kind: "sample", text: "Samples: Requested → Sent" }, { daysAgo: 14, time: "16:45", kind: "status", text: "Status changed from Quotation sent to Accepted" }, { daysAgo: 14, time: "16:47", kind: "note", text: "Accepted. Trade account to be set up once the terms are agreed." }] },
  { business: "Oakhill Garden Centre", type: "Retailer", contactName: "Gareth Pugh", email: "gareth@oakhillgc.example.com", phone: "07700 900218", town: "Wolverhampton", postcode: "WV6", website: "oakhillgc.example.com", quantity: 150, per: "week", products: ["Chicken", "Lamb", "Vegetarian"], planningToStart: "As soon as possible", message: "Garden centre restaurant and food hall. We would like a regular delivery of chilled curries for the food hall.", sample: "none", status: "declined", daysAgo: 30, time: "09:00", followIn: null, log: [{ daysAgo: 27, time: "14:00", kind: "status", text: "Status changed from New to Declined" }, { daysAgo: 27, time: "14:01", kind: "note", text: "Not a fit at the moment. Replied politely and kept the details on file." }] },
  { business: "Ivy House Restaurant", type: "Restaurant", contactName: "Samira Haddad", email: "samira@ivyhouse.example.com", phone: "07700 900229", town: "Stourbridge", postcode: "DY8", website: "", quantity: 70, per: "week", products: ["Chicken", "Sides"], planningToStart: "Within a month", message: "Looking for a back-up supplier of curry dishes for our takeaway evenings.", sample: "requested", status: "info", daysAgo: 13, time: "12:34", followIn: -5, log: [{ daysAgo: 12, time: "10:20", kind: "note", text: "Asked Samira which dishes she wants to sample and a delivery address for them." }] },
  { business: "Meadow Lane Farm Kitchen", type: "Farm shop", contactName: "Rosa Whitfield", email: "rosa@meadowlane.example.com", phone: "07700 900230", town: "Bridgnorth", postcode: "WV16", website: "meadowlane.example.com", quantity: 50, per: "week", products: ["Vegetarian", "Desserts"], planningToStart: "Just exploring", message: "Farm shop with a small kitchen. Interested in vegetarian curries and desserts for the cabinet.", sample: "none", status: "new", daysAgo: 2, time: "17:55", followIn: null },
  { business: "Northgate Foods", type: "Retailer", contactName: "Ibrahim Saleh", email: "ibrahim@northgatefoods.example.com", phone: "07700 900241", town: "Birmingham", postcode: "B29", website: "northgatefoods.example.com", quantity: 300, per: "month", products: ["Chicken", "Lamb", "Vegetarian", "Sides", "Desserts"], planningToStart: "In 1 to 3 months", message: "Small chain of three convenience stores. We would like to understand wholesale terms and delivery frequency.", sample: "feedback", status: "review", daysAgo: 16, time: "08:25", followIn: 5, log: [{ daysAgo: 14, time: "13:00", kind: "sample", text: "Samples: Requested → Sent" }, { daysAgo: 8, time: "12:10", kind: "sample", text: "Samples: Sent → Feedback received" }, { daysAgo: 8, time: "12:12", kind: "note", text: "Positive feedback on portion size. Ibrahim wants to discuss terms after the new year." }] },
  { business: "The Larder at Mill End", type: "Delicatessen", contactName: "Charlotte Reeve", email: "charlotte@lardermillend.example.com", phone: "07700 900252", town: "Kidderminster", postcode: "DY11", website: "", quantity: 45, per: "week", products: ["Chicken", "Lamb"], planningToStart: "Within a month", message: "Please send us information on becoming a stockist.", sample: "requested", status: "quoted", daysAgo: 19, time: "14:15", followIn: 1, log: [{ daysAgo: 12, time: "11:30", kind: "status", text: "Status changed from Under review to Quotation sent" }] },
];

export function demoWholesale(today: string): WholesaleEnquiry[] {
  return SEEDS.map((s, i) => {
    const { daysAgo, time, followIn, log, ...rest } = s;
    const receivedAt = demoStamp(daysAgo, time, today);
    const base = [activity("received", "Enquiry received from the website form (demo)", "Website", receivedAt)];
    const extra = (log ?? []).map((l) => activity(l.kind, l.text, "Demo user", demoStamp(l.daysAgo, l.time, today)));
    return { ...rest, id: 1001 + i, ref: `WH-${1001 + i}`, receivedAt, followUpOn: followIn === null ? null : addDays(today, followIn), activity: [...base, ...extra] };
  });
}
