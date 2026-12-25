/*
 * Corporate Catering: the enquiry types, the demo data and the pure functions the screen uses (filter, count, change, export).
 *
 * DEMO PHASE: there is no corporate catering enquiry API yet, so the page runs on the clearly labelled fixtures below. Nothing here is saved.
 * When the API exists, replace `demoCorporate()` with a fetch and replace each `with…` change function with its API call; the screen,
 * filters, counts and export keep working unchanged. No prices, minimum order values, lead times or catering terms are defined here on purpose:
 * a quotation is tracked as a stage (not started, prepared, sent, accepted) and its amount is never stored on this page.
 */
import { addDays } from "./dates";
import { dayLabel } from "./download";
import { activity, type ActivityEntry, csvText, demoStamp, followUpState } from "./enquiries";

export const SECTORS = ["Office", "Construction & trades", "Healthcare", "Education", "Events & venues", "Other"] as const;
export type Sector = (typeof SECTORS)[number];

export const FREQUENCIES = [
  { value: "oneoff", label: "One-off" },
  { value: "weekly", label: "Weekly" },
  { value: "fortnightly", label: "Fortnightly" },
  { value: "monthly", label: "Monthly" },
  { value: "other", label: "Other or not sure" },
] as const;
export type Frequency = (typeof FREQUENCIES)[number]["value"];
export const FREQUENCY_LABEL = Object.fromEntries(FREQUENCIES.map((f) => [f.value, f.label])) as Record<Frequency, string>;

export const FULFILMENT = { delivery: "Delivery to their site", collection: "Collection", unsure: "Not decided" } as const;
export type Fulfilment = keyof typeof FULFILMENT;

/** Group-size bands used only to filter the list. They are not pricing or service tiers. */
export const SIZE_BANDS = [
  { value: "s", label: "Up to 20 people", test: (n: number) => n <= 20 },
  { value: "m", label: "21 to 50 people", test: (n: number) => n >= 21 && n <= 50 },
  { value: "l", label: "51 to 100 people", test: (n: number) => n >= 51 && n <= 100 },
  { value: "xl", label: "Over 100 people", test: (n: number) => n > 100 },
] as const;
export type SizeBand = (typeof SIZE_BANDS)[number]["value"];

export const STATUSES = [
  { value: "new", label: "New" },
  { value: "review", label: "Under review" },
  { value: "info", label: "Awaiting information" },
  { value: "prepared", label: "Quotation prepared" },
  { value: "quoted", label: "Quotation sent" },
  { value: "accepted", label: "Accepted" },
  { value: "declined", label: "Declined" },
] as const;
export type Status = (typeof STATUSES)[number]["value"];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.value, s.label])) as Record<Status, string>;
const OPEN: readonly Status[] = ["new", "review", "info", "prepared", "quoted"];
export const isOpen = (s: Status): boolean => OPEN.includes(s);

export type CorporateEnquiry = {
  id: number;
  ref: string;
  company: string;
  sector: Sector;
  contactName: string;
  jobTitle: string;
  email: string;
  phone: string;
  town: string;
  postcode: string;
  /** How many people the food is for, per order. null when they didn't say. */
  headcount: number | null;
  frequency: Frequency;
  /** First order wanted, YYYY-MM-DD, or null. */
  firstNeededOn: string | null;
  /** The day they need the quotation by, YYYY-MM-DD, or null. */
  quoteNeededBy: string | null;
  fulfilment: Fulfilment;
  dietary: string[];
  message: string;
  status: Status;
  /** The day the quotation was marked as sent, YYYY-MM-DD. Set when the status moves to "Quotation sent". */
  quoteSentOn: string | null;
  followUpOn: string | null;
  receivedAt: string;
  activity: ActivityEntry[];
};

export type Filters = {
  q: string;
  status: "all" | Status;
  frequency: "all" | Frequency;
  size: "all" | SizeBand | "unknown";
  followUp: "all" | "due" | "none";
  sort: "newest" | "followup" | "largest";
  page: number;
};
export const DEFAULT_FILTERS: Filters = { q: "", status: "all", frequency: "all", size: "all", followUp: "all", sort: "newest", page: 1 };

