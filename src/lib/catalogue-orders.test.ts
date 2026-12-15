import { describe, expect, it } from "vitest";
import { type BundleForm, blankBundle, bundleErrors, dishesFor, stepSummary, toBundleForm, toBundlePayload } from "./bundle-form";
import { type Bundle, categoryErrors, firstError, NO_SUB_FILTERS, subscriptionQuery } from "./catalogue";
import { dayLabel, penceToInput, poundsToPence, query, stamp } from "./download";
import { esc, NO_ORDER_FILTERS, orderQuery, todayIso } from "./orders";

describe("download helpers", () => {
  it("builds a query string and leaves out defaults", () => {
    expect(query({ q: "", status: "all", page: 1 })).toBe("");
    expect(query({ q: "a b", status: "active", page: 3 })).toBe("?q=a+b&status=active&page=3");
    expect(query({ date: undefined })).toBe("");
  });

  it("turns pounds into pence strictly", () => {
    expect(poundsToPence("12.50")).toBe(1250);
    expect(poundsToPence("£1,299.9")).toBe(129990);
    expect(poundsToPence("0")).toBe(0);
    expect(poundsToPence("-1")).toBeNull();
    expect(poundsToPence("1.999")).toBeNull();
    expect(poundsToPence("abc")).toBeNull();
    expect(poundsToPence("")).toBeNull();
  });

  it("formats pence and dates", () => {
    expect(penceToInput(1250)).toBe("12.50");
    expect(penceToInput(null)).toBe("");
    expect(dayLabel("2026-12-18")).toMatch(/Fri.*18.*Dec/);
    expect(dayLabel("nonsense")).toBe("—");
    expect(stamp(null)).toBe("—");
    expect(stamp("not a date")).toBe("—");
  });
});

describe("order helpers", () => {
  it("escapes HTML for the print window", () => {
    expect(esc(`<img src=x onerror="a()">&'`)).toBe("&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;");
    expect(esc(null)).toBe("");
    expect(esc(5)).toBe("5");
  });

  it("keeps the London calendar day around midnight", () => {
    expect(todayIso(new Date("2026-12-15T23:30:00Z"))).toBe("2026-12-15");
    expect(todayIso(new Date("2026-06-15T23:30:00Z"))).toBe("2026-06-16");
  });

  it("builds order and subscription queries", () => {
    expect(orderQuery(NO_ORDER_FILTERS)).toBe("");
    expect(orderQuery({ ...NO_ORDER_FILTERS, q: " CC-12 ", status: "confirmed", page: 2 })).toBe("?q=CC-12&status=confirmed&page=2");
    expect(subscriptionQuery(NO_SUB_FILTERS)).toBe("");
    expect(subscriptionQuery({ q: "", status: "paused", page: 1 })).toBe("?status=paused");
  });
});

describe("catalogue helpers", () => {
  it("validates the category form", () => {
    expect(categoryErrors({ name: "Chicken", description: "", displayOrder: "10" })).toEqual({});
    const e = categoryErrors({ name: " ", description: "x".repeat(301), displayOrder: "-1" });
    expect(Object.keys(e).sort()).toEqual(["description", "displayOrder", "name"]);
  });

  it("shows the first backend field error", () => {
    expect(firstError({ error: "Bad", fields: { name: "Taken" } })).toBe("Taken");
    expect(firstError({ error: "Bad" })).toBe("Bad");
    expect(firstError({})).toBe("That couldn't be saved.");
  });
});

describe("bundle form", () => {
  const valid = (): BundleForm => ({
    ...blankBundle(5),
    name: "Family Feast",
    price: "49.99",
    was: "59.99",
    mains: "2",
    sides: "2",
    steps: [{ title: "Choose mains", subtitle: "", requiredQty: "2", picks: { "butter-chicken": { mode: "included", price: "" }, "lamb-rogan": { mode: "upgrade", price: "2.50" } } }],
  });

  it("accepts a valid form and rejects problems", () => {
    expect(bundleErrors(valid())).toEqual({});
    expect(bundleErrors({ ...valid(), name: "" }).name).toBeTruthy();
    expect(bundleErrors({ ...valid(), price: "abc" }).price).toBeTruthy();
    expect(bundleErrors({ ...valid(), price: "60", was: "50" }).was).toBeTruthy();
    expect(bundleErrors({ ...valid(), price: "" }).price).toBeUndefined(); // empty means "Price TBC"
    const noPicks = valid();
    noPicks.steps[0] = { ...noPicks.steps[0], picks: {} };
    expect(bundleErrors(noPicks).config).toMatch(/at least one dish/);
    const noPrice = valid();
    noPrice.steps[0].picks["lamb-rogan"] = { mode: "upgrade", price: "" };
    expect(bundleErrors(noPrice).config).toMatch(/upgrade needs a price/);
  });

  it("builds the request body in pence", () => {
    const body = toBundlePayload(valid());
    expect(body.pricePence).toBe(4999);
    expect(body.originalPricePence).toBe(5999);
    expect(body.config?.steps[0].includedSlugs).toEqual(["butter-chicken"]);
    expect(body.config?.steps[0].upgradeOptions).toEqual([{ slug: "lamb-rogan", surchargePence: 250 }]);
    expect(toBundlePayload({ ...valid(), price: "" }).pricePence).toBe(0);
    expect(toBundlePayload({ ...valid(), structured: false }).config).toBeNull();
  });

  it("round-trips a stored bundle through the form", () => {
    const stored = {
      name: "Duo",
      range: "chilled",
      tagline: "",
      serves: "2",
      description: "",
      pricePence: 2500,
      priceTbc: false,
      originalPricePence: 3000,
      mainsCount: 2,
      sidesCount: 0,
      sortOrder: 1,
      image: "/b.jpg",
      config: { fixedItems: [], steps: [{ title: "Mains", subtitle: "", requiredQty: 2, includedSlugs: ["a"], upgradeOptions: [{ slug: "b", surchargePence: 150 }] }], addons: [] },
    } as unknown as Bundle;
    const form = toBundleForm(stored);
    expect(form.price).toBe("25.00");
    expect(bundleErrors(form)).toEqual({});
    expect(toBundlePayload(form).config).toEqual(stored.config);
  });

  it("offers only dishes of the right range", () => {
    const dishes = [
      { slug: "a", name: "A", range: "chilled", category: "x" },
      { slug: "b", name: "B", range: "frozen", category: "x" },
      { slug: "c", name: "C", range: "both", category: "x" },
    ] as const;
    expect(dishesFor("chilled", [...dishes]).map((d) => d.slug)).toEqual(["a", "c"]);
    expect(dishesFor("frozen", [...dishes]).map((d) => d.slug)).toEqual(["b", "c"]);
  });

  it("summarises a step", () => {
    expect(stepSummary({ title: "Mains", requiredQty: 1, options: 1, upgrades: [] })).toMatch(/^Pick 1 · 1 option/);
    expect(stepSummary({ title: "Mains", requiredQty: 2, options: 5, upgrades: [{ name: "x", surchargePence: 199 }] })).toContain("+£1.99");
  });
});
