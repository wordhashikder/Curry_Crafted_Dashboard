/*
 * Outside Catering: enquiries from people who want food for an event somewhere else (a wedding, a party, a company day, a celebration).
 * This file holds the types, the demo data and the pure functions the screen uses (filter, count, change, export).
 *
 * DEMO PHASE: there is no event catering enquiry API yet, so the page runs on the clearly labelled fixtures below. Nothing here is saved.
 * When the API exists, replace `demoOutside()` with a fetch and each `with…` change function with its API call.
 *
 * On purpose, nothing here defines prices, catering packages, staffing commitments or service policies. The services listed are only
 * what the enquirer asked for; whether Curry Crafted can provide them is decided when the quotation is prepared. The checklist records
 * what staff have confirmed with the client, it does not decide anything.
 */
import { addDays } from "./dates";
import { dayLabel } from "./download";
import { activity, type ActivityEntry, csvText, demoStamp, followUpState } from "./enquiries";

export const EVENT_TYPES = ["Wedding", "Birthday or anniversary", "Corporate event", "Religious or cultural celebration", "Community or charity", "Private party", "Other"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const VENUE_TYPES = ["Private home", "Hired hall or venue", "Marquee or outdoor", "Workplace", "Not decided"] as const;
export type VenueType = (typeof VENUE_TYPES)[number];

/** What the enquirer could ask for on a future form. These are requests, not promises. */
export const SERVICES = ["Delivery to the venue", "Collection by the client", "Staff to serve", "Setup and food display", "Plates, cutlery and serving dishes", "Drinks", "Clear-up after the event"] as const;

/** Guest-number bands used only to filter the list. They are not pricing or service tiers. */
export const GUEST_BANDS = [
  { value: "s", label: "Up to 30 guests", test: (n: number) => n <= 30 },
  { value: "m", label: "31 to 80 guests", test: (n: number) => n >= 31 && n <= 80 },
  { value: "l", label: "81 to 150 guests", test: (n: number) => n >= 81 && n <= 150 },
  { value: "xl", label: "Over 150 guests", test: (n: number) => n > 150 },
] as const;
export type GuestBand = (typeof GUEST_BANDS)[number]["value"];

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

/** Things staff confirm with the client before the event. Ticking one only records that it was confirmed. */
export const CHECKS = [
  { key: "date", label: "Date and time confirmed" },
  { key: "venue", label: "Venue and access details confirmed" },
  { key: "guests", label: "Final guest number confirmed" },
  { key: "dietary", label: "Dietary needs confirmed" },
  { key: "services", label: "Service requests agreed" },
] as const;
export type CheckKey = (typeof CHECKS)[number]["key"];
export type Checks = Record<CheckKey, boolean>;
export const checksDone = (c: Checks): number => CHECKS.filter((x) => c[x.key]).length;

export type OutsideEnquiry = {
  id: number;
  ref: string;
  /** What the enquirer calls the event, for example "Khan family wedding". */
  eventName: string;
  eventType: EventType;
  /** Event day, YYYY-MM-DD, or null when the date is not fixed yet. */
  eventDate: string | null;
  /** The time they want the food, HH:MM, or null. */
  foodTime: string | null;
  /** Expected guests, or null when they didn't say. */
  guests: number | null;
  venueName: string;
  venueType: VenueType;
  town: string;
  postcode: string;
  services: string[];
  dietary: string[];
  contactName: string;
  email: string;
  phone: string;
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
  eventType: "all" | EventType;
  when: "all" | "next30" | "later" | "past" | "unfixed";
  guests: "all" | GuestBand | "unknown";
  sort: "newest" | "eventdate" | "followup" | "guests";
  page: number;
};
export const DEFAULT_FILTERS: Filters = { q: "", status: "all", eventType: "all", when: "all", guests: "all", sort: "newest", page: 1 };
export const PAGE_SIZE = 8;
/** How far ahead "coming up" looks. A viewing window for the list only, not a booking rule. */
export const SOON_DAYS = 30;

const dayMs = 86_400_000;
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / dayMs);
}

