/*
 * Partnerships: proposals from other businesses and organisations that want to work with Curry Crafted (a café, a venue, a courier,
 * a charity, a content creator). This file holds the types, the demo data and the pure functions the screen uses (filter, count, change, export).
 *
 * DEMO PHASE: there is no partnership enquiry API yet, so the page runs on the clearly labelled fixtures below. Nothing here is saved.
 * When the API exists, replace `demoPartnerships()` with a fetch and each `with…` change function with its API call.
 *
 * On purpose, nothing here defines commercial terms or commitments: no commission, fees, revenue share, exclusivity, discounts, contract
 * lengths or service levels. What an applicant proposes is shown as their own suggestion. The review checks only record that staff looked
 * at something; ticking one does not approve anything. "Taken forward" means the idea moves to the next conversation, not that anything is agreed.
 */
import { addDays } from "./dates";
import { dayLabel } from "./download";
import { activity, type ActivityEntry, csvText, demoStamp, followUpState } from "./enquiries";

/** What kind of organisation is asking. */
export const PARTNER_TYPES = ["Food business or restaurant", "Venue or events company", "Delivery or logistics", "Supplier or producer", "Community or charity", "Media or content creator", "Employer or workplace", "Other"] as const;
export type PartnerType = (typeof PARTNER_TYPES)[number];

/** The kind of link-up they are suggesting. These are the applicant's ideas, not offers from Curry Crafted. */
export const PROPOSAL_TYPES = ["Referral or promotion", "Joint event or tasting", "Product or supply link-up", "Delivery or collection help", "Community or charity project", "Something else"] as const;
export type ProposalType = (typeof PROPOSAL_TYPES)[number];

/** When they would like to start, as they put it. It is a wish, not a plan. */
export const TIMINGS = ["As soon as possible", "Within three months", "More than three months away", "No fixed timing"] as const;
export type Timing = (typeof TIMINGS)[number];

export const STATUSES = [
  { value: "new", label: "New" },
  { value: "review", label: "Under review" },
  { value: "info", label: "Awaiting information" },
  { value: "talks", label: "In discussion" },
  { value: "forward", label: "Taken forward" },
  { value: "hold", label: "On hold" },
  { value: "declined", label: "Not taking forward" },
] as const;
export type Status = (typeof STATUSES)[number]["value"];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.value, s.label])) as Record<Status, string>;
/** Still being worked on (or parked to come back to), so a follow-up date makes sense. */
const OPEN: readonly Status[] = ["new", "review", "info", "talks", "hold"];
export const isOpen = (s: Status): boolean => OPEN.includes(s);

/** What staff looked at while reviewing. Ticking one only records that it was done. */
export const CHECKS = [
  { key: "org", label: "Organisation details checked" },
  { key: "online", label: "Website or social pages looked at" },
  { key: "reach", label: "Reach or audience figures looked at" },
  { key: "fit", label: "Fit with Curry Crafted considered" },
  { key: "team", label: "Proposal discussed with the team" },
] as const;
export type CheckKey = (typeof CHECKS)[number]["key"];
export type Checks = Record<CheckKey, boolean>;
export const checksDone = (c: Checks): number => CHECKS.filter((x) => c[x.key]).length;

export type PartnerEnquiry = {
  id: number;
  ref: string;
  organisation: string;
  partnerType: PartnerType;
  proposalType: ProposalType;
  /** One line in their own words: what they suggest. */
  summary: string;
  /** How far they say they reach, in their words. Never checked or verified, so it is always labelled "as they describe it". */
  reach: string | null;
  /** Host name or address, as typed. Only turned into a link by `websiteHref`. */
  website: string | null;
  /** "Online only" when they have no local base. */
  town: string;
  postcode: string;
  timing: Timing;
  contactName: string;
  jobTitle: string;
  email: string;
  phone: string;
  message: string;
  status: Status;
  checks: Checks;
  followUpOn: string | null;
  receivedAt: string;
  activity: ActivityEntry[];
};

export type ReviewFilter = "all" | "none" | "partial" | "complete";
export type Filters = {
  q: string;
  status: "all" | Status;
  partnerType: "all" | PartnerType;
  proposal: "all" | ProposalType;
  review: ReviewFilter;
  sort: "newest" | "followup" | "name" | "review";
  page: number;
};
export const DEFAULT_FILTERS: Filters = { q: "", status: "all", partnerType: "all", proposal: "all", review: "all", sort: "newest", page: 1 };
export const PAGE_SIZE = 8;

