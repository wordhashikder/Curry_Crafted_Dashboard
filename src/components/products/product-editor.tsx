"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { RichTextEditor } from "@/components/common/rich-text-editor";
import { Icon } from "@/components/icons";
import { ProductImage } from "./product-image";
import { type AdminProduct, imageSrc, type ProductForm, type ProductOptions, productsApi, toForm, uploadProductImage } from "@/lib/products";

type Props = {
  product: AdminProduct | null;
  options: ProductOptions;
  frozenRangeEnabled: boolean;
  storefrontUrl: string;
  onClose: () => void;
  onSaved: (product: AdminProduct, created: boolean) => void | Promise<void>;
};

/** Backend error keys that belong to a differently named form field. */
const ERROR_FIELD: Record<string, keyof ProductForm> = { stockQty: "stockQty", stockLowAt: "stockLowAt", gallery: "gallery" };

/** "New product / Edit product — all information in one form", as in the reference design. */
export function ProductEditor({ product, options, frozenRangeEnabled, storefrontUrl, onClose, onSaved }: Props) {
  const isNew = product === null;
  const [form, setForm] = useState<ProductForm>(() => toForm(product, options));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"cover" | "gallery" | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const idBase = useId();

  const set = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => {
      if (!e[key]) return e;
      const { [key]: _, ...rest } = e;
      return rest;
    });
  };

  // Escape closes the form (unless a save or upload is running).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving && !uploading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving, uploading]);

  async function uploadCover(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setUploading("cover");
    setUploadError(null);
    const res = await uploadProductImage(file);
    setUploading(null);
    if (!res.ok) {
      setUploadError(res.error);
      return;
    }
    set("image", res.url);
    if (!form.imageAlt) set("imageAlt", file.name.replace(/\.[^.]+$/, ""));
  }

  async function uploadGallery(files: FileList | null) {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    setUploading("gallery");
    setUploadError(null);
    const added: string[] = [];
    for (const file of list) {
      const res = await uploadProductImage(file);
      if (!res.ok) {
        setUploadError(`${file.name}: ${res.error}`);
        break;
      }
      added.push(res.url);
    }
    setUploading(null);
    if (added.length) set("gallery", [...form.gallery, ...added]);
  }

  async function save() {
    setSaving(true);
    setFormError(null);
    const res = product ? await productsApi.update(product.id, form) : await productsApi.create(form);
    setSaving(false);
    if (res.ok && res.data.product) {
      await onSaved(res.data.product, isNew);
      return;
    }
    const fields = res.data.fields ?? {};
    const mapped: Record<string, string> = {};
    for (const [k, v] of Object.entries(fields)) mapped[ERROR_FIELD[k] ?? k] = v;
    setErrors(mapped);
    setFormError(res.data.error ?? "The product couldn't be saved.");
    // Bring the first problem into view.
    requestAnimationFrame(() => {
      const first = bodyRef.current?.querySelector<HTMLElement>("[aria-invalid='true'], .field-error");
      first?.scrollIntoView({ block: "center", behavior: "smooth" });
      if (first && "focus" in first && first.tagName !== "DIV") first.focus();
    });
  }

  const dietaryOpts = options.dietaryOptions ?? [
    { value: "vegetarian", label: "Vegetarian (Veg)" },
    { value: "non-vegetarian", label: "Non-Vegetarian (Non-Veg)" },
    { value: "not-applicable", label: "Not Applicable" },
  ];
  const spiceOpts = options.spiceLevels.map((o) => ({ value: o.value, label: `${o.label} (${o.value + 1} ${o.value === 0 ? "chilli" : "chillies"})` }));
  const fid = (key: string) => `${idBase}-${key}`;
  const err = (key: string) => errors[key];

  const field = (key: keyof ProductForm, label: string, control: ReactNode, hint?: ReactNode, className?: string) => (
    <div className={`field${className ? ` ${className}` : ""}`} key={key}>
      <label className="label" htmlFor={fid(key)}>
        {label}
      </label>
      {control}
      {err(key) && <div className="field-error">{err(key)}</div>}
      {hint && <div className="hint">{hint}</div>}
    </div>
  );

  const input = (key: keyof ProductForm, type = "text", extra: { inputMode?: "decimal" | "numeric"; min?: number; step?: string } = {}) => (
    <input
      id={fid(key)}
      className={`input${err(key) ? " invalid" : ""}`}
      type={type}
      value={String(form[key] ?? "")}
      onChange={(e) => set(key, e.target.value as never)}
      aria-invalid={err(key) ? true : undefined}
      style={{ width: "100%" }}
      {...extra}
    />
  );

  // Visual text editor: bold/italic/headings/lists/links with a live preview. Saved as Markdown, which the website reads safely.
  const rich = (key: "ingredients" | "description" | "allergenNotes", minHeight: number, features: ("bold" | "italic" | "h2" | "h3" | "bullet" | "ordered" | "link")[], maxLength: number, placeholder?: string) => (
    <RichTextEditor id={fid(key)} value={String(form[key] ?? "")} onChange={(md) => set(key, md as never)} features={features} minHeight={minHeight} invalid={Boolean(err(key))} maxLength={maxLength} placeholder={placeholder} label={key} />
  );

  const textarea = (key: keyof ProductForm, rows: number) => (
    <textarea
      id={fid(key)}
      className={`input${err(key) ? " invalid" : ""}`}
      rows={rows}
      value={String(form[key] ?? "")}
      onChange={(e) => set(key, e.target.value as never)}
      aria-invalid={err(key) ? true : undefined}
      style={{ width: "100%" }}
    />
  );

  const select = (key: keyof ProductForm, opts: { value: string | number; label: string }[], parse: (v: string) => unknown = (v) => v) => (
    <select
      id={fid(key)}
      className={`select${err(key) ? " invalid" : ""}`}
      value={String(form[key])}
      onChange={(e) => set(key, parse(e.target.value) as never)}
      aria-invalid={err(key) ? true : undefined}
      style={{ width: "100%" }}
    >
      {opts.map((o) => (
        <option key={o.value} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );

  return (
    // No close-on-outside-click: a stray click must never throw away a half-filled form.
    <div className="overlay">
      <div className="modal wide" role="dialog" aria-modal="true" aria-labelledby={fid("title")}>
        <div className="modal-head">
          <h3 id={fid("title")}>{isNew ? "New product" : "Edit product"} — all information in one form</h3>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose} disabled={saving}>
            <Icon name="x" />
          </button>
        </div>

        <div className="modal-body" ref={bodyRef}>
          {formError && (
            <div className="warn-strip mb16" role="alert">
              <Icon name="alert" size="sm" />
              <span>{formError}</span>
            </div>
          )}

          <div className="sect-label">Basics</div>
          <div className="form-grid">
            {field("name", "Product name", input("name"))}
            {field("sku", "SKU / reference", input("sku"), "Auto-suggested from name if left blank")}
            {field("category", "Category", select("category", options.categories))}
            {field(
              "range",
              "Range",
              select("range", options.ranges),
              frozenRangeEnabled
                ? "Both shows on Chilled and Frozen storefronts; Frozen-only stays hidden while the Frozen switch is off"
                : "Both shows on Chilled (and Frozen once enabled); Frozen-only stays hidden while the Frozen switch is off (it is off now)",
            )}
            {field("price", "Price (£)", input("price", "number", { inputMode: "decimal", min: 0, step: "0.01" }))}
            {field("portion", "Pack size / quantity", input("portion"), "Curries: leave empty for the standard Pack · 500g. Drinks and other items: leave empty to show no pack size")}
            {field("servings", "Servings", input("servings"), "Optional. Leave empty for individual curries and drinks")}
            {field("maxPerOrder", "Max per order", input("maxPerOrder", "number", { inputMode: "numeric", min: 1, step: "1" }))}
            {field("spiceLevel", "Spice level", select("spiceLevel", spiceOpts, Number))}
            {field("status", "Publication status", select("status", options.statuses), "Only verified content may be published")}
            {field("availability", "Availability", select("availability", options.availability), "Also controllable by stock rules and schedules")}
            {field("dietary", "Dietary information", select("dietary", dietaryOpts), "Desserts and Drinks should use Not Applicable")}
            <div className="field">
              <span className="label">Flags</span>
              <label className="checkline">
                <input type="checkbox" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} />
                <span>Featured on homepage</span>
              </label>
              <label className="checkline">
                <input type="checkbox" checked={form.bestseller} onChange={(e) => set("bestseller", e.target.checked)} />
                <span>Bestseller badge</span>
              </label>
            </div>
            {field("shortDescription", "Short description", textarea("shortDescription", 2))}
            {field("description", "Full description", rich("description", 110, ["bold", "italic", "h3", "bullet", "ordered", "link"], 4000), "Shown in “About this dish” on the product page. Use the toolbar to format; no Markdown needed.", "span2")}
          </div>

          <div className="sect-label">Product media — cover &amp; gallery</div>
          <div className="up-grid">
            <div className="up-item cover">
              {form.image ? (
                <>
                  <ProductImage src={imageSrc(form.image, storefrontUrl)} alt={form.imageAlt || "Cover preview"} />
                  <button type="button" className="rm" title="Remove cover" aria-label="Remove cover" onClick={() => set("image", "")}>
                    <Icon name="x" size="sm" />
                  </button>
                </>
              ) : (
                <span className="muted xs" style={{ padding: 6, textAlign: "center" }}>
                  No cover image yet
                </span>
              )}
            </div>
            <button type="button" className="up-add cover" onClick={() => coverInput.current?.click()} disabled={uploading !== null}>
              <Icon name="up" size="sm" />
              {uploading === "cover" ? "Uploading…" : form.image ? "Replace cover" : "Upload cover"}
            </button>
            <input
              ref={coverInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              hidden
              data-cover-input
              onChange={(e) => {
                uploadCover(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
          {err("image") && <div className="field-error mt8">{err("image")}</div>}
          <div style={{ marginTop: 13 }}>{field("imageAlt", "Cover image alt text", input("imageAlt"), "Required before publication — used for accessibility and SEO")}</div>
          <div className="up-grid" style={{ marginTop: 4 }}>
            {form.gallery.map((g, i) => (
              <div className="up-item" key={g}>
                <ProductImage src={imageSrc(g, storefrontUrl)} alt={`Gallery ${i + 1}`} />
                <button
                  type="button"
                  className="rm"
                  title="Remove image"
                  aria-label={`Remove gallery image ${i + 1}`}
                  onClick={() =>
                    set(
                      "gallery",
                      form.gallery.filter((x) => x !== g),
                    )
                  }
                >
                  <Icon name="x" size="sm" />
                </button>
              </div>
            ))}
            <button type="button" className="up-add" onClick={() => galleryInput.current?.click()} disabled={uploading !== null}>
              <Icon name="plus" size="sm" />
              {uploading === "gallery" ? "Uploading…" : "Add images"}
            </button>
            <input
              ref={galleryInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              multiple
              hidden
              data-gallery-input
              onChange={(e) => {
                uploadGallery(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
          {(uploadError || err("gallery")) && (
            <div className="field-error mt8" role="alert">
              {uploadError ?? err("gallery")}
            </div>
          )}
          <div className="hint mt8">
            Cover shows in product lists and the product-page hero; gallery images appear in the product slider. JPG / PNG / WebP — files are uploaded to Cloudinary through the
            backend and shown whole, never cropped.
          </div>

          <div className="sect-label">Allergens &amp; food information</div>
          <div className="warn-strip mb16">
            <Icon name="alert" size="sm" />
            <span>
              <b>Allergen compliance:</b> allergens are listed on every pack and our kitchen handles all 14 major allergens. Verify Contains, May contain and Ingredients before
              publishing.
            </span>
          </div>
          <div className="form-grid">
            {field("ingredients", "Ingredients", rich("ingredients", 90, ["bold", "italic"], 4000, "Type the ingredients as printed on the pack"), "Select an allergen and press B to make it bold, exactly as on the pack. Shown on the website only when the box below is ticked.", "span2")}
            {field("allergens", "Allergens (Contains)", input("allergens"), "Comma separated from the 14 UK major allergens — e.g. Milk, Nuts, Gluten")}
            {field("mayContain", "May contain (Precautionary)", input("mayContain"), "Comma separated from the 14 UK major allergens — e.g. Mustard, Nuts")}
            {field("allergenNotes", "Allergen notes / kitchen disclaimer", rich("allergenNotes", 70, ["bold", "italic", "link"], 1000), "Optional extra allergen guidance, shown under Ingredients on the product page when the box below is ticked.", "span2")}
            <div className="field span2">
              <label style={{ display: "flex", gap: 10, alignItems: "flex-start", cursor: "pointer", padding: "12px 14px", border: "1px solid var(--line)", borderRadius: 12, background: "var(--goldsoft)" }}>
                <input id={fid("foodInfoVerified")} style={{ marginTop: 3 }} type="checkbox" checked={form.foodInfoVerified} onChange={(e) => set("foodInfoVerified", e.target.checked)} />
                <span>
                  <b>Show ingredients &amp; allergens on the website</b>
                  <span className="hint" style={{ display: "block" }}>
                    Tick this only after you have checked Ingredients, Contains and May contain against the printed pack label. Left unticked, the website shows only the general allergen notice — nothing is published for this dish.
                  </span>
                </span>
              </label>
              {err("foodInfoVerified") && <div className="field-error">{err("foodInfoVerified")}</div>}
            </div>
            {field("storage", "Storage instructions", textarea("storage", 2))}
            {field("reheat", "Reheating instructions", textarea("reheat", 2), "One step per line")}
          </div>

          <div className="sect-label">Relations</div>
          <div className="form-grid">
            {field("related", "Related products", input("related"), "Comma separated product names")}
            {field("addons", "Optional add-ons", input("addons"))}
          </div>

          <div className="sect-label">Stock &amp; availability</div>
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor={fid("stockTracked")}>
                Track stock for this product
              </label>
              <label className="switch green">
                <input id={fid("stockTracked")} type="checkbox" checked={form.stockTracked} onChange={(e) => set("stockTracked", e.target.checked)} />
                <span className="track" />
              </label>
            </div>
            {field("stockQty", "Quantity available", input("stockQty", "number", { inputMode: "numeric", min: 0, step: "1" }))}
            {field("stockLowAt", "Low-stock alert at", input("stockLowAt", "number", { inputMode: "numeric", min: 0, step: "1" }), "Backed by stock movements and reservations")}
            {field(
              "active",
              "Active (purchasable)",
              select(
                "active",
                [
                  { value: "true", label: "true" },
                  { value: "false", label: "false" },
                ],
                (v) => v === "true",
              ),
            )}
          </div>
          <div className="hint">Backend stock validation prevents overselling; reservations and deductions run in one transaction with checkout.</div>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={saving || uploading !== null} data-save-product>
            <Icon name="check" size="sm" />
            {saving ? "Saving…" : isNew ? "Create product" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
