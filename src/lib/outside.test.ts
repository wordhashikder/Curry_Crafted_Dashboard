import { describe, expect, it } from "vitest";
import {
  CHECKS,
  DEFAULT_FILTERS,
  EVENT_TYPES,
  GUEST_BANDS,
  STATUSES,
  checksDone,
  dateNote,
  dateState,
  datePassed,
  daysUntil,
  demoOutside,
  filterOutside,
  guestsText,
  isOpen,
  outsideCsv,
  outsideKpis,
  pageOf,
  sameDateCount,
  statusCounts,
  withCheck,
  withFollowUp,
  withNote,
  withStatus,
} from "./outside";

const TODAY = "2026-12-24";
const data = () => demoOutside(TODAY);

describe("outside catering demo data", () => {
  it("is clearly fictional and covers every status and most event types", () => {
    const list = data();
    expect(list).toHaveLength(12);
    for (const e of list) {
      expect(e.email.endsWith(".example.com")).toBe(true);
      expect(e.phone.startsWith("07700 900")).toBe(true);
      expect(e.ref).toMatch(/^OC-3\d{3}$/);
    }
    expect(new Set(list.map((e) => e.status))).toEqual(new Set(STATUSES.map((s) => s.value)));
    for (const t of list.map((e) => e.eventType)) expect(EVENT_TYPES).toContain(t);
    expect(new Set(list.map((e) => e.eventType)).size).toBeGreaterThanOrEqual(6);
    expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
  });
  it("has a date not fixed, a missing guest number, an open enquiry past its date and two events on the same day", () => {
    const list = data();
    expect(list.some((e) => e.eventDate === null)).toBe(true);
    expect(list.some((e) => e.guests === null)).toBe(true);
    expect(list.some((e) => datePassed(e, TODAY))).toBe(true);
    expect(list.some((e) => sameDateCount(list, e) > 0)).toBe(true);
  });
  it("stores no prices, packages or staffing numbers", () => {
    const text = JSON.stringify(data()) + outsideCsv(data());
    expect(text).not.toMatch(/£|\bGBP\b|per head|\bprice\b|package|\bstaff of\b/i);
  });
});

describe("dates", () => {
  it("counts days and describes them", () => {
    expect(daysUntil("2026-12-31", TODAY)).toBe(7);
    expect(daysUntil("2026-12-20", TODAY)).toBe(-4);
    expect(dateNote({ eventDate: "2026-12-31" }, TODAY)).toBe("In 7 days");
    expect(dateNote({ eventDate: "2026-12-25" }, TODAY)).toBe("Tomorrow");
    expect(dateNote({ eventDate: TODAY }, TODAY)).toBe("Today");
    expect(dateNote({ eventDate: "2026-12-23" }, TODAY)).toBe("1 day ago");
    expect(dateNote({ eventDate: "2026-12-20" }, TODAY)).toBe("4 days ago");
    expect(dateNote({ eventDate: null }, TODAY)).toBe("Date not fixed");
  });
  it("classes a date as unfixed, past, today, soon or later", () => {
    expect(dateState({ eventDate: null }, TODAY)).toBe("unfixed");
    expect(dateState({ eventDate: "2026-12-01" }, TODAY)).toBe("past");
    expect(dateState({ eventDate: TODAY }, TODAY)).toBe("today");
    expect(dateState({ eventDate: "2027-01-23" }, TODAY)).toBe("soon");
    expect(dateState({ eventDate: "2027-01-24" }, TODAY)).toBe("later");
  });
  it("flags only open enquiries whose day has passed", () => {
    expect(datePassed({ eventDate: "2026-12-01", status: "info" }, TODAY)).toBe(true);
    expect(datePassed({ eventDate: "2026-12-01", status: "declined" }, TODAY)).toBe(false);
    expect(datePassed({ eventDate: "2026-12-01", status: "accepted" }, TODAY)).toBe(false);
    expect(datePassed({ eventDate: null, status: "new" }, TODAY)).toBe(false);
  });
  it("finds other live enquiries on the same day, ignoring declined ones", () => {
    const list = data();
    const pair = list.filter((e) => e.status === "accepted");
    expect(sameDateCount(list, pair[0])).toBe(1);
    const declined = list.find((e) => e.status === "declined");
    if (declined) expect(sameDateCount(list, declined)).toBe(0);
    const unfixed = list.find((e) => e.eventDate === null);
    if (unfixed) expect(sameDateCount(list, unfixed)).toBe(0);
  });
});

