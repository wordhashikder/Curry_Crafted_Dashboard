/*
 * Products module: types shared by the list and the form, and the browser calls to the FastAPI products API
 * (/api/admin/products/*, forwarded to the backend by src/proxy.ts).
 */
import { callApi, type ClientResult } from "./client-api";

export type Option<T = string> = { value: T; label: string };
export type Relation = { id: number; name: string };
export type Stock = { tracked: boolean; qty: number; lowAt: number; low: boolean };

export type AdminProduct = {
  id: number;
  slug: string;
  sku: string;
  name: string;
  category: string;
  categoryLabel: string;
  range: "chilled" | "frozen" | "both";
  pricePence: number;
  portion: string;
  spiceLevel: number;
  spiceLabel: string;
  status: string;
  statusLabel: string;
  active: boolean;
  availability: "available" | "unavailable";
  dietary: string[];
  dietaryChoice?: "vegetarian" | "non-vegetarian" | "not-applicable";
  featured: boolean;
  bestseller: boolean;
  shortDescription: string;
  description: string;
  image: string;
  imageAlt: string;
  gallery: string[];
  ingredients: string;
  allergens: string[];
  mayContain: string[];
  allergenNotes: string;
  /** Staff have checked the ingredients and allergens against the pack: only then does the website show them. */
  foodInfoVerified: boolean;
  storage: string;
  reheat: string;
  related: Relation[];
  addons: Relation[];
  stock: Stock;
  servings: string;
  maxPerOrder: number;
  website: { live: boolean; reason: string | null };
  createdAt: string;
  updatedAt: string | null;
};

export type ProductOptions = {
  categories: Option[];
  ranges: Option[];
  statuses: Option[];
  spiceLevels: Option<number>[];
  dietaryOptions?: Option[];
  availability: Option[];
  allergens: string[];
  defaults: { portion: string; storage: string; lowStockAt: number };
};

export type ProductList = { products: AdminProduct[]; total: number; frozenRangeEnabled: boolean; options: ProductOptions };

export type Filters = { q: string; category: string; range: string; status: string; availability: string };
export const NO_FILTERS: Filters = { q: "", category: "all", range: "all", status: "all", availability: "all" };

