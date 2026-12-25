import { describe, expect, it } from "vitest";
import {
  BUSINESS_TYPES,
  CHECKS,
  DEFAULT_FILTERS,
  FREQUENCIES,
  PACKAGING_NEEDS,
  PRODUCT_ROUTES,
  QUANTITY_BANDS,
  START_TIMES,
  STATUSES,
  checksDone,
  demoWhiteLabel,
  filterWhiteLabel,
  isOpen,
  missingDetails,
  pageOf,
  quantityText,
  statusCounts,
  whiteLabelCsv,
  whiteLabelKpis,
  withCheck,
  withFollowUp,
  withNote,
  withStatus,
} from "./whitelabel";

const TODAY = "2026-12-25";
const data = () => demoWhiteLabel(TODAY);
const f = (patch: Partial<typeof DEFAULT_FILTERS>) => ({ ...DEFAULT_FILTERS, ...patch });

describe("demo data", () => {
  it("has 12 fictional enquiries with unique ids and references", () => {
    const d = data();
    expect(d).toHaveLength(12);
    expect(new Set(d.map((e) => e.id)).size).toBe(12);
    expect(new Set(d.map((e) => e.ref)).size).toBe(12);
    expect(d[0]?.ref).toBe("WL-5001");
  });
  it("uses only reserved example domains and drama-range phone numbers", () => {
    for (const e of data()) {
      expect(e.email.endsWith(".example.com")).toBe(true);
      expect(e.phone.startsWith("07700 900")).toBe(true);
      if (e.website) expect(e.website.endsWith(".example.com")).toBe(true);
    }
  });
  it("only uses known options", () => {
    const statuses = STATUSES.map((s) => s.value) as string[];
    for (const e of data()) {
      expect(BUSINESS_TYPES).toContain(e.businessType);
      expect(PACKAGING_NEEDS).toContain(e.packaging);
      expect(PRODUCT_ROUTES).toContain(e.productRoute);
      expect(FREQUENCIES).toContain(e.frequency);
      expect(START_TIMES).toContain(e.start);
      expect(statuses).toContain(e.status);
      expect(e.activity[0]?.kind).toBe("received");
    }
  });
  it("covers every status, business type, packaging choice and frequency", () => {
    const d = data();
    for (const s of STATUSES) expect(d.some((e) => e.status === s.value)).toBe(true);
    for (const t of BUSINESS_TYPES) expect(d.some((e) => e.businessType === t)).toBe(true);
    for (const p of PACKAGING_NEEDS) expect(d.some((e) => e.packaging === p)).toBe(true);
    for (const q of FREQUENCIES) expect(d.some((e) => e.frequency === q)).toBe(true);
  });
  it("includes an enquiry with no quantity and one with no products", () => {
    const d = data();
    expect(d.some((e) => e.quantity === null)).toBe(true);
    expect(d.some((e) => e.products.length === 0)).toBe(true);
  });
  it("defines no prices, minimums, capabilities, contracts or commitments anywhere in the data", () => {
    const text = JSON.stringify(data()).toLowerCase();
    for (const word of ["£", "price", "pricing", "moq", "minimum", "per unit", "discount", "contract", "exclusive", "guarantee", "we can supply", "capacity", "%"]) expect(text).not.toContain(word);
  });
  it("is dated relative to today", () => {
    const d = data();
    expect(d[0]?.receivedAt.slice(0, 10)).toBe("2026-12-25");
    expect(d.find((e) => e.ref === "WL-5004")?.followUpOn).toBe("2026-12-24");
  });
});

describe("missing details", () => {
  it("lists what an enquiry still lacks while it is being gathered", () => {
    const d = data();
    expect(missingDetails(d[1]!)).toEqual(["Quantity", "Supply frequency"]);
    expect(missingDetails(d[2]!)).toEqual(["Packaging", "Products"]);
    expect(missingDetails(d[0]!)).toEqual([]);
  });
  it("treats 'packaging advice needed' as an answer", () => {
    const e = data().find((x) => x.packaging === "Packaging advice needed")!;
    expect(missingDetails(e)).toEqual([]);
  });
  it("stops flagging once a quotation is out or the enquiry is closed", () => {
    const base = { ...data()[1]! };
    for (const status of ["quoted", "forward", "declined"] as const) expect(missingDetails({ ...base, status })).toEqual([]);
    expect(missingDetails({ ...base, status: "talks" })).toHaveLength(2);
  });
});