describe("filtering", () => {
  const list = data();
  it("keeps tab counts in step with the other filters", () => {
    const c = statusCounts(list, DEFAULT_FILTERS, TODAY);
    expect(c.all).toBe(12);
    expect(c.new + c.review + c.info + c.quoted + c.accepted + c.declined).toBe(12);
    const weddings = statusCounts(list, { ...DEFAULT_FILTERS, eventType: "Wedding" }, TODAY);
    expect(weddings.all).toBe(list.filter((e) => e.eventType === "Wedding").length);
  });
  it("searches event, contact, venue, town and reference", () => {
    expect(filterOutside(list, { ...DEFAULT_FILTERS, q: "elmhurst" }, TODAY)).toHaveLength(1);
    expect(filterOutside(list, { ...DEFAULT_FILTERS, q: "OC-3001" }, TODAY)).toHaveLength(1);
    expect(filterOutside(list, { ...DEFAULT_FILTERS, q: "redditch" }, TODAY)).toHaveLength(1);
    expect(filterOutside(list, { ...DEFAULT_FILTERS, q: "nothing like this" }, TODAY)).toHaveLength(0);
  });
  it("filters by event date window", () => {
    const next = filterOutside(list, { ...DEFAULT_FILTERS, when: "next30" }, TODAY);
    expect(next.length).toBeGreaterThan(0);
    for (const e of next) expect(["today", "soon"]).toContain(dateState(e, TODAY));
    expect(filterOutside(list, { ...DEFAULT_FILTERS, when: "unfixed" }, TODAY).every((e) => e.eventDate === null)).toBe(true);
    expect(filterOutside(list, { ...DEFAULT_FILTERS, when: "past" }, TODAY).every((e) => dateState(e, TODAY) === "past")).toBe(true);
    const everything = ["next30", "later", "past", "unfixed"].map((w) => filterOutside(list, { ...DEFAULT_FILTERS, when: w as never }, TODAY).length);
    expect(everything.reduce((a, b) => a + b, 0)).toBe(12);
  });
  it("filters by guest band, including enquiries that gave no number", () => {
    const total = [...GUEST_BANDS.map((b) => b.value), "unknown"].map((g) => filterOutside(list, { ...DEFAULT_FILTERS, guests: g as never }, TODAY).length);
    expect(total.reduce((a, b) => a + b, 0)).toBe(12);
    expect(filterOutside(list, { ...DEFAULT_FILTERS, guests: "xl" }, TODAY).every((e) => (e.guests ?? 0) > 150)).toBe(true);
  });
  it("sorts by event date, follow-up and guests", () => {
    const byDate = filterOutside(list, { ...DEFAULT_FILTERS, sort: "eventdate" }, TODAY);
    const upcoming = byDate.filter((e) => e.eventDate && e.eventDate >= TODAY);
    for (let i = 1; i < upcoming.length; i++) expect((upcoming[i - 1].eventDate ?? "") <= (upcoming[i].eventDate ?? "")).toBe(true);
    expect(byDate.slice(0, upcoming.length).every((e) => e.eventDate && e.eventDate >= TODAY)).toBe(true);
    expect(byDate[byDate.length - 1].eventDate).toBeNull();
    const byGuests = filterOutside(list, { ...DEFAULT_FILTERS, sort: "guests" }, TODAY);
    expect(byGuests[0].guests).toBe(Math.max(...list.map((e) => e.guests ?? 0)));
    expect(byGuests[byGuests.length - 1].guests).toBeNull();
    const byFollow = filterOutside(list, { ...DEFAULT_FILTERS, sort: "followup" }, TODAY);
    expect(byFollow.slice(-3).every((e) => !isOpen(e.status))).toBe(true);
  });
  it("pages and clamps", () => {
    expect(pageOf(list, 1).rows).toHaveLength(8);
    expect(pageOf(list, 2).rows).toHaveLength(4);
    expect(pageOf(list, 99).page).toBe(2);
  });
});

