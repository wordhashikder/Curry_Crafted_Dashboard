import { describe, expect, it } from "vitest";
import { filterQuery, NO_FILTERS, reviewDate, stars } from "./reviews";

describe("reviews helpers", () => {
  it("opens on the Pending tab, which is the default request's status", () => {
    expect(NO_FILTERS.status).toBe("pending");
    expect(filterQuery(NO_FILTERS)).toBe("?status=pending");
  });

  it("builds the list query, leaving out 'all', blanks and page 1", () => {
    expect(filterQuery({ status: "all", q: "  ", page: 1 })).toBe("");
    expect(filterQuery({ status: "approved", q: " spicy heat ", page: 3 })).toBe("?status=approved&q=spicy+heat&page=3");
  });

  it("draws the rating as five stars, clamped", () => {
    expect(stars(4)).toBe("★★★★☆");
    expect(stars(5)).toBe("★★★★★");
    expect(stars(9)).toBe("★★★★★");
    expect(stars(-2)).toBe("☆☆☆☆☆");
  });

  it("formats dates in UK style and survives missing or invalid ones", () => {
    expect(reviewDate("2026-12-14T09:30:00.000Z")).toBe("14 Dec 2026");
    expect(reviewDate(null)).toBe("—");
    expect(reviewDate("nope")).toBe("—");
  });
});
