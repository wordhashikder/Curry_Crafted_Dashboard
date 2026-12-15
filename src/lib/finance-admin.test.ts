import { describe, expect, it } from "vitest";
import { can, CAN } from "./access";
import { customerQuery, NO_CUSTOMER_FILTERS } from "./customers";
import { stripeModeLabel } from "./finance";
import { EMPTY_PROMO } from "./marketing";
import { failure, plural, points, ratio, whole } from "./ui";

describe("access mirror", () => {
  it("lets only the right roles use each action", () => {
    expect(can("Super Admin", CAN.adjustLoyalty)).toBe(true);
    expect(can("Finance Manager", CAN.adjustLoyalty)).toBe(false);
    expect(can("Finance Manager", CAN.manageRefunds)).toBe(true);
    expect(can("Support Staff", CAN.manageRefunds)).toBe(false);
    expect(can(undefined, CAN.manageCustomers)).toBe(false);
  });
  it("splits the reports by role", () => {
    expect(can("Operations Manager", CAN.reports.operations)).toBe(true);
    expect(can("Operations Manager", CAN.reports.sales)).toBe(false);
    expect(can("Marketing Manager", CAN.reports.sales)).toBe(true);
    expect(can("Product Manager", CAN.reports.products)).toBe(true);
  });
});

describe("helpers", () => {
  it("builds a customer query without default values", () => {
    expect(customerQuery(NO_CUSTOMER_FILTERS)).toBe("");
    expect(customerQuery({ q: " ana ", account: "active", marketing: "all", page: 2 })).toBe("?q=ana&account=active&page=2");
  });
  it("formats points with a proper minus sign", () => {
    expect(points(120)).toBe("+120");
    expect(points(-5)).toBe("−5");
    expect(points(0)).toBe("0");
  });
  it("parses whole numbers strictly", () => {
    expect(whole("12")).toBe(12);
    expect(whole("1.5")).toBeNull();
    expect(whole("-3")).toBeNull();
    expect(whole("")).toBeNull();
  });
  it("calculates a usage ratio between 0 and 100", () => {
    expect(ratio(1, 4)).toBe(25);
    expect(ratio(9, 4)).toBe(100);
    expect(ratio(1, 0)).toBe(0);
  });
  it("pluralises and picks the first server message", () => {
    expect(plural(1, "order")).toBe("1 order");
    expect(plural(2, "order")).toBe("2 orders");
    expect(failure({ error: "Bad", fields: { code: "Too short" } }).message).toBe("Too short");
    expect(failure({ error: "Bad" }).message).toBe("Bad");
  });
  it("describes the Stripe connection", () => {
    expect(stripeModeLabel({ connected: false, mode: "off", webhookSecretSet: false })).toBe("Not connected");
    expect(stripeModeLabel({ connected: true, mode: "test", webhookSecretSet: true })).toBe("Test mode");
    expect(stripeModeLabel({ connected: true, mode: "live", webhookSecretSet: true })).toBe("Live");
  });
  it("starts a new promotion empty and for everyone", () => {
    expect(EMPTY_PROMO.newCustomersOnly).toBe(false);
    expect(EMPTY_PROMO.kind).toBe("percent");
  });
});
