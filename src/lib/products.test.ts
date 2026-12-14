import { describe, expect, it } from "vitest";
import { type AdminProduct, filterQuery, imageSrc, NO_FILTERS, type ProductOptions, toForm, toPayload } from "./products";

const options: ProductOptions = {
  categories: [{ value: "chicken", label: "Chicken" }],
  ranges: [{ value: "chilled", label: "Chilled" }],
  statuses: [{ value: "draft", label: "Draft" }],
  spiceLevels: [{ value: 0, label: "Mild" }],
  availability: [{ value: "available", label: "available" }],
  allergens: ["Milk"],
  defaults: { portion: "1 portion (400g)", storage: "Keep refrigerated below 5°C.", lowStockAt: 5 },
};

describe("products helpers", () => {
  it("builds the list / export query, leaving out 'all'", () => {
    expect(filterQuery(NO_FILTERS)).toBe("");
    expect(filterQuery({ ...NO_FILTERS, q: " tikka ", range: "frozen", status: "deactivated" })).toBe("?q=tikka&range=frozen&status=deactivated");
  });

  it("starts a new product with the reference form's defaults, inactive and as a draft", () => {
    const f = toForm(null, options);
    expect(f).toMatchObject({ status: "draft", active: false, price: "0", portion: "1 portion (400g)", storage: "Keep refrigerated below 5°C.", stockLowAt: "5", stockTracked: false });
  });

  it("keeps an empty pack size empty when an existing product (a drink) is opened for editing", () => {
    const drink = { ...({} as AdminProduct), name: "Water", category: "drinks", portion: "", servings: "", pricePence: 150, dietary: [], allergens: [], gallery: [], related: [], addons: [], stock: { tracked: false, qty: 0, lowAt: 5 }, maxPerOrder: 12 } as unknown as AdminProduct;
    const f = toForm(drink, options);
    expect(f.portion).toBe("");
    expect(f.servings).toBe("");
    expect(toForm(null, options).servings).toBe("");
  });

  it("sends stock as one object", () => {
    const body = toPayload({ ...toForm(null, options), stockTracked: true, stockQty: "7", stockLowAt: "2" });
    expect(body.stock).toEqual({ tracked: true, qty: "7", lowAt: "2" });
    expect("stockQty" in body).toBe(false);
  });

  it("shows storefront-hosted photos from the storefront and Cloudinary photos as they are", () => {
    expect(imageSrc("/images/products/a.jpg", "https://shop.example/")).toBe("https://shop.example/images/products/a.jpg");
    expect(imageSrc("https://res.cloudinary.com/x/image/upload/a.jpg", "https://shop.example")).toBe("https://res.cloudinary.com/x/image/upload/a.jpg");
  });

  it("never points a website photo at a made-up address when STOREFRONT_URL is missing", () => {
    expect(imageSrc("/images/products/a.jpg", "")).toBe("");
    expect(imageSrc("https://res.cloudinary.com/x/image/upload/a.jpg", "")).toBe("https://res.cloudinary.com/x/image/upload/a.jpg");
  });
});