export const PAGE_SIZE = 8;

export function headcountText(e: Pick<CorporateEnquiry, "headcount">): string {
  return e.headcount === null ? "Not given" : `${e.headcount.toLocaleString("en-GB")} ${e.headcount === 1 ? "person" : "people"}`;
}

/* ---- Quotation stage, worked out from the status ---- */

export type QuoteStage = "notstarted" | "prepared" | "sent" | "accepted" | "none";
export const QUOTE_LABEL: Record<QuoteStage, string> = { notstarted: "Not started", prepared: "Prepared", sent: "Sent", accepted: "Accepted", none: "None" };
export const QUOTE_BADGE: Record<QuoteStage, string> = { notstarted: "b-gray", prepared: "b-amber", sent: "b-blue", accepted: "b-green", none: "b-gray" };

export function quoteStage(e: Pick<CorporateEnquiry, "status" | "quoteSentOn">): QuoteStage {
  if (e.status === "prepared") return "prepared";
  if (e.status === "quoted") return "sent";
  if (e.status === "accepted") return "accepted";
  if (e.status === "declined") return e.quoteSentOn ? "sent" : "none";
  return "notstarted";
}

/** The small line under the quotation badge: when it is needed by, or when it went out. */
export function quoteNote(e: Pick<CorporateEnquiry, "status" | "quoteSentOn" | "quoteNeededBy">): string {
  if (e.quoteSentOn && (e.status === "quoted" || e.status === "accepted" || e.status === "declined")) return `Sent ${dayLabel(e.quoteSentOn)}`;
  if (isOpen(e.status) && e.quoteNeededBy) return `Needed by ${dayLabel(e.quoteNeededBy)}`;
  return "";
}

/** True when an open enquiry has no quotation out yet and the needed-by day has passed. */
export function quoteLate(e: Pick<CorporateEnquiry, "status" | "quoteNeededBy">, today: string): boolean {
  return (e.status === "new" || e.status === "review" || e.status === "info" || e.status === "prepared") && e.quoteNeededBy !== null && e.quoteNeededBy < today;
}

/** The next step offered as a button, or null when there is none. */
export type NextStep = { to: Status; label: string };
export function nextSteps(status: Status): NextStep[] {
  if (status === "new" || status === "review" || status === "info") return [{ to: "prepared", label: "Mark quotation prepared" }];
  if (status === "prepared") return [{ to: "quoted", label: "Mark quotation sent" }];
  if (status === "quoted") return [{ to: "accepted", label: "Mark accepted" }, { to: "declined", label: "Mark declined" }];
  return [];
}

/* ---- Filtering ---- */

function matchesText(e: CorporateEnquiry, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [e.ref, e.company, e.contactName, e.email, e.town, e.postcode, e.sector].some((v) => v.toLowerCase().includes(needle));
}

function matchesSize(e: CorporateEnquiry, size: Filters["size"]): boolean {
  if (size === "all") return true;
  if (e.headcount === null) return size === "unknown";
  const band = SIZE_BANDS.find((b) => b.value === size);
  return band ? band.test(e.headcount) : false;
}

/** Everything except the status tab, so the tab counts always match what the other filters would show. */
function matchesOthers(e: CorporateEnquiry, f: Filters, today: string): boolean {
  if (!matchesText(e, f.q)) return false;
  if (f.frequency !== "all" && e.frequency !== f.frequency) return false;
  if (!matchesSize(e, f.size)) return false;
  if (f.followUp !== "all") {
    const state = followUpState(e.followUpOn, today);
    if (f.followUp === "due" && !(isOpen(e.status) && (state === "overdue" || state === "today"))) return false;
    if (f.followUp === "none" && !(isOpen(e.status) && state === "none")) return false;
  }
  return true;
}