export type DateState = "unfixed" | "past" | "today" | "soon" | "later";
export function dateState(e: Pick<OutsideEnquiry, "eventDate">, today: string): DateState {
  if (!e.eventDate) return "unfixed";
  const d = daysUntil(e.eventDate, today);
  if (d < 0) return "past";
  if (d === 0) return "today";
  return d <= SOON_DAYS ? "soon" : "later";
}

/** The small line under the event date: how far away it is. */
export function dateNote(e: Pick<OutsideEnquiry, "eventDate">, today: string): string {
  if (!e.eventDate) return "Date not fixed";
  const d = daysUntil(e.eventDate, today);
  if (d < 0) return `${-d} ${-d === 1 ? "day" : "days"} ago`;
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  return `In ${d} days`;
}

/** An open enquiry whose event day has already passed needs attention (reply, or close it). */
export const datePassed = (e: Pick<OutsideEnquiry, "eventDate" | "status">, today: string): boolean => isOpen(e.status) && dateState(e, today) === "past";

/** How many other live enquiries ask for the same day. Declined ones don't count. */
export function sameDateCount(list: OutsideEnquiry[], e: OutsideEnquiry): number {
  if (!e.eventDate || e.status === "declined") return 0;
  return list.filter((x) => x.id !== e.id && x.eventDate === e.eventDate && x.status !== "declined").length;
}

export function guestsText(e: Pick<OutsideEnquiry, "guests">): string {
  return e.guests === null ? "Not given" : `${e.guests.toLocaleString("en-GB")} ${e.guests === 1 ? "guest" : "guests"}`;
}

export function timeText(foodTime: string | null): string {
  return foodTime ? `food wanted for ${foodTime}` : "";
}

/* ---- Filtering ---- */

function matchesText(e: OutsideEnquiry, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return [e.ref, e.eventName, e.eventType, e.contactName, e.email, e.venueName, e.town, e.postcode].some((v) => v.toLowerCase().includes(needle));
}

function matchesGuests(e: OutsideEnquiry, g: Filters["guests"]): boolean {
  if (g === "all") return true;
  if (e.guests === null) return g === "unknown";
  const band = GUEST_BANDS.find((b) => b.value === g);
  return band ? band.test(e.guests) : false;
}

function matchesWhen(e: OutsideEnquiry, w: Filters["when"], today: string): boolean {
  if (w === "all") return true;
  const s = dateState(e, today);
  if (w === "next30") return s === "today" || s === "soon";
  if (w === "later") return s === "later";
  if (w === "past") return s === "past";
  return s === "unfixed";
}

/** Everything except the status tab, so the tab counts always match what the other filters would show. */
function matchesOthers(e: OutsideEnquiry, f: Filters, today: string): boolean {
  return matchesText(e, f.q) && (f.eventType === "all" || e.eventType === f.eventType) && matchesGuests(e, f.guests) && matchesWhen(e, f.when, today);
}

export function statusCounts(list: OutsideEnquiry[], f: Filters, today: string): Record<"all" | Status, number> {
  const out = { all: 0, new: 0, review: 0, info: 0, quoted: 0, accepted: 0, declined: 0 } as Record<"all" | Status, number>;
  for (const e of list) {
    if (!matchesOthers(e, f, today)) continue;
    out.all += 1;
    out[e.status] += 1;
  }
  return out;
}