/** Query string for the list and the CSV export ("all" means no filter). */
export function filterQuery(f: Filters): string {
  const params = new URLSearchParams();
  if (f.q.trim()) params.set("q", f.q.trim());
  for (const key of ["category", "range", "status", "availability"] as const) {
    if (f[key] && f[key] !== "all") params.set(key, f[key]);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

/** What the form sends. Mirrors the backend's validation in app/services/products_admin.py. */
export type ProductForm = {
  name: string;
  sku: string;
  category: string;
  range: string;
  price: string;
  portion: string;
  servings: string;
  maxPerOrder: string;
  spiceLevel: number;
  status: string;
  availability: string;
  dietary: string;
  featured: boolean;
  bestseller: boolean;
  shortDescription: string;
  description: string;
  image: string;
  imageAlt: string;
  gallery: string[];
  ingredients: string;
  allergens: string;
  mayContain: string;
  allergenNotes: string;
  foodInfoVerified: boolean;
  storage: string;
  reheat: string;
  related: string;
  addons: string;
  stockTracked: boolean;
  stockQty: string;
  stockLowAt: string;
  active: boolean;
};

export function toForm(p: AdminProduct | null, options: ProductOptions): ProductForm {
  if (!p) {
    return {
      name: "",
      sku: "",
      category: options.categories[0]?.value ?? "chicken",
      range: "both",
      price: "0",
      portion: options.defaults.portion || "Pack · 500g",
      servings: "",
      maxPerOrder: "12",
      spiceLevel: 1, // Medium
      status: "draft",
      availability: "available",
      dietary: "non-vegetarian",
      featured: false,
      bestseller: false,
      shortDescription: "",
      description: "",
      image: "",
      imageAlt: "",
      gallery: [],
      ingredients: "",
      allergens: "",
      mayContain: "",
      allergenNotes: "",
      foodInfoVerified: false,
      storage: options.defaults.storage,
      reheat: "",
      related: "",
      addons: "",
      stockTracked: false,
      stockQty: "0",
      stockLowAt: String(options.defaults.lowStockAt),
      active: false,
    };
  }
  return {
    name: p.name,
    sku: p.sku,
    category: p.category,
    range: p.range,
    price: (p.pricePence / 100).toFixed(2),
    // Shown as saved. An empty pack size stays empty (drinks have none): the 500g default is applied by the backend
    // to the individual curries only.
    portion: p.portion ?? "",
    servings: p.servings || "",
    maxPerOrder: String(p.maxPerOrder ?? 12),
    spiceLevel: p.spiceLevel,
    status: p.status,
    availability: p.availability,
    dietary:
      p.dietaryChoice ??
      (p.category === "desserts" || p.category === "drinks"
        ? "not-applicable"
        : p.dietary.some((d) => d.toLowerCase() === "vegetarian" || d.toLowerCase() === "vegan")
          ? "vegetarian"
          : "non-vegetarian"),
    featured: p.featured,
    bestseller: p.bestseller,
    shortDescription: p.shortDescription,
    description: p.description,
    image: p.image,
    imageAlt: p.imageAlt,
    gallery: p.gallery,
    ingredients: p.ingredients,
    allergens: p.allergens.join(", "),
    mayContain: (p.mayContain ?? []).join(", "),
    allergenNotes: p.allergenNotes ?? "",
    foodInfoVerified: Boolean(p.foodInfoVerified),
    storage: p.storage,
    reheat: p.reheat,
    related: p.related.map((r) => r.name).join(", "),
    addons: p.addons.map((r) => r.name).join(", "),
    stockTracked: p.stock.tracked,
    stockQty: String(p.stock.qty),
    stockLowAt: String(p.stock.lowAt),
    active: p.active,
  };
}

export function toPayload(f: ProductForm) {
  const { stockTracked, stockQty, stockLowAt, ...rest } = f;
  return { ...rest, stock: { tracked: stockTracked, qty: stockQty, lowAt: stockLowAt } };
}

export type SaveResult = ClientResult<{ product?: AdminProduct; fields?: Record<string, string> }>;

export const productsApi = {
  list: (f: Filters) => callApi<ProductList>(`/api/admin/products${filterQuery(f)}`),
  get: (id: number) => callApi<{ product: AdminProduct }>(`/api/admin/products/${id}`),
  create: (f: ProductForm): Promise<SaveResult> => callApi("/api/admin/products", "POST", toPayload(f)),
  update: (id: number, f: ProductForm): Promise<SaveResult> => callApi(`/api/admin/products/${id}`, "PUT", toPayload(f)),
  setActive: (id: number, active: boolean) => callApi<{ product: AdminProduct }>(`/api/admin/products/${id}/active`, "PUT", { active }),
  remove: (id: number) => callApi<{ deleted: { id: number; name: string } }>(`/api/admin/products/${id}`, "DELETE"),
};

/** Uploads one image file to Cloudinary through the backend. Returns its URL, or an error message. */
export async function uploadProductImage(file: File): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const body = new FormData();
  body.append("file", file);
  try {
    const res = await fetch("/api/admin/products/images", { method: "POST", body, credentials: "same-origin", cache: "no-store" });
    const data = await res.json().catch(() => ({ error: "Something went wrong. Please try again." }));
    if (res.ok && data.image?.url) return { ok: true, url: data.image.url };
    return { ok: false, error: data.error ?? "The image couldn't be uploaded." };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

/** Downloads the filtered list as CSV, built by the backend. Returns the number of rows, or an error message. */
export async function downloadCsv(f: Filters): Promise<{ ok: true; rows: number } | { ok: false; error: string }> {
  try {
    const res = await fetch(`/api/admin/products/export${filterQuery(f)}`, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { ok: false, error: data.error ?? "The export couldn't be created." };
    }
    const text = await res.text();
    const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "curry-crafted-products.csv";
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, rows: Math.max(0, text.trim().split(/\r\n/).length - 1) };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

/** Catalogue photos still stored with the storefront ("/images/...") are shown from the storefront's address. */
export function imageSrc(url: string, storefrontUrl: string): string {
  if (!url.startsWith("/")) return url;
  // Nowhere to load a website photo from (STOREFRONT_URL not set): no address at all, so the placeholder shows.
  return storefrontUrl ? `${storefrontUrl.replace(/\/+$/, "")}${url}` : "";
}

export function money(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function contentBadge(status: string): string {
  return { published: "b-green", approved: "b-green", pending_review: "b-amber", draft: "b-gray" }[status] ?? "b-gray";
}