describe("KPIs", () => {
  it("add up from status, event date and follow-up", () => {
    const k = outsideKpis(data(), TODAY);
    const d = data();
    expect(k.fresh).toBe(d.filter((e) => e.status === "new").length);
    expect(k.planning).toBe(d.filter((e) => e.status === "review" || e.status === "info").length);
    expect(k.quotesOut).toBe(d.filter((e) => e.status === "quoted").length);
    expect(k.eventsSoon).toBe(d.filter((e) => e.status === "accepted" && ["today", "soon"].includes(dateState(e, TODAY))).length);
    expect(k.eventsSoon).toBeGreaterThan(0);
    expect(k.followUpsDue).toBeGreaterThan(0);
  });
});

describe("changes", () => {
  const e = data()[0];
  it("status change adds history and an unchanged status returns the same object", () => {
    const n = withStatus(e, "review", "Zade", "2026-12-24T10:00:00Z");
    expect(n.activity.at(-1)?.text).toBe("Status changed from New to Under review");
    expect(e.status).toBe("new");
    expect(withStatus(e, e.status, "Zade", "x")).toBe(e);
  });
  it("ticking and unticking a check records who and what", () => {
    const a = withCheck(e, "venue", true, "Zade", "2026-12-24T10:00:00Z");
    expect(a.checks.venue).toBe(true);
    expect(e.checks.venue).toBe(false);
    expect(checksDone(a.checks)).toBe(1);
    expect(a.activity.at(-1)).toMatchObject({ kind: "checklist", text: "Venue and access details confirmed: ticked", by: "Zade" });
    expect(withCheck(a, "venue", true, "Zade", "x")).toBe(a);
    expect(withCheck(a, "venue", false, "Zade", "2026-12-24T11:00:00Z").activity.at(-1)?.text).toBe("Venue and access details confirmed: unticked");
    expect(CHECKS).toHaveLength(5);
  });
  it("follow-up and notes add history", () => {
    const a = withFollowUp(e, "2026-12-30", "Zade", "2026-12-24T10:00:00Z");
    expect(a.followUpOn).toBe("2026-12-30");
    expect(withFollowUp(a, "2026-12-30", "Zade", "x")).toBe(a);
    expect(withFollowUp(a, null, "Zade", "2026-12-24T10:00:00Z").activity.at(-1)?.text).toBe("Follow-up cleared");
    expect(withNote(e, "Called.", "Zade", "2026-12-24T10:00:00Z").activity.at(-1)).toMatchObject({ kind: "note", text: "Called." });
  });
});

describe("text and export", () => {
  it("writes guests", () => {
    expect(guestsText({ guests: null })).toBe("Not given");
    expect(guestsText({ guests: 1 })).toBe("1 guest");
    expect(guestsText({ guests: 1200 })).toBe("1,200 guests");
  });
  it("exports a header plus one row per enquiry and defuses formulas", () => {
    const list = data();
    const csv = outsideCsv([{ ...list[0], eventName: "=HYPERLINK(\"x\")" }, ...list.slice(1)]);
    expect(csv.split("\r\n")).toHaveLength(13);
    expect(csv).toContain("\"'=HYPERLINK");
    expect(csv).toContain("\"0 of 5\"");
  });
});
