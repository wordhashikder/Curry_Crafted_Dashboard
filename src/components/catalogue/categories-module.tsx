"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, Modal, PageHead } from "@/components/common/modal";
import { Icon } from "@/components/icons";
import { type ConfirmRequest, ConfirmDialog } from "@/components/products/confirm-dialog";
import { type Category, type CategoryForm, categoryErrors, catalogueApi, type CategoryList, firstError } from "@/lib/catalogue";
import { NAV_ITEMS } from "@/lib/nav";

const PAGE = NAV_ITEMS.find((i) => i.slug === "categories");

/** Categories: add, rename, re-order, hide or delete the catalogue categories that products belong to. */
export function CategoriesModule({ initial }: { initial: CategoryList }) {
  const { toast } = useShell();
  const [data, setData] = useState(initial);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const first = useRef(true);
  const req = useRef(0);

  const reload = useCallback(async (term: string) => {
    const id = ++req.current;
    setLoading(true);
    const res = await catalogueApi.categories(term);
    if (id !== req.current) return;
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      setLoadError(null);
    } else setLoadError(res.data.error ?? "The categories couldn't be loaded.");
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => reload(q), 250);
    return () => clearTimeout(t);
  }, [q, reload]);

  const toggle = async (c: Category, active: boolean) => {
    const res = await catalogueApi.setCategoryActive(c.id, active);
    toast(res.ok ? `${c.name} ${active ? "is available for new products" : "is hidden from new products"}` : (res.data.error ?? "That change couldn't be saved."));
    await reload(q);
  };

  const askDelete = (c: Category) =>
    setConfirm({
      title: `Delete ${c.name}?`,
      body: <>This removes the category for good. It is only possible while no product uses it.</>,
      okLabel: "Delete category",
      danger: true,
      run: async () => {
        setBusy(true);
        const res = await catalogueApi.deleteCategory(c.id);
        setBusy(false);
        setConfirm(null);
        toast(res.ok ? `${c.name} deleted` : (res.data.error ?? "That category couldn't be deleted."));
        await reload(q);
      },
    });

  return (
    <>
      <PageHead title={PAGE?.title ?? "Categories"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size="sm" />
          New category
        </button>
      </PageHead>

      <div className="info-strip mb16">
        <Icon name="alert" size="sm" />
        <span>
          Products use these categories. Renaming or re-ordering never detaches a product. A hidden category stays on its products but can&apos;t be chosen for new ones. The website&apos;s menu categories are set in the storefront and are not changed here.
        </span>
      </div>

      <div className="card">
        <div className="filters">
          <div className="search-mini">
            <Icon name="search" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search categories…" aria-label="Search categories" />
          </div>
        </div>
        {loadError && <LoadError message={loadError} onRetry={() => reload(q)} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table" style={{ minWidth: 760, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Category</th>
                <th>Description</th>
                <th>Products</th>
                <th>Display order</th>
                <th>Status</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.categories.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="folder" size="lg" />
                      </span>
                      <h4>{q ? "No categories match" : "No categories yet"}</h4>
                      <p>{q ? "Try a different search." : "Add your first category."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.categories.map((c) => (
                <tr key={c.id}>
                  <td className="td-strong">{c.name}</td>
                  <td className="muted sm" style={{ maxWidth: 360 }}>{c.description || "—"}</td>
                  <td>
                    <span className="badge b-forest">{c.liveProducts} live</span>
                    {c.products > c.liveProducts && <div className="muted xs">{c.products} in total</div>}
                  </td>
                  <td className="muted sm">{c.displayOrder}</td>
                  <td>
                    <label className="switch green" style={{ margin: 0 }}>
                      <input type="checkbox" role="switch" checked={c.active} aria-label={`${c.name} is available for new products`} onChange={(e) => toggle(c, e.target.checked)} />
                      <span className="track" />
                    </label>
                    <span className={`badge ${c.active ? "b-green" : "b-gray"}`} style={{ marginLeft: 8 }}>
                      {c.active ? "Active" : "Hidden"}
                    </span>
                  </td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setEditing(c)}>
                        <Icon name="edit" size="sm" />
                        Edit
                      </button>
                      <button type="button" className="btn btn-ghost btn-icon danger" aria-label={`Delete ${c.name}`} title={c.products ? "Move its products to another category first" : "Delete"} disabled={c.products > 0} onClick={() => askDelete(c)}>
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
            {data.categories.length} of {data.total} {data.total === 1 ? "category" : "categories"}
          </span>
        </div>
      </div>

      {editing && (
        <CategoryEditor
          category={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async (name, created) => {
            setEditing(null);
            toast(created ? `${name} added` : `${name} saved`);
            await reload(q);
          }}
        />
      )}
      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}

function CategoryEditor({ category, onClose, onSaved }: { category: Category | null; onClose: () => void; onSaved: (name: string, created: boolean) => void | Promise<void> }) {
  const [form, setForm] = useState<CategoryForm>({ name: category?.name ?? "", description: category?.description ?? "", displayOrder: String(category?.displayOrder ?? "") });
  const [errors, setErrors] = useState<Partial<Record<keyof CategoryForm, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const formId = "category-form";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local = categoryErrors({ ...form, displayOrder: form.displayOrder.trim() === "" && !category ? "0" : form.displayOrder });
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    setSaving(true);
    setFormError(null);
    const body = { name: form.name.trim(), description: form.description.trim(), displayOrder: Number(form.displayOrder.trim() === "" ? "0" : form.displayOrder) };
    const res = category ? await catalogueApi.updateCategory(category.id, body) : await catalogueApi.createCategory(body);
    setSaving(false);
    if (res.ok) {
      await onSaved(body.name, !category);
      return;
    }
    const fields = (res.data as { fields?: Record<string, string> }).fields;
    if (fields) setErrors(fields);
    setFormError(firstError(res.data as { error?: string; fields?: Record<string, string> }));
  };

  return (
    <Modal
      title={category ? `Edit ${category.name}` : "New category"}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : category ? "Save category" : "Add category"}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        {formError && (
          <div className="warn-strip mb16" role="alert">
            <Icon name="alert" size="sm" />
            <span>{formError}</span>
          </div>
        )}
        <div className="field">
          <label className="label" htmlFor="cat-name">Category name</label>
          <input id="cat-name" className={`input ${errors.name ? "invalid" : ""}`} value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </div>
        <div className="field">
          <label className="label" htmlFor="cat-desc">Description</label>
          <textarea id="cat-desc" className={`input ${errors.description ? "invalid" : ""}`} rows={3} maxLength={300} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          {errors.description && <span className="field-error">{errors.description}</span>}
        </div>
        <div className="field" style={{ maxWidth: 200 }}>
          <label className="label" htmlFor="cat-order">Display order</label>
          <input id="cat-order" className={`input ${errors.displayOrder ? "invalid" : ""}`} inputMode="numeric" value={form.displayOrder} placeholder="Next" onChange={(e) => setForm({ ...form, displayOrder: e.target.value })} />
          {errors.displayOrder ? <span className="field-error">{errors.displayOrder}</span> : <span className="hint">Lower numbers come first.</span>}
        </div>
      </form>
    </Modal>
  );
}
