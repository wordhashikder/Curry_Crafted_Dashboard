"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { Icon } from "@/components/icons";
import { NAV_ITEMS } from "@/lib/nav";
import {
  type AdminProduct,
  contentBadge,
  downloadCsv,
  type Filters,
  imageSrc,
  initialsOf,
  money,
  NO_FILTERS,
  type ProductList,
  productsApi,
} from "@/lib/products";
import { type ConfirmRequest, ConfirmDialog } from "./confirm-dialog";
import { ProductEditor } from "./product-editor";

const PER_PAGE = 10;
const PAGE = NAV_ITEMS.find((i) => i.slug === "products");

type Props = { initial: ProductList; canDelete: boolean; storefrontUrl: string };

/** Products list: search, filters, CSV export, and per-row Edit, Activate / Deactivate and Delete. */
export function ProductsModule({ initial, canDelete, storefrontUrl }: Props) {
  const { toast } = useShell();
  const [data, setData] = useState<ProductList>(initial);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminProduct | "new" | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const firstLoad = useRef(true);
  const requestId = useRef(0);

  const reload = useCallback(async (f: Filters) => {
    const id = ++requestId.current;
    setLoading(true);
    const res = await productsApi.list(f);
    if (id !== requestId.current) return; // a newer search has started
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      setLoadError(null);
    } else {
      setLoadError(res.data.error ?? "The products couldn't be loaded.");
    }
  }, []);

  // Filters run on the backend. Typing is debounced; the dropdowns apply at once.
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    const t = setTimeout(() => reload(filters), 250);
    return () => clearTimeout(t);
  }, [filters, reload]);

  const setFilter = (key: keyof Filters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const rows = data.products;
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const current = Math.min(page, pages);
  const pageRows = useMemo(() => rows.slice((current - 1) * PER_PAGE, current * PER_PAGE), [rows, current]);

  async function openEditor(p: AdminProduct) {
    // Always edit the latest saved version.
    const res = await productsApi.get(p.id);
    if (res.ok) setEditing(res.data.product);
    else {
      toast(res.data.error ?? "That product couldn't be opened.");
      if (res.status === 404) reload(filters);
    }
  }

  function askToggle(p: AdminProduct) {
    const activating = !p.active;
    setConfirm({
      title: activating ? "Activate product" : "Deactivate product",
      body: activating ? (
        <>
          <b>{p.name}</b> will become live according to its availability rules. This action is audit-logged.
        </>
      ) : (
        <>
          <b>{p.name}</b> will be removed from the Public Website, baskets and checkout validation. This action is audit-logged.
        </>
      ),
      okLabel: activating ? "Activate" : "Deactivate",
      danger: !activating,
      run: async () => {
        const res = await productsApi.setActive(p.id, activating);
        if (!res.ok) {
          toast(res.data.error ?? "Couldn't change the product. Nothing was changed.");
          return;
        }
        const saved = res.data.product;
        toast(activating ? `${p.name} activated${saved.website.live ? "" : ` (still hidden: ${saved.website.reason})`}` : `${p.name} deactivated`);
        await reload(filters);
      },
    });
  }

  function askDelete(p: AdminProduct) {
    setConfirm({
      title: "Delete product permanently",
      body: (
        <>
          <b>{p.name}</b> will be permanently deleted from the product list and the Public Website. This can&apos;t be undone. Past orders keep their own record of it. To hide it
          for now instead, deactivate it. This action is audit-logged.
        </>
      ),
      okLabel: "Delete permanently",
      danger: true,
      run: async () => {
        const res = await productsApi.remove(p.id);
        if (!res.ok) {
          toast(res.data.error ?? "Couldn't delete the product. Nothing was changed.");
          return;
        }
        toast(`${p.name} deleted`);
        await reload(filters);
      },
    });
  }

  async function runConfirm() {
    if (!confirm) return;
    setBusy(true);
    try {
      await confirm.run();
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  async function exportCsv() {
    setExporting(true);
    const res = await downloadCsv(filters);
    setExporting(false);
    toast(res.ok ? `CSV exported (${res.rows} rows)` : res.error);
  }

  const { options } = data;
  const filterSelects: { key: keyof Filters; label: string; opts: { value: string; label: string }[] }[] = [
    { key: "category", label: "Category", opts: options.categories },
    { key: "range", label: "Range", opts: options.ranges },
    {
      key: "status",
      label: "Status",
      opts: [
        { value: "active", label: "Active" },
        { value: "deactivated", label: "Deactivated" },
      ],
    },
    { key: "availability", label: "Availability", opts: options.availability },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">Products</h2>
          <p className="page-sub">{PAGE?.sub}</p>
        </div>
        <div className="row wrap">
          <button type="button" className="btn btn-primary" onClick={() => setEditing("new")} data-new-product>
            <Icon name="plus" size="sm" />
            New product
          </button>
        </div>
      </div>

      <div className="card">
        <div className="filters">
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => setFilter("q", e.target.value)} placeholder="Search name, SKU or category…" aria-label="Search products" />
          </div>
          {filterSelects.map((f) => (
            <select key={f.key} className="select" style={{ maxWidth: 190 }} value={filters[f.key]} onChange={(e) => setFilter(f.key, e.target.value)} aria-label={f.label}>
              <option value="all">{f.label}: all</option>
              {f.opts.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ))}
          <div style={{ flex: 1 }} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportCsv} disabled={exporting}>
            <Icon name="dl" size="sm" />
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>

        {loadError && (
          <div className="warn-strip" style={{ margin: "12px 16px 0" }} role="alert">
            <Icon name="alert" size="sm" />
            <span>
              {loadError}{" "}
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => reload(filters)}>
                Retry
              </button>
            </span>
          </div>
        )}

        <div className="table-wrap" aria-busy={loading}>
          <table className="table" style={{ minWidth: 1040, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th aria-label="Image" />
                <th>Product</th>
                <th>Category</th>
                <th>Range</th>
                <th>Price</th>
                <th>Spice</th>
                <th>Content</th>
                <th>State</th>
                <th>Flags</th>
                <th>Stock</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 && (
                <tr>
                  <td colSpan={11}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="search" size="lg" />
                      </span>
                      <h4>No products found</h4>
                      <p>Adjust filters, or create the first product.</p>
                    </div>
                  </td>
                </tr>
              )}
              {pageRows.map((p) => (
                <tr key={p.id} className="rowlink" onClick={() => openEditor(p)} data-product-row={p.slug}>
                  <td style={{ width: 56 }}>
                    <span className="thumb" title={p.name}>
                      {/* biome-ignore lint/performance/noImgElement: thumbnails of Cloudinary or storefront URLs, shown whole */}
                      {p.image ? <img src={imageSrc(p.image, storefrontUrl)} alt={p.imageAlt || p.name} loading="lazy" /> : initialsOf(p.name)}
                    </span>
                  </td>
                  <td>
                    <div className="td-strong">{p.name}</div>
                    <div className="muted xs">
                      {p.sku} · {p.slug}
                    </div>
                  </td>
                  <td>{p.categoryLabel}</td>
                  <td>
                    {p.range === "both" ? (
                      <span className="badge b-gold">Both</span>
                    ) : p.range === "frozen" ? (
                      <span className="badge b-forest">Frozen</span>
                    ) : (
                      <span className="badge b-green">Chilled</span>
                    )}
                  </td>
                  <td>
                    <b>{money(p.pricePence)}</b>
                  </td>
                  <td>{p.spiceLabel}</td>
                  <td>
                    <span className={`badge ${contentBadge(p.status)}`}>
                      <span className="dotc" />
                      {p.statusLabel}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${p.active ? "b-green" : "b-red"}`} title={p.website.live ? "Shown on the Public Website" : `Not on the Public Website: ${p.website.reason}`}>
                      <span className="dotc" />
                      {p.active ? "Active" : "Deactivated"}
                    </span>
                  </td>
                  <td>
                    {p.featured || p.bestseller || p.gallery.length > 0 ? (
                      <div className="row wrap" style={{ gap: 4 }}>
                        {p.featured && <span className="chip on">Featured</span>}
                        {p.bestseller && <span className="chip on">Bestseller</span>}
                        {p.gallery.length > 0 && <span className="chip">{p.gallery.length} img</span>}
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {p.stock.tracked ? (
                      p.stock.low ? (
                        <span className="badge b-amber">Low · {p.stock.qty}</span>
                      ) : (
                        <span className="badge b-green">{p.stock.qty}</span>
                      )
                    ) : (
                      <span className="muted xs">Not tracked</span>
                    )}
                  </td>
                  <td>
                    <div className="row" style={{ gap: 6, justifyContent: "flex-end", flexWrap: "nowrap" }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditor(p);
                        }}
                      >
                        <Icon name="edit" size="sm" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs btn-icon"
                        title={p.active ? "Deactivate: hide from the Public Website" : "Activate: show on the Public Website"}
                        aria-label={p.active ? `Deactivate ${p.name}` : `Activate ${p.name}`}
                        data-action={p.active ? "deactivate" : "activate"}
                        onClick={(e) => {
                          e.stopPropagation();
                          askToggle(p);
                        }}
                      >
                        <Icon name={p.active ? "ban" : "check"} size="sm" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs btn-icon danger"
                        title={canDelete ? "Delete permanently" : "Only the Super Admin can delete products"}
                        aria-label={`Delete ${p.name} permanently`}
                        data-action="delete"
                        disabled={!canDelete}
                        onClick={(e) => {
                          e.stopPropagation();
                          askDelete(p);
                        }}
                      >
                        <Icon name="trash" size="sm" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {rows.length} {rows.length === 1 ? "product" : "products"}
            {rows.length !== data.total ? ` of ${data.total}` : ""}
          </span>
          <div className="pager">
            <button type="button" aria-label="Previous page" disabled={current <= 1} onClick={() => setPage(current - 1)}>
              <Icon name="chevL" size="sm" />
            </button>
            {pagerNumbers(current, pages).map((n) =>
              n < 0 ? (
                <span key={n} className="muted">
                  …
                </span>
              ) : (
                <button type="button" key={n} className={n === current ? "on" : ""} onClick={() => setPage(n)}>
                  {n}
                </button>
              ),
            )}
            <button type="button" aria-label="Next page" disabled={current >= pages} onClick={() => setPage(current + 1)}>
              <Icon name="chevR" size="sm" />
            </button>
          </div>
        </div>
      </div>

      {editing && (
        <ProductEditor
          product={editing === "new" ? null : editing}
          options={options}
          frozenRangeEnabled={data.frozenRangeEnabled}
          storefrontUrl={storefrontUrl}
          onClose={() => setEditing(null)}
          onSaved={async (saved, created) => {
            setEditing(null);
            toast(created ? `Product created — ${saved.name}` : `Saved — ${saved.name}`);
            await reload(filters);
          }}
        />
      )}
      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={runConfirm} />}
    </>
  );
}

/** Page numbers to show: first, last, and the current page with its neighbours (negative numbers are gaps). */
function pagerNumbers(current: number, pages: number): number[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const keep = new Set([1, pages, current - 1, current, current + 1].filter((n) => n >= 1 && n <= pages));
  const out: number[] = [];
  let prev = 0;
  for (const n of [...keep].sort((a, b) => a - b)) {
    if (n - prev > 1) out.push(-n);
    out.push(n);
    prev = n;
  }
  return out;
}