export function statusCounts(list: CorporateEnquiry[], f: Filters, today: string): Record<"all" | Status, number> {
  const out = { all: 0, new: 0, review: 0, info: 0, prepared: 0, quoted: 0, accepted: 0, declined: 0 } as Record<"all" | Status, number>;
  for (const e of list) {
    if (!matchesOthers(e, f, today)) continue;
    out.all += 1;
    out[e.status] += 1;
  }
  return out;
}

export function filterCorporate(list: CorporateEnquiry[], f: Filters, today: string): CorporateEnquiry[] {
  const rows = list.filter((e) => matchesOthers(e, f, today) && (f.status === "all" || e.status === f.status));
  const newest = (a: CorporateEnquiry, b: CorporateEnquiry) => b.receivedAt.localeCompare(a.receivedAt) || b.id - a.id;
  if (f.sort === "followup") {
    // Open enquiries with the soonest follow-up first, then open ones without a date, then closed ones.
    const rank = (e: CorporateEnquiry) => (!isOpen(e.status) ? 2 : e.followUpOn ? 0 : 1);
    return rows.sort((a, b) => rank(a) - rank(b) || (a.followUpOn ?? "").localeCompare(b.followUpOn ?? "") || newest(a, b));
  }
  if (f.sort === "largest") return rows.sort((a, b) => (b.headcount ?? -1) - (a.headcount ?? -1) || newest(a, b));
  return rows.sort(newest);
}

export type CorporatePage = { rows: CorporateEnquiry[]; total: number; page: number; pages: number };
export function pageOf(rows: CorporateEnquiry[], page: number, size = PAGE_SIZE): CorporatePage {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), total: rows.length, page: p, pages };
}

export type Kpis = { fresh: number; toPrepare: number; readyToSend: number; awaitingReply: number; followUpsDue: number };
export function corporateKpis(list: CorporateEnquiry[], today: string): Kpis {
  const k: Kpis = { fresh: 0, toPrepare: 0, readyToSend: 0, awaitingReply: 0, followUpsDue: 0 };
  for (const e of list) {
    if (e.status === "new") k.fresh += 1;
    if (e.status === "review" || e.status === "info") k.toPrepare += 1;
    if (e.status === "prepared") k.readyToSend += 1;
    if (e.status === "quoted") k.awaitingReply += 1;
    const state = followUpState(e.followUpOn, today);
    if (isOpen(e.status) && (state === "overdue" || state === "today")) k.followUpsDue += 1;
  }
  return k;
}

/* ---- Changes. Each returns a new enquiry with a history entry; the screen decides who and when. ---- */

export function withStatus(e: CorporateEnquiry, status: Status, by: string, at: string): CorporateEnquiry {
  if (status === e.status) return e;
  const sentOn = status === "quoted" ? at.slice(0, 10) : e.quoteSentOn;
  const quotation = status === "prepared" || status === "quoted" || status === "accepted";
  const entries = [activity("status", `Status changed from ${STATUS_LABEL[e.status]} to ${STATUS_LABEL[status]}`, by, at)];
  if (quotation) entries.push(activity("quotation", status === "prepared" ? "Quotation marked as prepared" : status === "quoted" ? `Quotation marked as sent on ${dayLabel(sentOn)}` : "Quotation accepted by the company", by, at));
  return { ...e, status, quoteSentOn: sentOn, activity: [...e.activity, ...entries] };
}

export function withFollowUp(e: CorporateEnquiry, date: string | null, by: string, at: string): CorporateEnquiry {
  if (date === e.followUpOn) return e;
  const text = date ? `Follow-up set for ${dayLabel(date)}` : "Follow-up cleared";
  return { ...e, followUpOn: date, activity: [...e.activity, activity("followup", text, by, at)] };
}

export function withNote(e: CorporateEnquiry, note: string, by: string, at: string): CorporateEnquiry {
  return { ...e, activity: [...e.activity, activity("note", note, by, at)] };
}

/* ---- Export ---- */