describe("review progress", () => {
  it("counts ticked checks", () => {
    const d = data();
    const done = d.find((e) => e.business === "Lakeview Fitness Clubs")!;
    expect(checksDone(done.checks)).toBe(CHECKS.length);
    expect(checksDone(d[0]!.checks)).toBe(0);
  });
});

describe("filters", () => {
  it("returns everything by default, newest first", () => {
    const rows = filterWhiteLabel(data(), DEFAULT_FILTERS);
    expect(rows).toHaveLength(12);
    expect(rows[0]?.ref).toBe("WL-5001");
    expect(rows.at(-1)?.ref).toBe("WL-5011");
  });
  it("filters by status", () => {
    expect(filterWhiteLabel(data(), f({ status: "new" }))).toHaveLength(3);
    expect(filterWhiteLabel(data(), f({ status: "review" }))).toHaveLength(3);
    expect(filterWhiteLabel(data(), f({ status: "talks" }))).toHaveLength(2);
    expect(filterWhiteLabel(data(), f({ status: "quoted" }))).toHaveLength(1);
  });
  it("filters by business type, packaging and frequency", () => {
    expect(filterWhiteLabel(data(), f({ businessType: "Retailer or shop" }))).toHaveLength(3);
    expect(filterWhiteLabel(data(), f({ businessType: "Online food seller" }))).toHaveLength(3);
    expect(filterWhiteLabel(data(), f({ packaging: "Their own packaging design" }))).toHaveLength(3);
    expect(filterWhiteLabel(data(), f({ packaging: "Not decided yet" }))).toHaveLength(2);
    expect(filterWhiteLabel(data(), f({ frequency: "Weekly" }))).toHaveLength(6);
    expect(filterWhiteLabel(data(), f({ frequency: "Not sure yet" }))).toHaveLength(1);
  });
  it("filters by quantity band, including 'not given'", () => {
    expect(filterWhiteLabel(data(), f({ quantity: "s" }))).toHaveLength(2);
    expect(filterWhiteLabel(data(), f({ quantity: "m" }))).toHaveLength(5);
    expect(filterWhiteLabel(data(), f({ quantity: "l" }))).toHaveLength(2);
    expect(filterWhiteLabel(data(), f({ quantity: "xl" }))).toHaveLength(2);
    expect(filterWhiteLabel(data(), f({ quantity: "unknown" }))).toHaveLength(1);
  });
  it("quantity bands cover every whole number once", () => {
    for (const n of [0, 1, 100, 101, 500, 501, 2000, 2001, 99999]) expect(QUANTITY_BANDS.filter((b) => b.test(n))).toHaveLength(n === 0 ? 1 : 1);
  });
  it("searches business, contact, town, reference and product names", () => {
    expect(filterWhiteLabel(data(), f({ q: "saffron" }))).toHaveLength(1);
    expect(filterWhiteLabel(data(), f({ q: "mistry" }))).toHaveLength(1);
    expect(filterWhiteLabel(data(), f({ q: "harrogate" }))).toHaveLength(1);
    expect(filterWhiteLabel(data(), f({ q: "wl-5005" }))).toHaveLength(1);
    expect(filterWhiteLabel(data(), f({ q: "korma" }))).toHaveLength(1);
    expect(filterWhiteLabel(data(), f({ q: "zzzz" }))).toHaveLength(0);
  });
  it("combines filters", () => {
    expect(filterWhiteLabel(data(), f({ businessType: "Retailer or shop", frequency: "Weekly" }))).toHaveLength(2);
  });
  it("status tab counts respect the other filters but not the tab", () => {
    const c = statusCounts(data(), f({ businessType: "Retailer or shop", status: "new" }));
    expect(c.all).toBe(3);
    expect(c.new).toBe(1);
    expect(c.talks).toBe(1);
    expect(c.quoted).toBe(1);
  });
  it("sorts by follow-up, quantity and name", () => {
    expect(filterWhiteLabel(data(), f({ sort: "followup" }))[0]?.business).toBe("Greenfield Co-op");
    const q = filterWhiteLabel(data(), f({ sort: "quantity" }));
    expect(q[0]?.business).toBe("Cobalt Grocery Delivery");
    expect(q.at(-1)?.quantity).toBeNull();
    expect(filterWhiteLabel(data(), f({ sort: "name" }))[0]?.business).toBe("Birchwood Delicatessen");
  });
  it("puts finished enquiries last when sorting by follow-up", () => {
    const rows = filterWhiteLabel(data(), f({ sort: "followup" }));
    const lastOpen = rows.map((e) => isOpen(e.status)).lastIndexOf(true);
    expect(rows.slice(lastOpen + 1).every((e) => !isOpen(e.status))).toBe(true);
  });
  it("pages results", () => {
    const rows = filterWhiteLabel(data(), DEFAULT_FILTERS);
    expect(pageOf(rows, 1).rows).toHaveLength(8);
    expect(pageOf(rows, 2).rows).toHaveLength(4);
    expect(pageOf(rows, 9).page).toBe(2);
    expect(pageOf([], 1).pages).toBe(1);
  });
});

