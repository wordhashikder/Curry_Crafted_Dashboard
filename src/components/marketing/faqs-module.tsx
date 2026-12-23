"use client";

import { useCallback, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { LoadError, Modal, PageHead, Pager } from "@/components/common/modal";
import { RichTextEditor } from "@/components/common/rich-text-editor";
import { useRemoteList } from "@/components/common/use-list";
import { Icon } from "@/components/icons";
import { ConfirmDialog, type ConfirmRequest } from "@/components/products/confirm-dialog";
import { stamp } from "@/lib/download";
import { type Faq, type FaqDraft, type FaqList, marketingApi } from "@/lib/marketing";
import { NAV_ITEMS } from "@/lib/nav";
import { failure } from "@/lib/ui";

const PAGE = NAV_ITEMS.find((i) => i.slug === "cms-faqs");
type Filters = { q: string; status: string; category: string; page: number };

/** FAQs: extra questions shown on the website's FAQ page under "More questions". Only published items appear there. */
export function FaqsModule({ initial }: { initial: FaqList }) {
  const { toast } = useShell();
  const [filters, setFilters] = useState<Filters>({ q: "", status: "all", category: "all", page: 1 });
  const load = useCallback((f: Filters) => marketingApi.faqs(f.q, f.status, f.category, f.page), []);
  const { data, loading, error, reload } = useRemoteList(initial, load, filters, setFilters, "The FAQs couldn't be loaded.");
  const [editing, setEditing] = useState<Faq | "new" | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState<number | null>(null);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const reorderable = !filters.q && filters.status === "all" && filters.category === "all";

  const publish = async (f: Faq, active: boolean) => {
    setWorking(f.id);
    const res = await marketingApi.setFaqActive(f.id, active);
    setWorking(null);
    toast(res.ok ? (active ? "FAQ published on the website" : "FAQ hidden from the website") : (res.data.error ?? "That change couldn't be saved."));
    await reload();
  };

  const move = async (f: Faq, direction: "up" | "down") => {
    setWorking(f.id);
    const res = await marketingApi.moveFaq(f.id, direction);
    setWorking(null);
    if (!res.ok) toast(res.data.error ?? "That couldn't be moved.");
    await reload();
  };

  const askDelete = (f: Faq) =>
    setConfirm({
      title: "Delete this FAQ?",
      body: (
        <>
          “{f.question}” will be removed from the website and from this list. This can't be undone. To keep it for later, hide it instead.
        </>
      ),
      okLabel: "Delete FAQ",
      danger: true,
      run: async () => {
        setBusy(true);
        const res = await marketingApi.deleteFaq(f.id);
        setBusy(false);
        setConfirm(null);
        toast(res.ok ? "FAQ deleted" : (res.data.error ?? "That FAQ couldn't be deleted."));
        await reload();
      },
    });

  const tabs = [
    { value: "all", label: `All (${data.counts.all})` },
    { value: "published", label: `Published (${data.counts.published})` },
    { value: "hidden", label: `Hidden (${data.counts.hidden})` },
  ];

  return (
    <>
      <PageHead title={PAGE?.title ?? "FAQs"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size="sm" />
          New FAQ
        </button>
      </PageHead>

      <div className="info-strip mb16">
        <Icon name="help" size="sm" />
        <span>
          Published items appear on the website's FAQ page in a “More questions” section, in the order shown here. The website's built-in questions (delivery, frozen food, allergens and so on) are not changed by this list.
        </span>
      </div>

      <div className="card">
        <div className="filters">
          <div className="row wrap" style={{ gap: 6 }} role="tablist" aria-label="Publication status">
            {tabs.map((t) => (
              <button key={t.value} type="button" role="tab" aria-selected={filters.status === t.value} className={`chip ${filters.status === t.value ? "on" : ""}`} onClick={() => set({ status: t.value })}>
                {t.label}
              </button>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          {data.categories.length > 0 && (
            <select className="select" aria-label="Category" value={filters.category} onChange={(e) => set({ category: e.target.value })}>
              <option value="all">All categories</option>
              {data.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search questions and answers…" aria-label="Search FAQs" />
          </div>
        </div>
        {error && <LoadError message={error} onRetry={reload} />}
        <div className="table-wrap" aria-busy={loading}>
          <table className="table" style={{ minWidth: 860, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th style={{ width: 70 }}>Order</th>
                <th>Question</th>
                <th>Category</th>
                <th>Updated</th>
                <th>Published</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.faqs.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="help" size="lg" />
                      </span>
                      <h4>No FAQs</h4>
                      <p>{filters.q || filters.status !== "all" || filters.category !== "all" ? "Try a different search." : "Add a question and publish it to show it on the website."}</p>
                    </div>
                  </td>
                </tr>
              )}
              {data.faqs.map((f, i) => (
                <tr key={f.id}>
                  <td>
                    <div className="row" style={{ gap: 2 }}>
                      <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Move “${f.question}” up`} disabled={!reorderable || working === f.id || (i === 0 && data.page === 1)} onClick={() => move(f, "up")}>
                        <Icon name="up" size="sm" />
                      </button>
                      <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Move “${f.question}” down`} disabled={!reorderable || working === f.id || (i === data.faqs.length - 1 && data.page === data.pages)} onClick={() => move(f, "down")}>
                        <Icon name="down" size="sm" />
                      </button>
                    </div>
                  </td>
                  <td>
                    <div className="td-strong">{f.question}</div>
                    <div className="muted xs faq-answer">{f.answer}</div>
                  </td>
                  <td>{f.category ? <span className="badge b-gray">{f.category}</span> : "—"}</td>
                  <td className="muted sm">{stamp(f.updatedAt)}</td>
                  <td>
                    <label className="switch green" style={{ margin: 0, opacity: working === f.id ? 0.5 : 1 }}>
                      <input type="checkbox" role="switch" checked={f.active} disabled={working === f.id} aria-label={`“${f.question}” is published`} onChange={(e) => publish(f, e.target.checked)} />
                      <span className="track" />
                    </label>
                  </td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setEditing(f)}>
                        Edit
                      </button>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => askDelete(f)}>
                        Delete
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
            {data.total} {data.total === 1 ? "FAQ" : "FAQs"}
            {!reorderable && " · clear the search and filters to change the order"}
          </span>
          <Pager page={data.page} pages={data.pages} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </div>
      </div>

      {editing && (
        <FaqEditor
          faq={editing === "new" ? null : editing}
          categories={data.categories}
          onClose={() => setEditing(null)}
          onSaved={async (created) => {
            setEditing(null);
            toast(created ? "FAQ added" : "FAQ saved");
            await reload();
          }}
        />
      )}
      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}

function FaqEditor({ faq, categories, onClose, onSaved }: { faq: Faq | null; categories: string[]; onClose: () => void; onSaved: (created: boolean) => void | Promise<void> }) {
  const [form, setForm] = useState<FaqDraft>({ question: faq?.question ?? "", answer: faq?.answer ?? "", category: faq?.category ?? "", active: faq?.active ?? true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (form.question.trim().length < 5) local.question = "Write the question (at least 5 characters).";
    if (form.answer.trim().length < 5) local.answer = "Write the answer (at least 5 characters).";
    setErrors(local);
    if (Object.keys(local).length) return;
    setSaving(true);
    setFormError(null);
    const body = { ...form, question: form.question.trim(), answer: form.answer.trim(), category: form.category.trim() };
    const res = faq ? await marketingApi.updateFaq(faq.id, body) : await marketingApi.createFaq(body);
    setSaving(false);
    if (res.ok) {
      await onSaved(!faq);
      return;
    }
    const f = failure(res.data);
    setErrors(f.fields);
    setFormError(f.message);
  };

  return (
    <Modal
      title={faq ? "Edit FAQ" : "New FAQ"}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="faq-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : faq ? "Save FAQ" : "Add FAQ"}
          </button>
        </>
      }
    >
      <form id="faq-form" onSubmit={submit} noValidate>
        {formError && (
          <div className="warn-strip mb16" role="alert">
            <Icon name="alert" size="sm" />
            <span>{formError}</span>
          </div>
        )}
        <div className="field">
          <label className="label" htmlFor="faq-q">
            Question
          </label>
          <input id="faq-q" className={`input ${errors.question ? "invalid" : ""}`} value={form.question} maxLength={200} onChange={(e) => setForm({ ...form, question: e.target.value })} />
          {errors.question && <span className="field-error">{errors.question}</span>}
        </div>
        <div className="field">
          <label className="label" htmlFor="faq-a">
            Answer
          </label>
          <RichTextEditor id="faq-a" value={form.answer} onChange={(md) => setForm((f) => ({ ...f, answer: md }))} minHeight={140} invalid={Boolean(errors.answer)} maxLength={3000} label="Answer" features={["bold", "italic", "bullet", "ordered", "link"]} />
          {errors.answer ? <span className="field-error">{errors.answer}</span> : <span className="hint">Format with the toolbar. Use Preview to see how it reads on the website.</span>}
        </div>
        <div className="form-grid">
          <div className="field">
            <label className="label" htmlFor="faq-cat">
              Category
            </label>
            <input id="faq-cat" className={`input ${errors.category ? "invalid" : ""}`} list="faq-categories" value={form.category} maxLength={60} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="For example Catering" />
            <datalist id="faq-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            {errors.category && <span className="field-error">{errors.category}</span>}
          </div>
          <div className="field">
            <span className="label">Visibility</span>
            <label className="row" style={{ gap: 10 }}>
              <span className="switch green" style={{ margin: 0 }}>
                <input type="checkbox" role="switch" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} aria-label="Published on the website" />
                <span className="track" />
              </span>
              <span>{form.active ? "Published on the website" : "Hidden (draft)"}</span>
            </label>
          </div>
        </div>
      </form>
    </Modal>
  );
}
