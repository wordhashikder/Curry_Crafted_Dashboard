import { describe, expect, it } from "vitest";
import {
  CHECKS,
  DEFAULT_FILTERS,
  PARTNER_TYPES,
  PROPOSAL_TYPES,
  STATUSES,
  TIMINGS,
  checksDone,
  demoPartnerships,
  filterPartnerships,
  isOpen,
  pageOf,
  partnershipKpis,
  partnershipsCsv,
  repeatCount,
  reviewState,
  statusCounts,
  websiteHref,
  websiteLabel,
  withCheck,
  withFollowUp,
  withNote,
  withStatus,
} from "./partnerships";

const TODAY = "2026-12-25";
const data = () => demoPartnerships(TODAY);
const f = (patch: Partial<typeof DEFAULT_FILTERS>) => ({ ...DEFAULT_FILTERS, ...patch });

describe("demo data", () => {
  it("has 12 fictional enquiries with unique ids and references", () => {
    const d = data();
    expect(d).toHaveLength(12);
    expect(new Set(d.map((e) => e.id)).size).toBe(12);
    expect(new Set(d.map((e) => e.ref)).size).toBe(12);
    expect(d[0]?.ref).toBe("PT-4001");
  });
  it("uses only reserved example domains and drama-range phone numbers", () => {
    for (const e of data()) {
      expect(e.email.endsWith(".example.com")).toBe(true);
      expect(e.phone.startsWith("07700 900")).toBe(true);
      if (e.website) expect(e.website.endsWith(".example.com")).toBe(true);
    }
  });
  it("only uses known types, timings and statuses", () => {
    const statuses = STATUSES.map((s) => s.value) as string[];
    for (const e of data()) {
      expect(PARTNER_TYPES).toContain(e.partnerType);
      expect(PROPOSAL_TYPES).toContain(e.proposalType);
      expect(TIMINGS).toContain(e.timing);
      expect(statuses).toContain(e.status);
      expect(e.activity[0]?.kind).toBe("received");
    }
  });
  it("covers every status and has a spread of partner types", () => {
    const d = data();
    for (const s of STATUSES) expect(d.some((e) => e.status === s.value)).toBe(true);
    expect(new Set(d.map((e) => e.partnerType)).size).toBe(PARTNER_TYPES.length);
  });
  it("includes an applicant with no reach given, no website location, and a repeat organisation", () => {
    const d = data();
    expect(d.some((e) => e.reach === null)).toBe(true);
    expect(d.some((e) => e.town === "Online only")).toBe(true);
    expect(d.filter((e) => e.organisation === "Brindle & Oak Cafés")).toHaveLength(2);
  });
  it("defines no money, terms or commitments anywhere in the data", () => {
    const text = JSON.stringify(data()).toLowerCase();
    for (const word of ["£", "commission", "revenue share", "exclusive", "discount", "fee", "contract", "per cent", "%"]) expect(text).not.toContain(word);
  });
  it("is dated relative to today", () => {
    const d = data();
    expect(d[0]?.receivedAt.slice(0, 10)).toBe("2026-12-25");
    expect(d.find((e) => e.ref === "PT-4004")?.followUpOn).toBe("2026-12-24");
  });
});

describe("repeat organisations", () => {
  it("flags both enquiries from the same organisation and nobody else", () => {
    const d = data();
    expect(d.filter((e) => repeatCount(d, e) > 0).map((e) => e.organisation)).toEqual(["Brindle & Oak Cafés", "Brindle & Oak Cafés"]);
  });
  it("ignores case and extra spaces", () => {
    const d = data();
    const a = d[1];
    if (!a) throw new Error("no data");
    const copy = { ...a, id: 999, organisation: "  brindle &  OAK cafés " };
    expect(repeatCount([...d, copy], copy)).toBe(2);
  });
});

