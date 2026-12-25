import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import {
  DEFAULT_FILTERS,
  FREQUENCIES,
  STATUSES,
  corporateCsv,
  corporateKpis,
  demoCorporate,
  filterCorporate,
  headcountText,
  isOpen,
  nextSteps,
  pageOf,
  quoteLate,
  quoteNote,
  quoteStage,
  statusCounts,
  withFollowUp,
  withNote,
  withStatus,
} from "./corporate";

const TODAY = "2026-12-24";
const data = () => demoCorporate(TODAY);

describe("corporate demo data", () => {
  it("is clearly fictional and covers every status and frequency", () => {
    const list = data();
    expect(list).toHaveLength(12);
    for (const e of list) {
      expect(e.email.endsWith(".example.com")).toBe(true);
      expect(e.phone.startsWith("07700 900")).toBe(true);
      expect(e.ref).toMatch(/^CC-2\d{3}$/);
    }
    expect(new Set(list.map((e) => e.status))).toEqual(new Set(STATUSES.map((s) => s.value)));
    expect(new Set(list.map((e) => e.frequency))).toEqual(new Set(FREQUENCIES.map((f) => f.value)));
    expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
  });

  it("stores no prices anywhere", () => {
    const text = JSON.stringify(data()) + corporateCsv(data());
    expect(text).not.toMatch(/£|\bGBP\b|per head|\bprice\b/i);
  });
});

describe("quotation stage", () => {
  const base = { quoteSentOn: null, quoteNeededBy: null };
  it("is worked out from the status", () => {
    expect(quoteStage({ ...base, status: "new" })).toBe("notstarted");
    expect(quoteStage({ ...base, status: "review" })).toBe("notstarted");
    expect(quoteStage({ ...base, status: "prepared" })).toBe("prepared");
    expect(quoteStage({ ...base, status: "quoted" })).toBe("sent");
    expect(quoteStage({ ...base, status: "accepted" })).toBe("accepted");
    expect(quoteStage({ ...base, status: "declined" })).toBe("none");
    expect(quoteStage({ quoteSentOn: "2026-12-10", status: "declined" })).toBe("sent");
  });
  it("describes when it is needed or was sent", () => {
    expect(quoteNote({ status: "new", quoteSentOn: null, quoteNeededBy: "2026-12-31" })).toBe("Needed by Thu 31 Dec");
    expect(quoteNote({ status: "quoted", quoteSentOn: "2026-12-18", quoteNeededBy: "2026-12-31" })).toBe("Sent Fri 18 Dec");
    expect(quoteNote({ status: "new", quoteSentOn: null, quoteNeededBy: null })).toBe("");
  });
  it("flags a quotation that is late, only while none is out", () => {
    expect(quoteLate({ status: "review", quoteNeededBy: "2026-12-20" }, TODAY)).toBe(true);
    expect(quoteLate({ status: "review", quoteNeededBy: TODAY }, TODAY)).toBe(false);
    expect(quoteLate({ status: "quoted", quoteNeededBy: "2026-12-20" }, TODAY)).toBe(false);
    expect(quoteLate({ status: "review", quoteNeededBy: null }, TODAY)).toBe(false);
  });
  it("offers the next step for each stage", () => {
    expect(nextSteps("new").map((s) => s.to)).toEqual(["prepared"]);
    expect(nextSteps("prepared").map((s) => s.to)).toEqual(["quoted"]);
    expect(nextSteps("quoted").map((s) => s.to)).toEqual(["accepted", "declined"]);
    expect(nextSteps("accepted")).toEqual([]);
    expect(nextSteps("declined")).toEqual([]);
  });
});