export function filterOutside(list: OutsideEnquiry[], f: Filters, today: string): OutsideEnquiry[] {
  const rows = list.filter((e) => matchesOthers(e, f, today) && (f.status === "all" || e.status === f.status));
  const newest = (a: OutsideEnquiry, b: OutsideEnquiry) => b.receivedAt.localeCompare(a.receivedAt) || b.id - a.id;
  if (f.sort === "eventdate") {
    // Coming up first (soonest first), then events that have passed, then enquiries with no date.
    const rank = (e: OutsideEnquiry) => (!e.eventDate ? 2 : e.eventDate < today ? 1 : 0);
    return rows.sort((a, b) => rank(a) - rank(b) || (a.eventDate ?? "").localeCompare(b.eventDate ?? "") || newest(a, b));
  }
  if (f.sort === "followup") {
    const rank = (e: OutsideEnquiry) => (!isOpen(e.status) ? 2 : e.followUpOn ? 0 : 1);
    return rows.sort((a, b) => rank(a) - rank(b) || (a.followUpOn ?? "").localeCompare(b.followUpOn ?? "") || newest(a, b));
  }
  if (f.sort === "guests") return rows.sort((a, b) => (b.guests ?? -1) - (a.guests ?? -1) || newest(a, b));
  return rows.sort(newest);
}

export type OutsidePage = { rows: OutsideEnquiry[]; total: number; page: number; pages: number };
export function pageOf(rows: OutsideEnquiry[], page: number, size = PAGE_SIZE): OutsidePage {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), total: rows.length, page: p, pages };
}

export type Kpis = { fresh: number; planning: number; quotesOut: number; eventsSoon: number; followUpsDue: number };
export function outsideKpis(list: OutsideEnquiry[], today: string): Kpis {
  const k: Kpis = { fresh: 0, planning: 0, quotesOut: 0, eventsSoon: 0, followUpsDue: 0 };
  for (const e of list) {
    if (e.status === "new") k.fresh += 1;
    if (e.status === "review" || e.status === "info") k.planning += 1;
    if (e.status === "quoted") k.quotesOut += 1;
    const s = dateState(e, today);
    if (e.status === "accepted" && (s === "today" || s === "soon")) k.eventsSoon += 1;
    const f = followUpState(e.followUpOn, today);
    if (isOpen(e.status) && (f === "overdue" || f === "today")) k.followUpsDue += 1;
  }
  return k;
}

/* ---- Changes. Each returns a new enquiry with a history entry; the screen decides who and when. ---- */

export function withStatus(e: OutsideEnquiry, status: Status, by: string, at: string): OutsideEnquiry {
  if (status === e.status) return e;
  return { ...e, status, activity: [...e.activity, activity("status", `Status changed from ${STATUS_LABEL[e.status]} to ${STATUS_LABEL[status]}`, by, at)] };
}

export function withFollowUp(e: OutsideEnquiry, date: string | null, by: string, at: string): OutsideEnquiry {
  if (date === e.followUpOn) return e;
  return { ...e, followUpOn: date, activity: [...e.activity, activity("followup", date ? `Follow-up set for ${dayLabel(date)}` : "Follow-up cleared", by, at)] };
}

export function withCheck(e: OutsideEnquiry, key: CheckKey, value: boolean, by: string, at: string): OutsideEnquiry {
  if (e.checks[key] === value) return e;
  const label = CHECKS.find((c) => c.key === key)?.label ?? key;
  return { ...e, checks: { ...e.checks, [key]: value }, activity: [...e.activity, activity("checklist", `${label}: ${value ? "ticked" : "unticked"}`, by, at)] };
}

export function withNote(e: OutsideEnquiry, note: string, by: string, at: string): OutsideEnquiry {
  return { ...e, activity: [...e.activity, activity("note", note, by, at)] };
}

/* ---- Export ---- */

export function outsideCsv(rows: OutsideEnquiry[]): string {
  return csvText(
    ["Reference", "Event", "Event type", "Event date", "Food wanted for", "Guests", "Venue", "Venue type", "Town", "Postcode", "Services requested", "Dietary needs", "Contact", "Email", "Phone", "Status", "Details confirmed", "Follow-up", "Received"],
    rows.map((e) => [e.ref, e.eventName, e.eventType, e.eventDate ?? "", e.foodTime ?? "", e.guests ?? "", e.venueName, e.venueType, e.town, e.postcode, e.services.join("; "), e.dietary.join("; "), e.contactName, e.email, e.phone, STATUS_LABEL[e.status], `${checksDone(e.checks)} of ${CHECKS.length}`, e.followUpOn ?? "", e.receivedAt.slice(0, 10)]),
  );
}

