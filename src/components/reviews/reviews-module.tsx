"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { type ConfirmRequest, ConfirmDialog } from "@/components/products/confirm-dialog";
import { Icon } from "@/components/icons";
import { NAV_ITEMS } from "@/lib/nav";
import {
  type AdminReview,
  NO_FILTERS,
  type ReviewFilters,
  type ReviewList,
  type ReviewStatus,
  reviewDate,
  reviewsApi,
  STATUS_BADGE,
  STATUS_LABEL,
  type StatusFilter,
  stars,
} from "@/lib/reviews";

const PAGE = NAV_ITEMS.find((i) => i.slug === "reviews");
const TABS: StatusFilter[] = ["pending", "approved", "rejected", "all"];
const TAB_LABEL: Record<StatusFilter, string> = { pending: "Pending", approved: "Approved", rejected: "Rejected", all: "All" };

type Props = { initial: ReviewList; canSwitch: boolean };

/** Reviews: moderate what customers wrote after an order, and decide when the homepage section appears. */
export function ReviewsModule({ initial, canSwitch }: Props) {
  const { toast } = useShell();
  const [data, setData] = useState<ReviewList>(initial);
  const [filters, setFilters] = useState<ReviewFilters>(NO_FILTERS);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [switching, setSwitching] = useState(false);
  const firstLoad = useRef(true);
  const requestId = useRef(0);

  const reload = useCallback(async (f: ReviewFilters) => {
    const id = ++requestId.current;
    setLoading(true);
    const res = await reviewsApi.list(f);
    if (id !== requestId.current) return; // a newer request has started
    setLoading(false);
    if (res.ok) {
      setData(res.data);
      setLoadError(null);
      if (res.data.page !== f.page) setFilters((cur) => ({ ...cur, page: res.data.page }));
    } else {
      setLoadError(res.data.error ?? "The reviews couldn't be loaded.");
    }
  }, []);

  // Typing is debounced; tabs and pages apply at once.
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    const t = setTimeout(() => reload(filters), filters.q ? 250 : 0);
    return () => clearTimeout(t);
  }, [filters, reload]);

  const change = (id: number, status: ReviewStatus, done: string) => async () => {
    setBusy(true);
    const res = await reviewsApi.setStatus(id, status);
    setBusy(false);
    setConfirm(null);
    if (res.ok) {
      toast(done);
    } else {
      toast(res.data.error ?? "That change couldn't be saved.");
    }
    await reload(filters);
  };

  const ask = (r: AdminReview, status: ReviewStatus) => {
    const quoted = r.headline ? `“${r.headline}”` : `the ${r.rating}-star review`;
    if (status === "approved") {
      setConfirm({
        title: "Approve this review?",
        body: (
          <>
            {quoted} from {r.shownAs} will be eligible to appear on the website. It is only shown while the homepage reviews switch is ON.
          </>
        ),
        okLabel: "Approve review",
        danger: false,
        run: change(r.id, "approved", "Review approved"),
      });
    } else if (status === "rejected") {
      setConfirm({
        title: "Reject this review?",
        body: <>{quoted} from {r.shownAs} will not be shown on the website. You can move it back to Pending at any time.</>,
        okLabel: "Reject review",
        danger: true,
        run: change(r.id, "rejected", "Review rejected"),
      });
    } else {
      setConfirm({
        title: "Move back to Pending?",
        body: <>{quoted} from {r.shownAs} will be taken off the website and wait for a decision again.</>,
        okLabel: "Move to Pending",
        danger: false,
        run: change(r.id, "pending", "Review moved back to Pending"),
      });
    }
  };

  const setHomepage = async (next: boolean) => {
    setSwitching(true);
    const previous = data.homepage;
    setData((d) => ({ ...d, homepage: { ...d.homepage, enabled: next } }));
    const res = await reviewsApi.setHomepage(next);
    setSwitching(false);
    if (res.ok) {
      setData((d) => ({ ...d, homepage: res.data.homepage }));
      toast(next ? "Homepage reviews ON: approved reviews now appear on the website" : "Homepage reviews OFF: the section is hidden from the website");
    } else {
      setData((d) => ({ ...d, homepage: previous }));
      toast(res.data.error ?? "The switch couldn't be saved.");
    }
  };

  const on = data.homepage.enabled;
  const approved = data.counts.approved;
  const countFor = (t: StatusFilter) => (t === "all" ? data.counts.pending + data.counts.approved + data.counts.rejected : data.counts[t]);

  return (
    <>
      <div className="page-head">
        <div>
          <h2 className="page-title">{PAGE?.title ?? "Reviews"}</h2>
          <p className="page-sub">{PAGE?.sub}</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row wrap" style={{ padding: 16, gap: 16, alignItems: "center" }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div className="td-strong" id="homepage-reviews-title">
              Show “What Our Customers Say” on the website homepage
            </div>
            <p className="muted sm" id="homepage-reviews-status" style={{ margin: "4px 0 0" }}>
              {on
                ? `ON — the homepage shows your approved reviews (${approved} approved so far). Switch it off at any time to hide the section.`
                : "OFF — the section is hidden from every visitor. Customers can still write reviews after an order; approve the genuine ones here, then switch this on."}
              {on && approved === 0 ? " No review is approved yet, so visitors see a friendly invitation to leave one." : ""}
            </p>
            {!canSwitch && <p className="muted xs" style={{ margin: "4px 0 0" }}>Only the Super Admin can change this switch.</p>}
          </div>
          <span className={`badge ${on ? "b-green" : "b-amber"}`}>{on ? "Visible" : "Hidden"}</span>
          <label className="switch green" style={{ margin: 0, opacity: !canSwitch || switching ? 0.6 : 1, cursor: !canSwitch || switching ? "not-allowed" : "pointer" }}>
            <input
              type="checkbox"
              role="switch"
              checked={on}
              disabled={!canSwitch || switching}
              aria-labelledby="homepage-reviews-title"
              aria-describedby="homepage-reviews-status"
              onChange={(e) => setHomepage(e.target.checked)}
            />
            <span className="track" />
          </label>
        </div>
      </div>

      <div className="card">
        <div className="filters">
          <div className="row wrap" style={{ gap: 6 }} role="tablist" aria-label="Review status">
            {TABS.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={filters.status === t} className={`chip ${filters.status === t ? "on" : ""}`} onClick={() => setFilters({ ...filters, status: t, page: 1 })}>
                {TAB_LABEL[t]} ({countFor(t)})
              </button>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })} placeholder="Search review, customer or order…" aria-label="Search reviews" />
          </div>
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
          <table className="table" style={{ minWidth: 900, opacity: loading ? 0.6 : 1 }}>
            <thead>
              <tr>
                <th>Rating</th>
                <th>Review</th>
                <th>Customer</th>
                <th>Order</th>
                <th>Date</th>
                <th>Status</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.reviews.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="star" size="lg" />
                      </span>
                      <h4>{data.total === 0 && !filters.q && filters.status === "pending" ? "No reviews waiting" : "No reviews to show"}</h4>
                      <p>
                        {filters.q
                          ? "Try a different search."
                          : "Customers can review an order once it has been paid. New reviews appear here for you to approve or reject."}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
              {data.reviews.map((r) => (
                <tr key={r.id}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <span style={{ color: "#B8893B", letterSpacing: 1 }} role="img" aria-label={`${r.rating} out of 5 stars`}>
                      {stars(r.rating)}
                    </span>
                  </td>
                  <td style={{ maxWidth: 380 }}>
                    {r.headline && <div className="td-strong">{r.headline}</div>}
                    {r.reflections ? <div className="muted sm" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.reflections}</div> : !r.headline && <span className="muted sm">Star rating only</span>}
                  </td>
                  <td>
                    <div>{r.customerName}</div>
                    <div className="muted xs">Shown as “{r.shownAs}”</div>
                  </td>
                  <td className="muted sm">{r.orderReference}</td>
                  <td className="muted sm" style={{ whiteSpace: "nowrap" }}>{reviewDate(r.createdAt)}</td>
                  <td>
                    <span className={`badge ${STATUS_BADGE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                    {r.moderatedBy && (
                      <div className="muted xs">
                        {r.moderatedBy}, {reviewDate(r.moderatedAt)}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                      {r.status !== "approved" && (
                        <button type="button" className="btn btn-primary btn-xs" onClick={() => ask(r, "approved")}>
                          <Icon name="check" size="sm" />
                          Approve
                        </button>
                      )}
                      {r.status !== "rejected" && (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => ask(r, "rejected")}>
                          <Icon name="x" size="sm" />
                          Reject
                        </button>
                      )}
                      {r.status !== "pending" && (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => ask(r, "pending")}>
                          <Icon name="undo" size="sm" />
                          Undo
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="tfoot">
          <span className="muted sm">
            {data.total} {data.total === 1 ? "review" : "reviews"}
          </span>
          {data.pages > 1 && (
            <div className="pager">
              <button type="button" aria-label="Previous page" disabled={data.page <= 1} onClick={() => setFilters({ ...filters, page: data.page - 1 })}>
                <Icon name="chevL" size="sm" />
              </button>
              <span className="muted sm" style={{ padding: "0 8px" }}>
                Page {data.page} of {data.pages}
              </span>
              <button type="button" aria-label="Next page" disabled={data.page >= data.pages} onClick={() => setFilters({ ...filters, page: data.page + 1 })}>
                <Icon name="chevR" size="sm" />
              </button>
            </div>
          )}
        </div>
      </div>

      {confirm && <ConfirmDialog request={confirm} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}
