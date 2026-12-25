import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { csvCell, followUpState, followUpText, mailtoHref, telHref } from "./enquiries";
import { DEFAULT_FILTERS, type Filters, demoWholesale, filterWholesale, isOpen, pageOf, statusCounts, withFollowUp, withNote, withSample, withStatus, wholesaleCsv, wholesaleKpis } from "./wholesale";

const TODAY = "2026-12-24";
const data = () => demoWholesale(TODAY);
const f = (patch: Partial<Filters>): Filters => ({ ...DEFAULT_FILTERS, ...patch });

describe("follow-up helpers", () => {
  it("classifies a date against today", () => {
    expect(followUpState(null, TODAY)).toBe("none");
    expect(followUpState("2026-12-23", TODAY)).toBe("overdue");
    expect(followUpState(TODAY, TODAY)).toBe("today");
    expect(followUpState("2026-12-25", TODAY)).toBe("upcoming");
  });
  it("words them", () => {
    expect(followUpText(null, TODAY)).toBe("—");
    expect(followUpText(TODAY, TODAY)).toBe("Today");
    expect(followUpText("2026-12-21", TODAY)).toMatch(/^Overdue · /);
  });
});

describe("demo data", () => {
  it("is relative to today, fully labelled as fictional, and covers every status and sample state", () => {
    const list = data();
    expect(list.length).toBeGreaterThanOrEqual(10);
    expect(new Set(list.map((e) => e.status)).size).toBe(6);
    expect(new Set(list.map((e) => e.sample)).size).toBe(4);
    expect(list.every((e) => e.email.endsWith(".example.com") && e.phone.startsWith("07700 900"))).toBe(true);
    expect(list.every((e) => e.receivedAt.slice(0, 10) <= TODAY)).toBe(true);
    expect(list.some((e) => e.followUpOn === addDays(TODAY, -1))).toBe(true);
    expect(new Set(list.map((e) => e.ref)).size).toBe(list.length);
  });
});

describe("filtering and counts", () => {
  it("filters by status, type, sample state and follow-up", () => {
    const list = data();
    expect(filterWholesale(list, f({ status: "new" }), TODAY).every((e) => e.status === "new")).toBe(true);
    expect(filterWholesale(list, f({ type: "Farm shop" }), TODAY).every((e) => e.type === "Farm shop")).toBe(true);
    expect(filterWholesale(list, f({ sample: "requested" }), TODAY).every((e) => e.sample === "requested")).toBe(true);
    const due = filterWholesale(list, f({ followUp: "due" }), TODAY);
    expect(due.length).toBeGreaterThan(0);
    expect(due.every((e) => isOpen(e.status) && e.followUpOn !== null && e.followUpOn <= TODAY)).toBe(true);
    expect(filterWholesale(list, f({ followUp: "none" }), TODAY).every((e) => isOpen(e.status) && e.followUpOn === null)).toBe(true);
  });
  it("searches business, contact, email, town and reference without caring about case", () => {
    const list = data();
    expect(filterWholesale(list, f({ q: "HOLLYBUSH" }), TODAY).map((e) => e.business)).toEqual(["Hollybush Farm Shop"]);
    expect(filterWholesale(list, f({ q: "wh-1003" }), TODAY)).toHaveLength(1);
    expect(filterWholesale(list, f({ q: "no such business" }), TODAY)).toHaveLength(0);
  });
  it("counts each status tab under the other filters, and the tabs add up", () => {
    const list = data();
    const all = statusCounts(list, DEFAULT_FILTERS, TODAY);
    expect(all.all).toBe(list.length);
    expect(all.new + all.review + all.info + all.quoted + all.accepted + all.declined).toBe(all.all);
    const farm = statusCounts(list, f({ type: "Farm shop" }), TODAY);
    expect(farm.all).toBe(filterWholesale(list, f({ type: "Farm shop" }), TODAY).length);
  });
  it("sorts newest first, or open enquiries by soonest follow-up with closed ones last", () => {
    const list = data();
    const newest = filterWholesale(list, DEFAULT_FILTERS, TODAY).map((e) => e.receivedAt);
    expect([...newest].sort().reverse()).toEqual(newest);
    const byFollow = filterWholesale(list, f({ sort: "followup" }), TODAY);
    const lastOpen = byFollow.map((e) => isOpen(e.status)).lastIndexOf(true);
    expect(byFollow.slice(lastOpen + 1).every((e) => !isOpen(e.status))).toBe(true);
    const dated = byFollow.filter((e) => isOpen(e.status) && e.followUpOn).map((e) => e.followUpOn as string);
    expect([...dated].sort()).toEqual(dated);
  });
  it("pages and clamps the page number", () => {
    const rows = data();
    const p = pageOf(rows, 99, 5);
    expect(p.page).toBe(p.pages);
    expect(p.rows.length).toBeGreaterThan(0);
    expect(pageOf([], 3).pages).toBe(1);
  });
});

describe("kpis", () => {
  it("count only what needs attention", () => {
    const list = data();
    const k = wholesaleKpis(list, TODAY);
    expect(k.fresh).toBe(list.filter((e) => e.status === "new").length);
    expect(k.accepted).toBe(list.filter((e) => e.status === "accepted").length);
    expect(k.samplesToSend).toBe(list.filter((e) => isOpen(e.status) && e.sample === "requested").length);
    expect(k.followUpsDue).toBe(filterWholesale(list, f({ followUp: "due" }), TODAY).length);
  });
});

describe("changes", () => {
  const e = data()[0];
  it("record who changed what, and do nothing when nothing changed", () => {
    expect(withStatus(e, e.status, "A", "t")).toBe(e);
    const s = withStatus(e, "review", "Sam", "2026-12-24T10:00:00Z");
    expect(s.status).toBe("review");
    expect(s.activity.at(-1)).toMatchObject({ kind: "status", by: "Sam", text: "Status changed from New to Under review" });
    expect(withSample(e, e.sample, "A", "t")).toBe(e);
    expect(withSample(e, "sent", "Sam", "t").activity.at(-1)?.text).toBe("Samples: Requested → Sent");
    expect(withFollowUp(e, null, "Sam", "t").followUpOn).toBeNull();
    expect(withFollowUp(e, "2026-12-30", "Sam", "t").activity.at(-1)?.text).toMatch(/^Follow-up set for /);
    expect(withNote(e, "Called them", "Sam", "t").activity.at(-1)).toMatchObject({ kind: "note", text: "Called them" });
  });
  it("never change the original", () => {
    const before = e.activity.length;
    withNote(e, "x", "Sam", "t");
    expect(e.activity).toHaveLength(before);
  });
});

describe("links and export", () => {
  it("builds safe mail and phone links", () => {
    expect(mailtoHref("a@b.com", "Hi there & you")).toBe("mailto:a@b.com?subject=Hi%20there%20%26%20you");
    expect(telHref("07700 900-141 (x)")).toBe("tel:07700900141");
  });
  it("quotes CSV cells and defuses spreadsheet formulas", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("+44 1")).toBe("\"'+44 1\"");
    expect(csvCell(null)).toBe('""');
  });
  it("exports a header and one row per enquiry", () => {
    const rows = data();
    const lines = wholesaleCsv(rows).split("\r\n");
    expect(lines).toHaveLength(rows.length + 1);
    expect(lines[0]).toContain('"Reference"');
  });
});