/* ---- Demo data (clearly fictional events, example.com addresses and Ofcom drama-range phone numbers) ---- */

const none: Checks = { date: false, venue: false, guests: false, dietary: false, services: false };
const all = (...keys: CheckKey[]): Checks => ({ ...none, ...Object.fromEntries(keys.map((k) => [k, true])) });

type Seed = Omit<OutsideEnquiry, "id" | "ref" | "receivedAt" | "followUpOn" | "activity" | "eventDate"> & {
  daysAgo: number;
  time: string;
  followIn: number | null;
  /** Days from today, or null for "date not fixed". */
  eventIn: number | null;
  log?: { daysAgo: number; time: string; kind: ActivityEntry["kind"]; text: string }[];
};

const SEEDS: Seed[] = [
  { eventName: "Rahman and Osei wedding reception", eventType: "Wedding", eventIn: 96, foodTime: "18:30", guests: 180, venueName: "Elmhurst Hall", venueType: "Hired hall or venue", town: "Solihull", postcode: "B91", services: ["Delivery to the venue", "Staff to serve", "Setup and food display", "Plates, cutlery and serving dishes"], dietary: ["Halal", "Vegetarian", "Vegan"], contactName: "Yasmin Rahman", email: "yasmin@rahmanosei.example.com", phone: "07700 900511", message: "We are getting married in the spring and would love Curry Crafted for the evening meal. Around 180 guests, and we need a good vegetarian and vegan choice. Could you tell us what is possible?", status: "new", checks: none, daysAgo: 0, time: "08:40", followIn: 1 },
  { eventName: "New Year's Eve open house", eventType: "Private party", eventIn: 7, foodTime: "20:00", guests: 40, venueName: "Private home", venueType: "Private home", town: "Edgbaston", postcode: "B15", services: ["Collection by the client"], dietary: ["Vegetarian"], contactName: "Marcus Bell", email: "marcus@bell.example.com", phone: "07700 900522", message: "Short notice, I know. Hosting about 40 friends on New Year's Eve and would like to collect food on the afternoon of the 31st.", status: "new", checks: none, daysAgo: 1, time: "19:15", followIn: 0 },
  { eventName: "Okafor 50th birthday", eventType: "Birthday or anniversary", eventIn: null, foodTime: null, guests: null, venueName: "Not chosen yet", venueType: "Not decided", town: "Coventry", postcode: "CV1", services: [], dietary: [], contactName: "Ngozi Okafor", email: "ngozi@okafor.example.com", phone: "07700 900533", message: "Planning a big birthday for my husband sometime this year. We have not got a date or venue yet. How does it usually work with you?", status: "new", checks: none, daysAgo: 2, time: "12:05", followIn: null },
  { eventName: "Cartwright & Dunn staff summer party", eventType: "Corporate event", eventIn: 52, foodTime: "13:00", guests: 95, venueName: "Riverside Marquee, Cartwright Farm", venueType: "Marquee or outdoor", town: "Bewdley", postcode: "DY12", services: ["Delivery to the venue", "Staff to serve", "Drinks"], dietary: ["Halal", "Gluten-free", "Nut-free"], contactName: "Imogen Dunn", email: "imogen@cartwrightdunn.example.com", phone: "07700 900544", message: "Annual staff party in a marquee on the farm. Hot lunch for around 95. One guest has a severe nut allergy, so we would want to talk this through first.", status: "review", checks: all("date"), daysAgo: 6, time: "10:30", followIn: -1, log: [{ daysAgo: 5, time: "14:20", kind: "note", text: "Spoke to Imogen. The date is fixed. The allergy needs a proper conversation before any quotation goes out." }, { daysAgo: 5, time: "14:21", kind: "checklist", text: "Date and time confirmed: ticked" }] },
  { eventName: "Eid gathering at the community centre", eventType: "Religious or cultural celebration", eventIn: 24, foodTime: "14:00", guests: 220, venueName: "Highfield Community Centre", venueType: "Hired hall or venue", town: "Smethwick", postcode: "B66", services: ["Delivery to the venue", "Setup and food display", "Clear-up after the event"], dietary: ["Halal", "Vegetarian"], contactName: "Farooq Siddiqui", email: "farooq@highfieldcc.example.com", phone: "07700 900555", message: "Our committee is arranging an open Eid lunch for the neighbourhood. Expecting 200 to 250 people.", status: "review", checks: all("date", "venue"), daysAgo: 8, time: "16:45", followIn: 2 },
  { eventName: "Hartley retirement lunch", eventType: "Corporate event", eventIn: -3, foodTime: "12:30", guests: 28, venueName: "The Old Schoolhouse", venueType: "Hired hall or venue", town: "Lichfield", postcode: "WS13", services: ["Delivery to the venue", "Plates, cutlery and serving dishes"], dietary: ["Vegetarian"], contactName: "Beth Hartley", email: "beth@hartley.example.com", phone: "07700 900566", message: "Retirement lunch for my father's long-serving colleague. Roughly 28 people. We would like to know the next steps.", status: "info", checks: all("date"), daysAgo: 19, time: "09:15", followIn: -4, log: [{ daysAgo: 17, time: "11:00", kind: "status", text: "Status changed from Under review to Awaiting information" }, { daysAgo: 17, time: "11:02", kind: "note", text: "Emailed Beth asking for the venue's address and whether they have a kitchen or only a serving area." }] },
  { eventName: "Patel engagement party", eventType: "Birthday or anniversary", eventIn: 61, foodTime: "19:00", guests: 120, venueName: "The Glasshouse", venueType: "Hired hall or venue", town: "Kings Heath", postcode: "B14", services: ["Delivery to the venue", "Staff to serve", "Drinks", "Setup and food display"], dietary: ["Vegetarian", "Vegan", "Jain"], contactName: "Anita Patel", email: "anita@patelfamily.example.com", phone: "07700 900577", message: "We are celebrating our daughter's engagement and would like a mostly vegetarian menu. Around 120 guests.", status: "info", checks: none, daysAgo: 4, time: "18:20", followIn: 3 },
  { eventName: "St Martin's fundraising supper", eventType: "Community or charity", eventIn: 33, foodTime: "18:00", guests: 70, venueName: "St Martin's Parish Hall", venueType: "Hired hall or venue", town: "Redditch", postcode: "B98", services: ["Delivery to the venue", "Plates, cutlery and serving dishes"], dietary: ["Vegetarian", "Gluten-free"], contactName: "Rev. Susan Marlow", email: "susan@stmartins.example.com", phone: "07700 900588", message: "A charity supper in aid of the food bank. We would be grateful for a quotation for about 70.", status: "quoted", checks: all("date", "venue"), daysAgo: 14, time: "13:35", followIn: -2, log: [{ daysAgo: 6, time: "10:10", kind: "status", text: "Status changed from Awaiting information to Quotation sent" }, { daysAgo: 6, time: "10:12", kind: "note", text: "Quotation emailed to Susan. She will take it to the committee on Thursday." }] },
  { eventName: "Dhillon house-warming", eventType: "Private party", eventIn: 40, foodTime: "17:00", guests: 55, venueName: "Private home", venueType: "Private home", town: "Wednesbury", postcode: "WS10", services: ["Delivery to the venue", "Setup and food display"], dietary: ["Vegetarian", "Halal"], contactName: "Harpreet Dhillon", email: "harpreet@dhillon.example.com", phone: "07700 900599", message: "House-warming for family and neighbours at our new home. About 55 people.", status: "quoted", checks: all("date"), daysAgo: 11, time: "15:50", followIn: 4, log: [{ daysAgo: 3, time: "12:40", kind: "status", text: "Status changed from Under review to Quotation sent" }] },
  { eventName: "Thompson wedding anniversary dinner", eventType: "Birthday or anniversary", eventIn: 20, foodTime: "19:30", guests: 36, venueName: "Lakeside Pavilion", venueType: "Hired hall or venue", town: "Sutton Coldfield", postcode: "B73", services: ["Delivery to the venue", "Staff to serve", "Plates, cutlery and serving dishes"], dietary: ["Halal"], contactName: "Eleanor Thompson", email: "eleanor@thompson.example.com", phone: "07700 900600", message: "Ruby anniversary dinner for family. About 36 guests, served at the table if possible.", status: "accepted", checks: all("date", "venue", "guests"), daysAgo: 25, time: "11:00", followIn: null, log: [{ daysAgo: 12, time: "14:00", kind: "status", text: "Status changed from Quotation sent to Accepted" }, { daysAgo: 12, time: "14:02", kind: "note", text: "Eleanor accepted by email. Final numbers and dietary details to be confirmed two weeks before." }, { daysAgo: 10, time: "10:00", kind: "checklist", text: "Venue and access details confirmed: ticked" }] },
  { eventName: "Brennan family naming ceremony", eventType: "Religious or cultural celebration", eventIn: 20, foodTime: "13:00", guests: 64, venueName: "Brennan family home", venueType: "Private home", town: "Halesowen", postcode: "B63", services: ["Delivery to the venue", "Setup and food display"], dietary: ["Vegetarian", "Vegan"], contactName: "Aoife Brennan", email: "aoife@brennan.example.com", phone: "07700 900611", message: "Naming ceremony for our daughter, held at home. Mostly vegetarian please.", status: "accepted", checks: all("date"), daysAgo: 18, time: "09:45", followIn: null, log: [{ daysAgo: 8, time: "16:15", kind: "status", text: "Status changed from Quotation sent to Accepted" }] },
  { eventName: "Marlowe corporate away day", eventType: "Corporate event", eventIn: -9, foodTime: "12:00", guests: 85, venueName: "Wychbury Conference Centre", venueType: "Hired hall or venue", town: "Hagley", postcode: "DY9", services: ["Delivery to the venue", "Staff to serve"], dietary: ["Halal", "Gluten-free"], contactName: "Tom Marlowe", email: "tom@marlowe.example.com", phone: "07700 900622", message: "Away day lunch for 85. We went with another supplier in the end.", status: "declined", checks: none, daysAgo: 32, time: "10:00", followIn: null, log: [{ daysAgo: 20, time: "09:30", kind: "status", text: "Status changed from Quotation sent to Declined" }, { daysAgo: 20, time: "09:32", kind: "note", text: "Tom chose another supplier. Thanked him and kept the details on file." }] },
];

export function demoOutside(today: string): OutsideEnquiry[] {
  return SEEDS.map((s, i) => {
    const { daysAgo, time, followIn, eventIn, log, ...rest } = s;
    const receivedAt = demoStamp(daysAgo, time, today);
    const base = [activity("received", "Enquiry received from the website form (demo)", "Website", receivedAt)];
    const extra = (log ?? []).map((l) => activity(l.kind, l.text, "Demo user", demoStamp(l.daysAgo, l.time, today)));
    return {
      ...rest,
      id: 3001 + i,
      ref: `OC-${3001 + i}`,
      receivedAt,
      eventDate: eventIn === null ? null : addDays(today, eventIn),
      followUpOn: followIn === null ? null : addDays(today, followIn),
      activity: [...base, ...extra],
    };
  });
}
