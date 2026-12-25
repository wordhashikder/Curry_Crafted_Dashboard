"use client";

import { useMemo, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { Modal, PageHead, Pager } from "@/components/common/modal";
import { DemoStrip, FollowUpCell, FollowUpField, NotesAndActivity } from "@/components/enquiries/enquiry-parts";
import { Icon } from "@/components/icons";
import { ConfirmDialog, type ConfirmRequest } from "@/components/products/confirm-dialog";
import { StatusBadge } from "@/components/status-badge";
import { dayLabel, stamp } from "@/lib/download";
import { followUpState, followUpText, mailtoHref, saveCsv, telHref } from "@/lib/enquiries";
import { NAV_ITEMS } from "@/lib/nav";
import {
  BUSINESS_TYPES,
  DEFAULT_FILTERS,
  type Filters,
  SAMPLE_BADGE,
  SAMPLE_LABEL,
  SAMPLE_STATES,
  type SampleState,
  STATUSES,
  STATUS_LABEL,
  type Status,
  type WholesaleEnquiry,
  filterWholesale,
  isOpen,
  pageOf,
  quantityText,
  statusCounts,
  withFollowUp,
  withNote,
  withSample,
  withStatus,
  wholesaleCsv,
  wholesaleKpis,
} from "@/lib/wholesale";

const PAGE = NAV_ITEMS.find((i) => i.slug === "wholesale");
const SAMPLE_FILTER_LABEL: Record<SampleState, string> = { none: "No sample requested", requested: "Samples to send", sent: "Samples sent", feedback: "Feedback received" };

/**
 * Wholesale & Trade: enquiries from restaurants, farm shops, delicatessens and retailers.
 * Runs on demo data for now (see lib/wholesale.ts). Changes are kept in this page's state only.
 */
export function WholesaleModule({ initial, today, canManage }: { initial: WholesaleEnquiry[]; today: string; canManage: boolean }) {
  const { toast, userName } = useShell();
  const [items, setItems] = useState(initial);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [openId, setOpenId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const filtered = useMemo(() => filterWholesale(items, filters, today), [items, filters, today]);
  const page = useMemo(() => pageOf(filtered, filters.page), [filtered, filters.page]);
  const counts = useMemo(() => statusCounts(items, filters, today), [items, filters, today]);
  const kpis = useMemo(() => wholesaleKpis(items, today), [items, today]);
  const current = openId === null ? null : (items.find((e) => e.id === openId) ?? null);
  const filtering = filters.q.trim() !== "" || filters.status !== "all" || filters.type !== "all" || filters.sample !== "all" || filters.followUp !== "all";

  const by = userName || "Staff";
  const change = (id: number, fn: (e: WholesaleEnquiry, at: string) => WholesaleEnquiry) => setItems((list) => list.map((e) => (e.id === id ? fn(e, new Date().toISOString()) : e)));

  // The screens only mirror what the backend will enforce: a view-only role never reaches these, and this guard stops them even if one is called.
  const changeStatus = (e: WholesaleEnquiry, status: Status) => {
    if (!canManage || status === e.status) return;
    const apply = () => {
      change(e.id, (x, at) => withStatus(x, status, by, at));
      toast(`${e.ref} marked ${STATUS_LABEL[status]}`);
    };
    if (status === "declined") {
      setConfirm({
        title: "Decline this enquiry?",
        body: (
          <>
            <b>{e.business}</b> will be marked as declined and will drop out of the open enquiries. You can reopen it later by changing the status.
          </>
        ),
        okLabel: "Decline enquiry",
        danger: true,
        run: async () => {
          apply();
          setConfirm(null);
        },
      });
      return;
    }
    apply();
  };

  const exportCsv = () => {
    saveCsv("curry-crafted-wholesale-enquiries-demo.csv", wholesaleCsv(filtered));
    toast(`CSV exported (${filtered.length} ${filtered.length === 1 ? "row" : "rows"}, demo data)`);
  };

  const tabs: { value: Filters["status"]; label: string }[] = [{ value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s.value, label: s.label }))];

  return (
    <>
      <PageHead title={PAGE?.title ?? "Wholesale & Trade"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={filtered.length === 0}>
          <Icon name="dl" size="sm" />
          Export CSV
        </button>
      </PageHead>

      <DemoStrip />

      <div className="kpi-grid mb16" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <div className="kpi">
          <div className="lbl">New enquiries</div>
          <div className="val">{kpis.fresh}</div>
          <div className="sub">not yet looked at</div>
        </div>
        <div className="kpi">
          <div className="lbl">In progress</div>
          <div className="val">{kpis.inProgress}</div>
          <div className="sub">under review, waiting or quoted</div>
        </div>
        <div className="kpi">
          <div className="lbl">Samples to send</div>
          <div className="val">{kpis.samplesToSend}</div>
          <div className="sub">requested, not sent yet</div>
        </div>
        <div className="kpi">
          <div className="lbl">Follow-ups due</div>
          <div className="val" style={kpis.followUpsDue > 0 ? { color: "var(--red)" } : undefined}>
            {kpis.followUpsDue}
          </div>
          <div className="sub">today or overdue</div>
        </div>
        <div className="kpi">
          <div className="lbl">Accepted</div>
          <div className="val">{kpis.accepted}</div>
          <div className="sub">ready for a trade account</div>
        </div>
      </div>

      <div className="card">
        <div className="filters">
          <div className="row wrap" style={{ gap: 6 }} role="tablist" aria-label="Enquiry status">
            {tabs.map((t) => (
              <button key={t.value} type="button" role="tab" aria-selected={filters.status === t.value} className={`chip ${filters.status === t.value ? "on" : ""}`} onClick={() => set({ status: t.value })}>
                {t.label} ({counts[t.value]})
              </button>
            ))}
          </div>
        </div>
        <div className="filters">
          <div className="search-mini">
            <Icon name="search" />
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search business, contact, email, town…" aria-label="Search wholesale enquiries" />
          </div>
          <select className="select" aria-label="Business type" value={filters.type} onChange={(e) => set({ type: e.target.value as Filters["type"] })}>
            <option value="all">All business types</option>
            {BUSINESS_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Samples" value={filters.sample} onChange={(e) => set({ sample: e.target.value as Filters["sample"] })}>
            <option value="all">All sample states</option>
            {SAMPLE_STATES.map((s) => (
              <option key={s.value} value={s.value}>
                {SAMPLE_FILTER_LABEL[s.value]}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Follow-up" value={filters.followUp} onChange={(e) => set({ followUp: e.target.value as Filters["followUp"] })}>
            <option value="all">Any follow-up</option>
            <option value="due">Follow-up due or overdue</option>
            <option value="none">No follow-up set</option>
          </select>
          <select className="select" aria-label="Sort by" value={filters.sort} onChange={(e) => set({ sort: e.target.value as Filters["sort"] })}>
            <option value="newest">Newest first</option>
            <option value="followup">Follow-up soonest</option>
          </select>
          {filtering && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
              Clear filters
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table className="table" style={{ minWidth: 980 }}>
            <thead>
              <tr>
                <th style={{ minWidth: 190 }}>Business</th>
                <th>Type &amp; location</th>
                <th>Est. quantity</th>
                <th>Samples</th>
                <th>Status</th>
                <th>Follow-up</th>
                <th>Received</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {page.rows.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="brief" size="lg" />
                      </span>
                      <h4>No wholesale enquiries</h4>
                      <p>{filtering ? "No enquiry matches these filters. Try clearing one." : "Enquiries from restaurants, farm shops, delicatessens and retailers appear here."}</p>
                      {filtering && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
                          Clear filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {page.rows.map((e) => (
                <tr className="rowlink" key={e.id} onClick={() => setOpenId(e.id)}>
                  <td>
                    <div className="td-strong">{e.business}</div>
                    <div className="muted xs" style={{ whiteSpace: "nowrap" }}>
                      {e.contactName} · {e.ref}
                    </div>
                  </td>
                  <td>
                    <div className="sm">{e.type}</div>
                    <div className="muted xs">
                      {e.town} {e.postcode}
                    </div>
                  </td>
                  <td>
                    {e.quantity === null ? (
                      <span className="muted sm">Not given</span>
                    ) : (
                      <>
                        <span className="td-strong">{e.quantity.toLocaleString("en-GB")}</span> <span className="muted xs">per {e.per}</span>
                      </>
                    )}
                  </td>
                  <td>{e.sample === "none" ? <span className="muted sm">—</span> : <span className={`badge ${SAMPLE_BADGE[e.sample]}`}>{SAMPLE_LABEL[e.sample]}</span>}</td>
                  <td>
                    <StatusBadge status={STATUS_LABEL[e.status]} />
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <FollowUpCell date={e.followUpOn} today={today} closed={!isOpen(e.status)} />
                  </td>
                  <td className="sm" style={{ whiteSpace: "nowrap" }}>{dayLabel(e.receivedAt.slice(0, 10))}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      aria-label={`View ${e.business}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setOpenId(e.id);
                      }}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tfoot">
          <span className="muted sm">
            {page.total} {page.total === 1 ? "enquiry" : "enquiries"}
          </span>
          <Pager page={page.page} pages={page.pages} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
        </div>
      </div>

      {current && (
        <WholesaleDialog
          key={current.id}
          enquiry={current}
          today={today}
          canManage={canManage}
          onClose={() => setOpenId(null)}
          onStatus={(s) => changeStatus(current, s)}
          onSample={(s) => {
            if (!canManage) return;
            change(current.id, (x, at) => withSample(x, s, by, at));
            toast(`Samples for ${current.ref}: ${SAMPLE_LABEL[s]}`);
          }}
          onFollowUp={(d) => {
            if (!canManage) return;
            change(current.id, (x, at) => withFollowUp(x, d, by, at));
            toast(d ? `Follow-up set for ${dayLabel(d)}` : "Follow-up cleared");
          }}
          onNote={(n) => {
            if (!canManage) return;
            change(current.id, (x, at) => withNote(x, n, by, at));
            toast("Note added");
          }}
        />
      )}
      {confirm && <ConfirmDialog request={confirm} busy={false} onCancel={() => setConfirm(null)} onConfirm={() => confirm.run()} />}
    </>
  );
}

function WholesaleDialog({
  enquiry: e,
  today,
  canManage,
  onClose,
  onStatus,
  onSample,
  onFollowUp,
  onNote,
}: {
  enquiry: WholesaleEnquiry;
  today: string;
  canManage: boolean;
  onClose: () => void;
  onStatus: (s: Status) => void;
  onSample: (s: SampleState) => void;
  onFollowUp: (d: string | null) => void;
  onNote: (n: string) => void;
}) {
  const open = isOpen(e.status);
  const state = followUpState(e.followUpOn, today);
  return (
    <Modal
      wide
      title={`${e.business} · ${e.ref}`}
      onClose={onClose}
      footer={
        <>
          {canManage && (
            <a className="btn btn-primary" href={mailtoHref(e.email, `Your wholesale enquiry (${e.ref}) with Curry Crafted`)}>
              <Icon name="mail" size="sm" />
              Reply by email
            </a>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 8, marginBottom: 14 }}>
        <StatusBadge status={STATUS_LABEL[e.status]} />
        {e.sample !== "none" && <span className={`badge ${SAMPLE_BADGE[e.sample]}`}>Samples: {SAMPLE_LABEL[e.sample]}</span>}
        {open && state === "overdue" && <span className="badge b-red">Follow-up overdue</span>}
        {open && state === "today" && <span className="badge b-amber">Follow-up today</span>}
        <span className="muted xs">Received {stamp(e.receivedAt)}</span>
      </div>

      {canManage ? (
        <>
        <div className="sect-label">Manage this enquiry</div>
        <div className="form-grid">
          <div className="field" style={{ minWidth: 0 }}>
            <label className="label" htmlFor="wh-status">
              Status
            </label>
            <select id="wh-status" className="select" style={{ width: "100%", minWidth: 0 }} value={e.status} onChange={(ev) => onStatus(ev.target.value as Status)}>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ minWidth: 0 }}>
            <label className="label" htmlFor="wh-sample">
              Samples
            </label>
            <select id="wh-sample" className="select" style={{ width: "100%", minWidth: 0 }} value={e.sample} onChange={(ev) => onSample(ev.target.value as SampleState)}>
              {SAMPLE_STATES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <FollowUpField key={`${e.id}-${e.followUpOn ?? "none"}`} id="wh-follow" value={e.followUpOn} today={today} disabled={!open} onSave={onFollowUp} />
        </div>

        </>
      ) : (
        <>
          <div className="sect-label">Status &amp; follow-up</div>
          <dl className="detail-list">
            <dt>Status</dt>
            <dd>{STATUS_LABEL[e.status]}</dd>
            <dt>Follow-up</dt>
            <dd>{open && e.followUpOn ? followUpText(e.followUpOn, today) : "—"}</dd>
          </dl>
          <p className="muted xs" style={{ marginTop: 0, marginBottom: 14 }}>
            Your role can view enquiries but not change them.
          </p>
        </>
      )}

      <div className="two-col">
        <div>
          <div className="sect-label">Business</div>
          <dl className="detail-list">
            <dt>Name</dt>
            <dd>{e.business}</dd>
            <dt>Type</dt>
            <dd>{e.type}</dd>
            <dt>Location</dt>
            <dd>
              {e.town}, {e.postcode}
            </dd>
            <dt>Website</dt>
            <dd>{e.website || "—"}</dd>
          </dl>
        </div>
        <div>
          <div className="sect-label">Contact</div>
          <dl className="detail-list">
            <dt>Name</dt>
            <dd>{e.contactName}</dd>
            <dt>Email</dt>
            <dd>
              <a href={mailtoHref(e.email, `Your wholesale enquiry (${e.ref}) with Curry Crafted`)}>{e.email}</a>
            </dd>
            <dt>Phone</dt>
            <dd>
              <a href={telHref(e.phone)}>{e.phone}</a>
            </dd>
          </dl>
        </div>
      </div>

      <div className="sect-label">What they are asking for</div>
      <dl className="detail-list">
        <dt>Est. quantity</dt>
        <dd>{quantityText(e)}</dd>
        <dt>Interested in</dt>
        <dd>
          <span className="row wrap" style={{ gap: 6 }}>
            {e.products.map((p) => (
              <span key={p} className="chip">
                {p}
              </span>
            ))}
          </span>
        </dd>
        <dt>Planning to start</dt>
        <dd>{e.planningToStart}</dd>
        <dt>Samples</dt>
        <dd>{e.sample === "none" ? "No sample requested" : SAMPLE_LABEL[e.sample]}</dd>
      </dl>
      <div className="sect-label">Their message</div>
      <p style={{ margin: 0, padding: "12px 14px", background: "var(--cream)", border: "1px solid var(--line2)", borderRadius: 11, fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{e.message}</p>

      <NotesAndActivity entries={e.activity} onAddNote={onNote} canAdd={canManage} />
    </Modal>
  );
}