export function corporateCsv(rows: CorporateEnquiry[]): string {
  return csvText(
    ["Reference", "Company", "Sector", "Contact", "Job title", "Email", "Phone", "Town", "Postcode", "People", "Frequency", "First needed", "Quotation needed by", "Quotation", "Quotation sent", "Delivery or collection", "Dietary needs", "Status", "Follow-up", "Received"],
    rows.map((e) => [e.ref, e.company, e.sector, e.contactName, e.jobTitle, e.email, e.phone, e.town, e.postcode, e.headcount ?? "", FREQUENCY_LABEL[e.frequency], e.firstNeededOn ?? "", e.quoteNeededBy ?? "", QUOTE_LABEL[quoteStage(e)], e.quoteSentOn ?? "", FULFILMENT[e.fulfilment], e.dietary.join("; "), STATUS_LABEL[e.status], e.followUpOn ?? "", e.receivedAt.slice(0, 10)]),
  );
}

/* ---- Demo data (clearly fictional companies, example.com addresses and Ofcom drama-range phone numbers) ---- */

type Seed = Omit<CorporateEnquiry, "id" | "ref" | "receivedAt" | "followUpOn" | "activity" | "firstNeededOn" | "quoteNeededBy" | "quoteSentOn"> & {
  daysAgo: number;
  time: string;
  followIn: number | null;
  firstIn: number | null;
  needByIn: number | null;
  sentAgo: number | null;
  log?: { daysAgo: number; time: string; kind: ActivityEntry["kind"]; text: string }[];
};

