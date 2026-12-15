import { describe, expect, it } from "vitest";
import { checkName, checkPassword, MIN_PASSWORD } from "./account";
import { navItemForPath, NAV_ITEMS, SETTINGS_ITEM } from "./nav";

describe("checkName", () => {
  it("trims and collapses spaces", () => {
    expect(checkName("  Priya   Patel ")).toEqual({ name: "Priya Patel", error: null });
  });
  it("refuses empty or one-letter names", () => {
    expect(checkName("   ").error).toBeTruthy();
    expect(checkName("A").error).toBeTruthy();
  });
  it("caps at 120 characters like the server", () => {
    expect(checkName("x".repeat(300)).name).toHaveLength(120);
  });
});

describe("checkPassword", () => {
  const ok = { currentPassword: "old-password-123", newPassword: "a-brand-new-password", confirmPassword: "a-brand-new-password" };
  it("accepts a valid change", () => expect(checkPassword(ok)).toEqual({}));
  it("flags each problem on its own field", () => {
    const r = checkPassword({ currentPassword: "", newPassword: "short", confirmPassword: "different" });
    expect(Object.keys(r).sort()).toEqual(["confirmPassword", "currentPassword", "newPassword"]);
    expect(r.newPassword).toContain(String(MIN_PASSWORD));
  });
  it("refuses reusing the current password", () => {
    const same = "same-password-12345";
    expect(checkPassword({ currentPassword: same, newPassword: same, confirmPassword: same }).newPassword).toBeTruthy();
  });
});

describe("Settings entry", () => {
  it("is found by its address but is not one of the sidebar sections", () => {
    expect(navItemForPath("/dashboard/account")?.title).toBe("Settings");
    expect(NAV_ITEMS.some((i) => i.slug === SETTINGS_ITEM.slug)).toBe(false);
  });
  it("leaves Business Settings alone", () => {
    expect(navItemForPath("/dashboard/settings")?.title).toBe("Business Settings");
  });
});