describe("review progress", () => {
  it("counts ticked checks and classifies them", () => {
    const d = data();
    const northfield = d.find((e) => e.organisation === "Northfield Cricket Club");
    if (!northfield) throw new Error("no data");
    expect(checksDone(northfield.checks)).toBe(CHECKS.length);
    expect(reviewState(northfield.checks)).toBe("complete");
    expect(reviewState(d[0]?.checks ?? northfield.checks)).toBe("none");
    expect(d.filter((e) => reviewState(e.checks) === "partial")).toHaveLength(8);
  });
});

describe("filters", () => {
  it("returns everything by default, newest first", () => {
    const rows = filterPartnerships(data(), DEFAULT_FILTERS);
    expect(rows).toHaveLength(12);
    expect(rows[0]?.ref).toBe("PT-4001");
    expect(rows.at(-1)?.ref).toBe("PT-4012");
  });
  it("filters by status", () => {
    expect(filterPartnerships(data(), f({ status: "new" }))).toHaveLength(3);
    expect(filterPartnerships(data(), f({ status: "talks" }))).toHaveLength(2);
    expect(filterPartnerships(data(), f({ status: "declined" }))).toHaveLength(2);
  });
  it("filters by partner type and proposal type", () => {
    expect(filterPartnerships(data(), f({ partnerType: "Food business or restaurant" }))).toHaveLength(3);
    expect(filterPartnerships(data(), f({ partnerType: "Employer or workplace" }))).toHaveLength(2);
    expect(filterPartnerships(data(), f({ proposal: "Referral or promotion" }))).toHaveLength(5);
    expect(filterPartnerships(data(), f({ proposal: "Joint event or tasting" }))).toHaveLength(2);
  });
  it("filters by review progress", () => {
    expect(filterPartnerships(data(), f({ review: "none" }))).toHaveLength(3);
    expect(filterPartnerships(data(), f({ review: "complete" }))).toHaveLength(1);
    expect(filterPartnerships(data(), f({ review: "partial" }))).toHaveLength(8);
  });
  it("searches organisation, contact, town, summary and reference", () => {
    expect(filterPartnerships(data(), f({ q: "brindle" }))).toHaveLength(2);
    expect(filterPartnerships(data(), f({ q: "okoro" }))).toHaveLength(1);
    expect(filterPartnerships(data(), f({ q: "evesham" }))).toHaveLength(1);
    expect(filterPartnerships(data(), f({ q: "loyalty card" }))).toHaveLength(1);
    expect(filterPartnerships(data(), f({ q: "pt-4005" }))).toHaveLength(1);
    expect(filterPartnerships(data(), f({ q: "zzzz" }))).toHaveLength(0);
  });
  it("combines filters", () => {
    expect(filterPartnerships(data(), f({ partnerType: "Food business or restaurant", status: "declined" }))).toHaveLength(1);
  });
  it("status tab counts respect the other filters but not the tab", () => {
    const c = statusCounts(data(), f({ partnerType: "Food business or restaurant", status: "new" }));
    expect(c.all).toBe(3);
    expect(c.new).toBe(1);
    expect(c.review).toBe(1);
    expect(c.declined).toBe(1);
  });
  it("sorts by follow-up with finished enquiries last", () => {
    const rows = filterPartnerships(data(), f({ sort: "followup" }));
    expect(rows[0]?.ref).toBe("PT-4004");
    const lastOpen = rows.map((e) => isOpen(e.status)).lastIndexOf(true);
    expect(rows.slice(lastOpen + 1).every((e) => !isOpen(e.status))).toBe(true);
  });
  it("sorts by name and by review progress", () => {
    expect(filterPartnerships(data(), f({ sort: "name" }))[0]?.organisation).toBe("Brindle & Oak Cafés");
    expect(filterPartnerships(data(), f({ sort: "review" }))[0]?.organisation).toBe("Northfield Cricket Club");
  });
  it("pages results", () => {
    const rows = filterPartnerships(data(), DEFAULT_FILTERS);
    expect(pageOf(rows, 1).rows).toHaveLength(8);
    expect(pageOf(rows, 2).rows).toHaveLength(4);
    expect(pageOf(rows, 9).page).toBe(2);
    expect(pageOf([], 1).pages).toBe(1);
  });
});

