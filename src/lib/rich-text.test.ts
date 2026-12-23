import { describe, expect, it } from "vitest";
import { normaliseLink } from "./rich-text";

describe("normaliseLink", () => {
  it("accepts https, mailto, tel and this website's own pages", () => {
    expect(normaliseLink("https://example.com/a")).toBe("https://example.com/a");
    expect(normaliseLink("/allergens")).toBe("/allergens");
    expect(normaliseLink("mailto:hello@example.com")).toBe("mailto:hello@example.com");
    expect(normaliseLink("tel:+44 330 043 8584")).toBe("tel:+44 330 043 8584");
  });
  it("tidies what people usually type", () => {
    expect(normaliseLink("example.com/menu")).toBe("https://example.com/menu");
    expect(normaliseLink("hello@example.com")).toBe("mailto:hello@example.com");
    expect(normaliseLink("http://example.com")).toBe("https://example.com");
  });
  it("rejects anything unsafe or empty", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.test", "", "   ", "two words"]) expect(normaliseLink(bad)).toBeNull();
  });
});