/** A web address that is safe to put in a link: only http(s), a real-looking host, no embedded passwords. Anything else gives null. */
export function websiteHref(site: string | null | undefined): string | null {
  const raw = (site ?? "").trim();
  if (!raw || /\s/.test(raw)) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if ((u.protocol !== "https:" && u.protocol !== "http:") || !u.hostname.includes(".") || u.username || u.password) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** The address as shown to staff: no protocol, no trailing slash. */
export function websiteLabel(site: string | null | undefined): string {
  return (site ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

const orgKey = (name: string): string => name.trim().toLowerCase().replace(/\s+/g, " ");

/** How many other enquiries came from the same organisation (any status), so staff see the history before replying. */
export function repeatCount(list: PartnerEnquiry[], e: PartnerEnquiry): number {
  const key = orgKey(e.organisation);
  return list.filter((x) => x.id !== e.id && orgKey(x.organisation) === key).length;
}

export const locationText = (e: Pick<PartnerEnquiry, "town" | "postcode">): string => `${e.town} ${e.postcode}`.trim();

export function reviewState(c: Checks): Exclude<ReviewFilter, "all"> {
  const n = checksDone(c);
  return n === 0 ? "none" : n === CHECKS.length ? "complete" : "partial";
}

/* ---- Filtering ---- */

function matchesText(e: PartnerEnquiry, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [e.ref, e.organisation, e.partnerType, e.proposalType, e.summary, e.contactName, e.email, e.town, e.postcode].some((v) => v.toLowerCase().includes(needle));
}

/** Everything except the status tab, so the tab counts always match what the other filters would show. */
function matchesOthers(e: PartnerEnquiry, f: Filters): boolean {
  return matchesText(e, f.q) && (f.partnerType === "all" || e.partnerType === f.partnerType) && (f.proposal === "all" || e.proposalType === f.proposal) && (f.review === "all" || reviewState(e.checks) === f.review);
}

export function statusCounts(list: PartnerEnquiry[], f: Filters): Record<"all" | Status, number> {
  const out = { all: 0, new: 0, review: 0, info: 0, talks: 0, forward: 0, hold: 0, declined: 0 } as Record<"all" | Status, number>;
  for (const e of list) {
    if (!matchesOthers(e, f)) continue;
    out.all += 1;
    out[e.status] += 1;
  }
  return out;
}

export function filterPartnerships(list: PartnerEnquiry[], f: Filters): PartnerEnquiry[] {
  const rows = list.filter((e) => matchesOthers(e, f) && (f.status === "all" || e.status === f.status));
  const newest = (a: PartnerEnquiry, b: PartnerEnquiry) => b.receivedAt.localeCompare(a.receivedAt) || b.id - a.id;
  if (f.sort === "followup") {
    // Open enquiries with a follow-up first (soonest first), then open ones without, then finished ones.
    const rank = (e: PartnerEnquiry) => (!isOpen(e.status) ? 2 : e.followUpOn ? 0 : 1);
    return rows.sort((a, b) => rank(a) - rank(b) || (a.followUpOn ?? "").localeCompare(b.followUpOn ?? "") || newest(a, b));
  }
  if (f.sort === "name") return rows.sort((a, b) => a.organisation.localeCompare(b.organisation, "en-GB", { sensitivity: "base" }) || newest(a, b));
  if (f.sort === "review") return rows.sort((a, b) => checksDone(b.checks) - checksDone(a.checks) || newest(a, b));
  return rows.sort(newest);
}

export type PartnerPage = { rows: PartnerEnquiry[]; total: number; page: number; pages: number };
export function pageOf(rows: PartnerEnquiry[], page: number, size = PAGE_SIZE): PartnerPage {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), total: rows.length, page: p, pages };
}

export type Kpis = { fresh: number; reviewing: number; talks: number; forward: number; followUpsDue: number };
export function partnershipKpis(list: PartnerEnquiry[], today: string): Kpis {
  const k: Kpis = { fresh: 0, reviewing: 0, talks: 0, forward: 0, followUpsDue: 0 };
  for (const e of list) {
    if (e.status === "new") k.fresh += 1;
    if (e.status === "review" || e.status === "info") k.reviewing += 1;
    if (e.status === "talks") k.talks += 1;
    if (e.status === "forward") k.forward += 1;
    const f = followUpState(e.followUpOn, today);
    if (isOpen(e.status) && (f === "overdue" || f === "today")) k.followUpsDue += 1;
  }
  return k;
}

/* ---- Changes. Each returns a new enquiry with a history entry; the screen decides who and when. ---- */

export function withStatus(e: PartnerEnquiry, status: Status, by: string, at: string): PartnerEnquiry {
  if (status === e.status) return e;
  return { ...e, status, activity: [...e.activity, activity("status", `Status changed from ${STATUS_LABEL[e.status]} to ${STATUS_LABEL[status]}`, by, at)] };
}

export function withFollowUp(e: PartnerEnquiry, date: string | null, by: string, at: string): PartnerEnquiry {
  if (date === e.followUpOn) return e;
  return { ...e, followUpOn: date, activity: [...e.activity, activity("followup", date ? `Follow-up set for ${dayLabel(date)}` : "Follow-up cleared", by, at)] };
}

export function withCheck(e: PartnerEnquiry, key: CheckKey, value: boolean, by: string, at: string): PartnerEnquiry {
  if (e.checks[key] === value) return e;
  const label = CHECKS.find((c) => c.key === key)?.label ?? key;
  return { ...e, checks: { ...e.checks, [key]: value }, activity: [...e.activity, activity("checklist", `${label}: ${value ? "ticked" : "unticked"}`, by, at)] };
}

export function withNote(e: PartnerEnquiry, note: string, by: string, at: string): PartnerEnquiry {
  return { ...e, activity: [...e.activity, activity("note", note, by, at)] };
}

/* ---- Export ---- */

export function partnershipsCsv(rows: PartnerEnquiry[]): string {
  return csvText(
    ["Reference", "Organisation", "Partner type", "Proposal type", "Summary", "Based in", "Reach (as they describe it)", "Hoped-for timing", "Website", "Contact", "Job title", "Email", "Phone", "Status", "Review checks done", "Follow-up", "Received", "Message"],
    rows.map((e) => [e.ref, e.organisation, e.partnerType, e.proposalType, e.summary, locationText(e), e.reach ?? "", e.timing, websiteLabel(e.website), e.contactName, e.jobTitle, e.email, e.phone, STATUS_LABEL[e.status], `${checksDone(e.checks)} of ${CHECKS.length}`, e.followUpOn ?? "", e.receivedAt.slice(0, 10), e.message]),
  );
}

/* ---- Demo data (clearly fictional organisations, example.com addresses and Ofcom drama-range phone numbers) ---- */

const none: Checks = { org: false, online: false, reach: false, fit: false, team: false };
const all = (...keys: CheckKey[]): Checks => ({ ...none, ...Object.fromEntries(keys.map((k) => [k, true])) });

type Seed = Omit<PartnerEnquiry, "id" | "ref" | "receivedAt" | "followUpOn" | "activity"> & {
  daysAgo: number;
  time: string;
  followIn: number | null;
  log?: { daysAgo: number; time: string; kind: ActivityEntry["kind"]; text: string }[];
};

const SEEDS: Seed[] = [
  { organisation: "Harbourside Community Kitchen", partnerType: "Community or charity", proposalType: "Community or charity project", summary: "A monthly community meal using Curry Crafted dishes", reach: "Around 120 regular attendees", website: "harbourside-kitchen.example.com", town: "Wolverhampton", postcode: "WV1", timing: "Within three months", contactName: "Priya Nair", jobTitle: "Volunteer Coordinator", email: "priya@harbourside-kitchen.example.com", phone: "07700 900701", message: "We run a community meal on the first Saturday of each month and would love to talk about working with you. We are a registered charity and run on volunteers.", status: "new", checks: none, daysAgo: 0, time: "09:20", followIn: 1 },
  { organisation: "Brindle & Oak Cafés", partnerType: "Food business or restaurant", proposalType: "Referral or promotion", summary: "Promote each other's food to our customers", reach: "Three cafés, about 400 customers a week (their estimate)", website: "brindleandoak.example.com", town: "Stratford-upon-Avon", postcode: "CV37", timing: "As soon as possible", contactName: "Callum Brindle", jobTitle: "Owner", email: "callum@brindleandoak.example.com", phone: "07700 900702", message: "We spoke last year and the timing was not right. Things have changed and we would like to try again with a simpler idea: sharing each other's news with our customers.", status: "new", checks: none, daysAgo: 2, time: "15:10", followIn: 0 },
  { organisation: "Foxglove Events Co.", partnerType: "Venue or events company", proposalType: "Joint event or tasting", summary: "A tasting evening at our venue for corporate clients", reach: "A client list of around 1,800 event organisers", website: "foxgloveevents.example.com", town: "Birmingham", postcode: "B1", timing: "More than three months away", contactName: "Isla Fernandes", jobTitle: "Partnerships Manager", email: "isla@foxgloveevents.example.com", phone: "07700 900703", message: "We host client evenings throughout the year and would like to explore a tasting night. Early conversation only at this stage.", status: "new", checks: none, daysAgo: 3, time: "11:45", followIn: null },
  { organisation: "Rapid Route Couriers", partnerType: "Delivery or logistics", proposalType: "Delivery or collection help", summary: "Local chilled deliveries using our vans", reach: null, website: "rapidroute.example.com", town: "Coventry", postcode: "CV3", timing: "No fixed timing", contactName: "Dev Malhotra", jobTitle: "Business Development", email: "dev@rapidroute.example.com", phone: "07700 900704", message: "We run chilled vans across the West Midlands and have spare capacity. Happy to talk through what would suit you.", status: "review", checks: all("org", "online"), daysAgo: 7, time: "10:30", followIn: -1, log: [{ daysAgo: 6, time: "14:00", kind: "note", text: "Looked at their website. They list refrigerated vans but no details of the area covered." }, { daysAgo: 6, time: "14:01", kind: "checklist", text: "Website or social pages looked at: ticked" }] },
  { organisation: "Kettle & Crumb Bakery", partnerType: "Food business or restaurant", proposalType: "Product or supply link-up", summary: "A one-off dessert made together", reach: "Sells through three farm shops (their words)", website: "kettleandcrumb.example.com", town: "Warwick", postcode: "CV34", timing: "Within three months", contactName: "Nadia Brooks", jobTitle: "Head Baker", email: "nadia@kettleandcrumb.example.com", phone: "07700 900705", message: "We are a small bakery and think our desserts could sit well alongside your curries. We would love to chat about a one-off collaboration.", status: "review", checks: all("org"), daysAgo: 9, time: "13:05", followIn: 3 },
  { organisation: "Meadowlark Farm Produce", partnerType: "Supplier or producer", proposalType: "Product or supply link-up", summary: "Seasonal vegetables from our farm", reach: null, website: "meadowlarkfarm.example.com", town: "Evesham", postcode: "WR11", timing: "Within three months", contactName: "Owen Pritchard", jobTitle: "Farm Manager", email: "owen@meadowlarkfarm.example.com", phone: "07700 900706", message: "We grow vegetables on the Vale of Evesham and would like to offer them for your kitchen if there is a fit.", status: "info", checks: all("org", "online"), daysAgo: 12, time: "16:25", followIn: 2, log: [{ daysAgo: 10, time: "09:50", kind: "status", text: "Status changed from Under review to Awaiting information" }, { daysAgo: 10, time: "09:52", kind: "note", text: "Emailed Owen asking what he grows and in which months. Waiting for his reply." }] },
  { organisation: "Lantern Lifestyle", partnerType: "Media or content creator", proposalType: "Referral or promotion", summary: "Recipe and meal videos featuring the dishes", reach: "About 48,000 social media followers (their figure, not checked)", website: "lanternlifestyle.example.com", town: "Online only", postcode: "", timing: "As soon as possible", contactName: "Zara Whitlock", jobTitle: "Creator", email: "zara@lanternlifestyle.example.com", phone: "07700 900707", message: "I make food videos and would like to feature your dishes. Happy to send examples of previous work.", status: "talks", checks: all("org", "online", "reach"), daysAgo: 15, time: "12:15", followIn: 0, log: [{ daysAgo: 11, time: "11:00", kind: "status", text: "Status changed from Under review to In discussion" }, { daysAgo: 11, time: "11:02", kind: "note", text: "First call held. Zara sent links to earlier videos. No terms were discussed." }] },
  { organisation: "Sterling & Vale Accountants", partnerType: "Employer or workplace", proposalType: "Referral or promotion", summary: "Share Curry Crafted with our staff and clients", reach: "About 85 staff across two offices", website: "sterlingvale.example.com", town: "Solihull", postcode: "B91", timing: "Within three months", contactName: "Helen Okoro", jobTitle: "Office Manager", email: "helen@sterlingvale.example.com", phone: "07700 900708", message: "Our team often orders lunch and we would like to tell staff and clients about you. Not sure what would work best, so we would like to talk.", status: "talks", checks: all("org", "online", "fit"), daysAgo: 20, time: "09:40", followIn: 4, log: [{ daysAgo: 14, time: "15:30", kind: "status", text: "Status changed from Awaiting information to In discussion" }] },
  { organisation: "Northfield Cricket Club", partnerType: "Community or charity", proposalType: "Joint event or tasting", summary: "A food stall on a match day", reach: "Around 250 members and regular spectators", website: "northfieldcc.example.com", town: "Birmingham", postcode: "B31", timing: "More than three months away", contactName: "Graham Patel", jobTitle: "Club Secretary", email: "graham@northfieldcc.example.com", phone: "07700 900709", message: "We would like a food stall at one of our home matches next season. Our committee meets monthly and could look at ideas.", status: "forward", checks: all("org", "online", "reach", "fit", "team"), daysAgo: 30, time: "10:00", followIn: null, log: [{ daysAgo: 18, time: "14:20", kind: "status", text: "Status changed from In discussion to Taken forward" }, { daysAgo: 18, time: "14:22", kind: "note", text: "Taking the idea forward to a planning call with the committee. No terms have been discussed." }] },
  { organisation: "Silverleaf Wellness Studios", partnerType: "Employer or workplace", proposalType: "Referral or promotion", summary: "Meal suggestions for our studio members", reach: "About 600 studio members", website: "silverleafwellness.example.com", town: "Leamington Spa", postcode: "CV32", timing: "No fixed timing", contactName: "Maya Chen", jobTitle: "Studio Director", email: "maya@silverleafwellness.example.com", phone: "07700 900710", message: "Our members often ask where to find good healthy meals. We would like to see whether there is a link-up that suits both of us.", status: "hold", checks: all("org", "online"), daysAgo: 26, time: "14:35", followIn: 20, log: [{ daysAgo: 16, time: "10:15", kind: "status", text: "Status changed from Under review to On hold" }, { daysAgo: 16, time: "10:16", kind: "note", text: "Parked for now. Told Maya we would come back to her later." }] },
  { organisation: "GreenPlate Marketplace Ltd", partnerType: "Other", proposalType: "Something else", summary: "List Curry Crafted on their online marketplace", reach: "Says it has \"a large national customer base\"", website: "greenplate.example.com", town: "Online only", postcode: "", timing: "As soon as possible", contactName: "Jordan Ellis", jobTitle: "Account Executive", email: "jordan@greenplate.example.com", phone: "07700 900711", message: "We would like to list your products on our marketplace and can set you up quickly.", status: "declined", checks: all("org"), daysAgo: 35, time: "11:20", followIn: null, log: [{ daysAgo: 28, time: "13:00", kind: "status", text: "Status changed from Under review to Not taking forward" }, { daysAgo: 28, time: "13:02", kind: "note", text: "Not taking this forward at this stage. Thanked Jordan and kept the details on file." }] },
  { organisation: "Brindle & Oak Cafés", partnerType: "Food business or restaurant", proposalType: "Referral or promotion", summary: "A shared loyalty card between our cafés and you", reach: "Two cafés at the time", website: "brindleandoak.example.com", town: "Stratford-upon-Avon", postcode: "CV37", timing: "Within three months", contactName: "Callum Brindle", jobTitle: "Owner", email: "callum@brindleandoak.example.com", phone: "07700 900702", message: "We would like to share a loyalty card between our cafés and your range. Keen to hear what you think.", status: "declined", checks: all("org", "online", "fit"), daysAgo: 80, time: "10:10", followIn: null, log: [{ daysAgo: 70, time: "09:30", kind: "status", text: "Status changed from Under review to Not taking forward" }, { daysAgo: 70, time: "09:31", kind: "note", text: "The timing was not right. Thanked Callum and kept the details on file." }] },
];

export function demoPartnerships(today: string): PartnerEnquiry[] {
  return SEEDS.map((s, i) => {
    const { daysAgo, time, followIn, log, ...rest } = s;
    const receivedAt = demoStamp(daysAgo, time, today);
    const base = [activity("received", "Enquiry received from the website form (demo)", "Website", receivedAt)];
    const extra = (log ?? []).map((l) => activity(l.kind, l.text, "Demo user", demoStamp(l.daysAgo, l.time, today)));
    return { ...rest, id: 4001 + i, ref: `PT-${4001 + i}`, receivedAt, followUpOn: followIn === null ? null : addDays(today, followIn), activity: [...base, ...extra] };
  });
}