describe("KPIs", () => {
  it("counts what each card says", () => {
    expect(whiteLabelKpis(data(), TODAY)).toEqual({ fresh: 3, reviewing: 4, missing: 2, quotesOut: 1, followUpsDue: 4 });
  });
  it("ignores follow-ups on finished enquiries", () => {
    const d = data().map((e) => (e.status === "declined" || e.status === "forward" ? { ...e, followUpOn: "2026-12-01" } : e));
    expect(whiteLabelKpis(d, TODAY).followUpsDue).toBe(4);
  });
});

describe("text", () => {
  it("describes quantities without implying a price or minimum", () => {
    expect(quantityText({ quantity: null })).toBe("Not given");
    expect(quantityText({ quantity: 1 })).toBe("1 portion");
    expect(quantityText({ quantity: 1200 })).toBe("1,200 portions");
  });
});

describe("changes", () => {
  const first = () => data()[0]!;
  it("records a status change and does nothing when unchanged", () => {
    const e = first();
    expect(withStatus(e, "new", "Staff", "2026-12-25T10:00:00Z")).toBe(e);
    const n = withStatus(e, "quoted", "Staff", "2026-12-25T10:00:00Z");
    expect(n.activity.at(-1)?.text).toBe("Status changed from New to Quotation sent");
    expect(e.status).toBe("new");
  });
  it("sets and clears a follow-up", () => {
    const set = withFollowUp(first(), "2026-12-30", "Staff", "2026-12-25T10:00:00Z");
    expect(set.followUpOn).toBe("2026-12-30");
    expect(withFollowUp(set, null, "Staff", "2026-12-25T10:01:00Z").followUpOn).toBeNull();
  });
  it("ticks and unticks a review check with a history entry", () => {
    const t = withCheck(first(), "packaging", true, "Staff", "2026-12-25T10:00:00Z");
    expect(t.checks.packaging).toBe(true);
    expect(t.activity.at(-1)).toMatchObject({ kind: "checklist", text: "Packaging requirements reviewed: ticked" });
    expect(withCheck(t, "packaging", false, "Staff", "x").activity.at(-1)?.text).toBe("Packaging requirements reviewed: unticked");
    expect(withCheck(t, "packaging", true, "Staff", "x")).toBe(t);
  });
  it("adds a note", () => {
    expect(withNote(first(), "Called them", "Staff", "2026-12-25T10:00:00Z").activity.at(-1)).toMatchObject({ kind: "note", text: "Called them" });
  });
});

describe("CSV export", () => {
  it("has a header and one line per row, and defuses spreadsheet formulas", () => {
    const d = data();
    expect(whiteLabelCsv(d).split("\r\n")).toHaveLength(13);
    expect(whiteLabelCsv(d).split("\r\n")[0]).toContain("Estimated quantity (portions)");
    expect(whiteLabelCsv([{ ...d[0]!, business: "=SUM(A1)" }])).toContain(`"'=SUM(A1)"`);
  });
});