describe("KPIs", () => {
  it("counts what each card says", () => {
    expect(partnershipKpis(data(), TODAY)).toEqual({ fresh: 3, reviewing: 3, talks: 2, forward: 1, followUpsDue: 3 });
  });
  it("ignores follow-ups on finished enquiries", () => {
    const d = data().map((e) => (e.status === "declined" ? { ...e, followUpOn: "2026-12-01" } : e));
    expect(partnershipKpis(d, TODAY).followUpsDue).toBe(3);
  });
});

describe("changes", () => {
  const first = () => data()[0]!;
  it("records a status change in the history, and does nothing when unchanged", () => {
    const e = first();
    expect(withStatus(e, "new", "Staff", "2026-12-25T10:00:00Z")).toBe(e);
    const n = withStatus(e, "talks", "Staff", "2026-12-25T10:00:00Z");
    expect(n.status).toBe("talks");
    expect(n.activity.at(-1)?.text).toBe("Status changed from New to In discussion");
    expect(e.status).toBe("new");
  });
  it("sets and clears a follow-up", () => {
    const set = withFollowUp(first(), "2026-12-30", "Staff", "2026-12-25T10:00:00Z");
    expect(set.followUpOn).toBe("2026-12-30");
    expect(set.activity.at(-1)?.kind).toBe("followup");
    expect(withFollowUp(set, null, "Staff", "2026-12-25T10:01:00Z").followUpOn).toBeNull();
  });
  it("ticks and unticks a review check with a history entry", () => {
    const t = withCheck(first(), "fit", true, "Staff", "2026-12-25T10:00:00Z");
    expect(t.checks.fit).toBe(true);
    expect(t.activity.at(-1)).toMatchObject({ kind: "checklist", text: "Fit with Curry Crafted considered: ticked" });
    expect(withCheck(t, "fit", false, "Staff", "2026-12-25T10:01:00Z").activity.at(-1)?.text).toBe("Fit with Curry Crafted considered: unticked");
    expect(withCheck(t, "fit", true, "Staff", "x")).toBe(t);
  });
  it("adds a note", () => {
    expect(withNote(first(), "Called them", "Staff", "2026-12-25T10:00:00Z").activity.at(-1)).toMatchObject({ kind: "note", text: "Called them" });
  });
});

describe("web addresses", () => {
  it("links only safe http(s) addresses", () => {
    expect(websiteHref("brindleandoak.example.com")).toBe("https://brindleandoak.example.com/");
    expect(websiteHref("http://shop.example.com/menu")).toBe("http://shop.example.com/menu");
    expect(websiteHref("javascript:alert(1)")).toBeNull();
    expect(websiteHref("https://user:pass@example.com")).toBeNull();
    expect(websiteHref("not a website")).toBeNull();
    expect(websiteHref("localhost")).toBeNull();
    expect(websiteHref("")).toBeNull();
    expect(websiteHref(null)).toBeNull();
  });
  it("shows the address without the protocol", () => {
    expect(websiteLabel("https://example.com/")).toBe("example.com");
    expect(websiteLabel(null)).toBe("");
  });
});

describe("CSV export", () => {
  it("has a header and one line per row, and defuses spreadsheet formulas", () => {
    const d = data();
    const first = d[0];
    if (!first) throw new Error("no data");
    expect(partnershipsCsv(d).split("\r\n")).toHaveLength(13);
    const risky = partnershipsCsv([{ ...first, organisation: "=SUM(A1)" }]);
    expect(risky).toContain(`"'=SUM(A1)"`);
    expect(partnershipsCsv(d).split("\r\n")[0]).toContain("Reach (as they describe it)");
  });
});