const SEEDS: Seed[] = [
  { company: "Brightwater Insurance", sector: "Office", contactName: "Naomi Fletcher", jobTitle: "Office Manager", email: "naomi@brightwater.example.com", phone: "07700 900311", town: "Birmingham", postcode: "B3", headcount: 45, frequency: "weekly", fulfilment: "delivery", dietary: ["Vegetarian", "Halal"], message: "We would like hot lunches delivered to our office every Thursday for our team. Could you send a quotation for around 45 people?", status: "new", daysAgo: 0, time: "09:10", followIn: 1, firstIn: 21, needByIn: 7, sentAgo: null },
  { company: "Kestrel Civil Engineering", sector: "Construction & trades", contactName: "Declan Murray", jobTitle: "Site Administrator", email: "declan@kestrelcivil.example.com", phone: "07700 900322", town: "Wolverhampton", postcode: "WV10", headcount: 28, frequency: "weekly", fulfilment: "delivery", dietary: ["Halal"], message: "Hungry site crew, three days a week if possible. Looking for hearty meals delivered to site by midday.", status: "new", daysAgo: 1, time: "14:45", followIn: 0, firstIn: 14, needByIn: 5, sentAgo: null },
  { company: "St Aldric's Primary School", sector: "Education", contactName: "Beverley Stone", jobTitle: "School Business Manager", email: "bstone@staldrics.example.com", phone: "07700 900333", town: "Dudley", postcode: "DY2", headcount: 60, frequency: "oneoff", fulfilment: "collection", dietary: ["Vegetarian", "Nut-free"], message: "We are planning a staff training day and would like to find out whether you can cater for around 60 adults. Nut-free is essential.", status: "review", daysAgo: 5, time: "10:20", followIn: -1, firstIn: 28, needByIn: 3, sentAgo: null, log: [{ daysAgo: 4, time: "11:00", kind: "note", text: "Called Beverley. Date is still to be confirmed with the governors. Asked her to send dietary numbers." }] },
  { company: "Hallam & Pryce Solicitors", sector: "Office", contactName: "Rupert Hallam", jobTitle: "Practice Manager", email: "rupert@hallampryce.example.com", phone: "07700 900344", town: "Worcester", postcode: "WR1", headcount: 18, frequency: "fortnightly", fulfilment: "delivery", dietary: ["Vegan", "Gluten-free"], message: "Working lunches for client meetings, roughly every other week. We would value a regular arrangement.", status: "info", daysAgo: 7, time: "16:05", followIn: 2, firstIn: 30, needByIn: 10, sentAgo: null, log: [{ daysAgo: 6, time: "09:30", kind: "status", text: "Status changed from Under review to Awaiting information" }, { daysAgo: 6, time: "09:32", kind: "note", text: "Emailed Rupert asking for the usual days, the delivery address and how the gluten-free requirement applies." }] },
  { company: "Orchard Health Partnership", sector: "Healthcare", contactName: "Dr Amira Qureshi", jobTitle: "Practice Lead", email: "amira@orchardhealth.example.com", phone: "07700 900355", town: "Kidderminster", postcode: "DY10", headcount: 35, frequency: "monthly", fulfilment: "delivery", dietary: ["Halal", "Vegetarian"], message: "Monthly team meeting lunch for our clinical and admin staff. Please quote for around 35.", status: "prepared", daysAgo: 9, time: "11:40", followIn: 0, firstIn: 12, needByIn: 1, sentAgo: null, log: [{ daysAgo: 7, time: "15:00", kind: "note", text: "Menu options shortlisted with Amira." }, { daysAgo: 3, time: "10:10", kind: "status", text: "Status changed from Under review to Quotation prepared" }, { daysAgo: 3, time: "10:11", kind: "quotation", text: "Quotation marked as prepared" }] },
  { company: "Foundry Lane Studios", sector: "Events & venues", contactName: "Jess Okafor", jobTitle: "Production Coordinator", email: "jess@foundrylane.example.com", phone: "07700 900366", town: "Birmingham", postcode: "B9", headcount: 120, frequency: "oneoff", fulfilment: "delivery", dietary: ["Vegetarian", "Vegan", "Halal"], message: "A two-day shoot with a large crew. Looking for hot meals on both days. Numbers may change nearer the time.", status: "quoted", daysAgo: 12, time: "08:50", followIn: -2, firstIn: 9, needByIn: null, sentAgo: 6, log: [{ daysAgo: 8, time: "13:20", kind: "status", text: "Status changed from Quotation prepared to Quotation sent" }, { daysAgo: 8, time: "13:21", kind: "quotation", text: "Quotation marked as sent" }, { daysAgo: 5, time: "16:30", kind: "note", text: "Jess said the numbers are still moving. Will confirm after Friday's call sheet." }] },
  { company: "Penrose Logistics", sector: "Other", contactName: "Alan Whitby", jobTitle: "Depot Manager", email: "alan@penroselogistics.example.com", phone: "07700 900377", town: "Telford", postcode: "TF3", headcount: 70, frequency: "weekly", fulfilment: "delivery", dietary: ["Halal"], message: "Hot food for the depot night shift, once a week to start with. Happy to discuss days and times.", status: "quoted", daysAgo: 15, time: "12:15", followIn: 3, firstIn: 14, needByIn: null, sentAgo: 4, log: [{ daysAgo: 10, time: "10:40", kind: "status", text: "Status changed from Awaiting information to Quotation prepared" }, { daysAgo: 4, time: "09:20", kind: "status", text: "Status changed from Quotation prepared to Quotation sent" }] },
  { company: "Ashgrove Property Group", sector: "Office", contactName: "Louise Carmichael", jobTitle: "Executive Assistant", email: "louise@ashgrove.example.com", phone: "07700 900388", town: "Birmingham", postcode: "B1", headcount: 25, frequency: "monthly", fulfilment: "collection", dietary: ["Vegetarian"], message: "Board lunch on the first Monday of each month. We would collect from you.", status: "accepted", daysAgo: 26, time: "15:30", followIn: null, firstIn: 7, needByIn: null, sentAgo: 15, log: [{ daysAgo: 15, time: "11:00", kind: "status", text: "Status changed from Quotation prepared to Quotation sent" }, { daysAgo: 9, time: "14:05", kind: "status", text: "Status changed from Quotation sent to Accepted" }, { daysAgo: 9, time: "14:06", kind: "note", text: "Louise accepted by email. First collection to be confirmed once the order details are agreed." }] },
  { company: "Tern Hill Training Centre", sector: "Education", contactName: "Matthew Ellery", jobTitle: "Centre Manager", email: "matthew@ternhill.example.com", phone: "07700 900399", town: "Shrewsbury", postcode: "SY2", headcount: 150, frequency: "weekly", fulfilment: "delivery", dietary: ["Halal", "Vegetarian", "Gluten-free"], message: "Lunches for residential courses, five days a week during term time.", status: "declined", daysAgo: 22, time: "09:25", followIn: null, firstIn: 30, needByIn: null, sentAgo: 14, log: [{ daysAgo: 14, time: "12:00", kind: "status", text: "Status changed from Quotation prepared to Quotation sent" }, { daysAgo: 8, time: "10:30", kind: "status", text: "Status changed from Quotation sent to Declined" }, { daysAgo: 8, time: "10:32", kind: "note", text: "Matthew chose another arrangement. Thanked him and kept the details on file." }] },
  { company: "Redcliffe Design Agency", sector: "Office", contactName: "Tara Bishop", jobTitle: "Studio Manager", email: "tara@redcliffe.example.com", phone: "07700 900400", town: "Stourbridge", postcode: "DY8", headcount: null, frequency: "other", fulfilment: "unsure", dietary: [], message: "Interested in lunches for team days, maybe once a month. Not sure about numbers yet. How does it usually work?", status: "new", daysAgo: 2, time: "17:30", followIn: null, firstIn: null, needByIn: null, sentAgo: null },
  { company: "Millbrook Care Homes", sector: "Healthcare", contactName: "Grace Adeyemi", jobTitle: "Operations Lead", email: "grace@millbrookcare.example.com", phone: "07700 900411", town: "Bromsgrove", postcode: "B60", headcount: 90, frequency: "fortnightly", fulfilment: "delivery", dietary: ["Vegetarian", "Gluten-free", "Nut-free"], message: "We are looking at an occasional hot meal for our staff across three sites. Could you tell us what you can offer?", status: "review", daysAgo: 10, time: "13:00", followIn: 4, firstIn: 40, needByIn: 14, sentAgo: null, log: [{ daysAgo: 9, time: "10:00", kind: "note", text: "Grace would like one quotation covering all three sites. Waiting on the site addresses." }] },
  { company: "Windrush Events", sector: "Events & venues", contactName: "Oliver Banks", jobTitle: "Event Producer", email: "oliver@windrush.example.com", phone: "07700 900422", town: "Cheltenham", postcode: "GL50", headcount: 200, frequency: "oneoff", fulfilment: "delivery", dietary: ["Halal", "Vegan"], message: "A company away day for about 200 people next spring. Early enquiry to understand what is possible.", status: "prepared", daysAgo: 6, time: "11:10", followIn: 2, firstIn: 80, needByIn: 12, sentAgo: null, log: [{ daysAgo: 1, time: "15:45", kind: "status", text: "Status changed from Awaiting information to Quotation prepared" }, { daysAgo: 1, time: "15:46", kind: "quotation", text: "Quotation marked as prepared" }] },
];

export function demoCorporate(today: string): CorporateEnquiry[] {
  return SEEDS.map((s, i) => {
    const { daysAgo, time, followIn, firstIn, needByIn, sentAgo, log, ...rest } = s;
    const receivedAt = demoStamp(daysAgo, time, today);
    const base = [activity("received", "Enquiry received from the website form (demo)", "Website", receivedAt)];
    const extra = (log ?? []).map((l) => activity(l.kind, l.text, "Demo user", demoStamp(l.daysAgo, l.time, today)));
    return {
      ...rest,
      id: 2001 + i,
      ref: `CC-${2001 + i}`,
      receivedAt,
      firstNeededOn: firstIn === null ? null : addDays(today, firstIn),
      quoteNeededBy: needByIn === null ? null : addDays(today, needByIn),
      quoteSentOn: sentAgo === null ? null : addDays(today, -sentAgo),
      followUpOn: followIn === null ? null : addDays(today, followIn),
      activity: [...base, ...extra],
    };
  });
}
