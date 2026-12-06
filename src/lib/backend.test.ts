import { describe, expect, it } from "vitest";
import { backendUrl } from "./backend";

describe("backendUrl", () => {
  it("maps website API paths to the versioned backend API", () => {
    expect(backendUrl("/api/cart/quote", "http://backend:8000")).toBe("http://backend:8000/api/v1/cart/quote");
    expect(backendUrl("/api/search?q=lamb", "http://backend:8000")).toBe("http://backend:8000/api/v1/search?q=lamb");
  });
  it("refuses anything that isn't an API path", () => {
    expect(() => backendUrl("/admin", "http://backend:8000")).toThrow();
  });
});