describe("filtering", () => {
  const list = data();
  it("counts every status and keeps the tab counts in step with the other filters", () => {
    const counts = statusCounts(list, DEFAULT_FILTERS, TODAY);
    expect(counts.all).toBe(12);
    expect(Object.values({ ...counts, all: 0 }).reduce((a, b) => a + b, 0)).toBe(12);
    const weekly = statusCounts(list, { ...DEFAULT_FILTERS, frequency: "weekly" }, TODAY);
    expect(weekly.all).toBe(list.filter((e) => e.frequency === "weekly").length);
  });
  it("searches company, contact, email, town and reference", () => {
    expect(filterCorporate(list, { ...DEFAULT_FILTERS, q: "kestrel" }, TODAY)).toHaveLength(1);
    expect(filterCorporate(list, { ...DEFAULT_FILTERS, q: "CC-2003" }, TODAY)).toHaveLength(1);
    expect(filterCorporate(list, { ...DEFAULT_FILTERS, q: "dudley" }, TODAY)).toHaveLength(1);
    expect(filterCorporate(list, { ...DEFAULT_FILTERS, q: "nothing like this" }, TODAY)).toHaveLength(0);
  });
  it("filters by group size band, including enquiries that gave no number", () => {
    const small = filterCorporate(list, { ...DEFAULT_FILTERS, size: "s" }, TODAY);
    expect(small.every((e) => e.headcount !== null && e.headcount <= 20)).toBe(true);
    const unknown = filterCorporate(list, { ...DEFAULT_FILTERS, size: "unknown" }, TODAY);
    expect(unknown.every((e) => e.headcount === null)).toBe(true);
    expect(unknown.length).toBeGreaterThan(0);
    const xl = filterCorporate(list, { ...DEFAULT_FILTERS, size: "xl" }, TODAY);
    expect(xl.every((e) => (e.headcount ?? 0) > 100)).toBe(true);
  });
  it("sorts by newest, follow-up and largest group", () => {
    const newest = filterCorporate(list, DEFAULT_FILTERS, TODAY);
    for (let i = 1; i < newest.length; i++) expect(newest[i - 1].receivedAt >= newest[i].receivedAt).toBe(true);
    const largest = filterCorporate(list, { ...DEFAULT_FILTERS, sort: "largest" }, TODAY);
    expect(largest[0].headcount).toBe(Math.max(...list.map((e) => e.headcount ?? 0)));
    expect(largest[largest.length - 1].headcount).toBeNull();
    const follow = filterCorporate(list, { ...DEFAULT_FILTERS, sort: "followup" }, TODAY);
    expect(follow.slice(-2).every((e) => !isOpen(e.status))).toBe(true);
  });
  it("follow-up filter only counts open enquiries", () => {
    const due = filterCorporate(list, { ...DEFAULT_FILTERS, followUp: "due" }, TODAY);
    expect(due.length).toBeGreaterThan(0);
    for (const e of due) {
      expect(isOpen(e.status)).toBe(true);
      expect((e.followUpOn ?? "9") <= TODAY).toBe(true);
    }
  });
  it("pages and clamps", () => {
    expect(pageOf(list, 1).rows).toHaveLength(8);
    expect(pageOf(list, 2).rows).toHaveLength(4);
    expect(pageOf(list, 99).page).toBe(2);
    expect(pageOf(list, -3).page).toBe(1);
  });
});

describe("KPIs", () => {
  it("add up from the status and follow-up dates", () => {
    const k = corporateKpis(data(), TODAY);
    expect(k.fresh).toBe(data().filter((e) => e.status === "new").length);
    expect(k.toPrepare).toBe(data().filter((e) => e.status === "review" || e.status === "info").length);
    expect(k.readyToSend).toBe(data().filter((e) => e.status === "prepared").length);
    expect(k.awaitingReply).toBe(data().filter((e) => e.status === "quoted").length);
    expect(k.followUpsDue).toBeGreaterThan(0);
  });
});

describe("changes", () => {
  const e = data()[0];
  it("moving to Quotation sent records the day and two history entries", () => {
    const next = withStatus(withStatus(e, "prepared", "Zade", "2026-12-24T10:00:00Z"), "quoted", "Zade", "2026-12-24T11:00:00Z");
    expect(next.status).toBe("quoted");
    expect(next.quoteSentOn).toBe("2026-12-24");
    expect(next.activity.filter((a) => a.kind === "quotation")).toHaveLength(2);
    expect(next.activity.at(-2)?.text).toBe("Status changed from Quotation prepared to Quotation sent");
    expect(e.status).toBe("new");
    expect(e.activity).not.toBe(next.activity);
  });
  it("a plain status change adds one entry and an unchanged one returns the same object", () => {
    const next = withStatus(e, "review", "Zade", "2026-12-24T10:00:00Z");
    expect(next.activity).toHaveLength(e.activity.length + 1);
    expect(withStatus(e, e.status, "Zade", "x")).toBe(e);
  });
  it("keeps the sent day when an enquiry is accepted or declined later", () => {
    const sent = withStatus(e, "quoted", "Zade", "2026-12-20T09:00:00Z");
    expect(withStatus(sent, "accepted", "Zade", "2026-12-24T09:00:00Z").quoteSentOn).toBe("2026-12-20");
    expect(withStatus(sent, "declined", "Zade", "2026-12-24T09:00:00Z").quoteSentOn).toBe("2026-12-20");
  });
  it("follow-up and notes add history", () => {
    const a = withFollowUp(e, addDays(TODAY, 3), "Zade", "2026-12-24T10:00:00Z");
    expect(a.followUpOn).toBe("2026-12-27");
    expect(withFollowUp(a, "2026-12-27", "Zade", "x")).toBe(a);
    expect(withFollowUp(a, null, "Zade", "2026-12-24T10:00:00Z").activity.at(-1)?.text).toBe("Follow-up cleared");
    expect(withNote(e, "Called them.", "Zade", "2026-12-24T10:00:00Z").activity.at(-1)).toMatchObject({ kind: "note", text: "Called them.", by: "Zade" });
  });
});

describe("text and export", () => {
  it("writes the headcount", () => {
    expect(headcountText({ headcount: null })).toBe("Not given");
    expect(headcountText({ headcount: 1 })).toBe("1 person");
    expect(headcountText({ headcount: 1200 })).toBe("1,200 people");
  });
  it("exports a header plus one row per enquiry and defuses formulas", () => {
    const list = data();
    const tricky = { ...list[0], company: "=HYPERLINK(\"x\")" };
    const csv = corporateCsv([tricky, ...list.slice(1)]);
    expect(csv.split("\r\n")).toHaveLength(list.length + 1);
    expect(csv).toContain("\"'=HYPERLINK");
  });
});
