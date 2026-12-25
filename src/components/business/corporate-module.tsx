"use client";

import { useMemo, useState } from "react";
import { useShell } from "@/components/admin-shell";
import { Modal, PageHead, Pager } from "@/components/common/modal";
import { DemoStrip, FollowUpCell, FollowUpField, NotesAndActivity } from "@/components/enquiries/enquiry-parts";
import { Icon } from "@/components/icons";
import { ConfirmDialog, type ConfirmRequest } from "@/components/products/confirm-dialog";
import { StatusBadge } from "@/components/status-badge";
import {
  type CorporateEnquiry,
  DEFAULT_FILTERS,
  FREQUENCIES,
  FREQUENCY_LABEL,
  FULFILMENT,
  type Filters,
  QUOTE_BADGE,
  QUOTE_LABEL,
  SIZE_BANDS,
  STATUSES,
  STATUS_LABEL,
  type Status,
  corporateCsv,
  corporateKpis,
  filterCorporate,
  headcountText,
  isOpen,
  nextSteps,
  pageOf,
  quoteLate,
  quoteNote,
  quoteStage,
  statusCounts,
  withFollowUp,
  withNote,
  withStatus,
} from "@/lib/corporate";
import { dayLabel, stamp } from "@/lib/download";
import { followUpState, followUpText, mailtoHref, saveCsv, telHref } from "@/lib/enquiries";
import { NAV_ITEMS } from "@/lib/nav";

const PAGE = NAV_ITEMS.find((i) => i.slug === "corporate-catering");

/**
 * Corporate Catering: enquiries from companies that want food for their teams, tracked through to a quotation.
 * Runs on demo data for now (see lib/corporate.ts). Changes are kept in this page's state only.
 * `canManage` mirrors the backend rule: view-only roles see everything but cannot change anything.
 */
export function CorporateModule({ initial, today, canManage }: { initial: CorporateEnquiry[]; today: string; canManage: boolean }) {
  const { toast, userName } = useShell();
  const [items, setItems] = useState(initial);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [openId, setOpenId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const filtered = useMemo(() => filterCorporate(items, filters, today), [items, filters, today]);
  const page = useMemo(() => pageOf(filtered, filters.page), [filtered, filters.page]);
  const counts = useMemo(() => statusCounts(items, filters, today), [items, filters, today]);
  const kpis = useMemo(() => corporateKpis(items, today), [items, today]);
  const current = openId === null ? null : (items.find((e) => e.id === openId) ?? null);
  const filtering = filters.q.trim() !== "" || filters.status !== "all" || filters.frequency !== "all" || filters.size !== "all" || filters.followUp !== "all";

  const by = userName || "Staff";
  const change = (id: number, fn: (e: CorporateEnquiry, at: string) => CorporateEnquiry) => setItems((list) => list.map((e) => (e.id === id ? fn(e, new Date().toISOString()) : e)));

  // The screens only mirror what the backend will enforce: a view-only role never reaches these, and this guard stops them even if one is called.
  const changeStatus = (e: CorporateEnquiry, status: Status) => {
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
            <b>{e.company}</b> will be marked as declined and will drop out of the open enquiries. You can reopen it later by changing the status.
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
    saveCsv("curry-crafted-corporate-catering-enquiries-demo.csv", corporateCsv(filtered));
    toast(`CSV exported (${filtered.length} ${filtered.length === 1 ? "row" : "rows"}, demo data)`);
  };

  const tabs: { value: Filters["status"]; label: string }[] = [{ value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s.value, label: s.label }))];

  return (
    <>
      <PageHead title={PAGE?.title ?? "Corporate Catering"} sub={PAGE?.sub}>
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
          <div className="lbl">Quotations to prepare</div>
          <div className="val">{kpis.toPrepare}</div>
          <div className="sub">under review or waiting for details</div>
        </div>
        <div className="kpi">
          <div className="lbl">Ready to send</div>
          <div className="val">{kpis.readyToSend}</div>
          <div className="sub">prepared, not sent yet</div>
        </div>
        <div className="kpi">
          <div className="lbl">Awaiting reply</div>
          <div className="val">{kpis.awaitingReply}</div>
          <div className="sub">quotation sent</div>
        </div>
        <div className="kpi">
          <div className="lbl">Follow-ups due</div>
          <div className="val" style={kpis.followUpsDue > 0 ? { color: "var(--red)" } : undefined}>
            {kpis.followUpsDue}
          </div>
          <div className="sub">today or overdue</div>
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
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search company, contact, email, town…" aria-label="Search corporate enquiries" />
          </div>
          <select className="select" aria-label="Frequency" value={filters.frequency} onChange={(e) => set({ frequency: e.target.value as Filters["frequency"] })}>
            <option value="all">Any frequency</option>
            {FREQUENCIES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Group size" value={filters.size} onChange={(e) => set({ size: e.target.value as Filters["size"] })}>
            <option value="all">Any group size</option>
            {SIZE_BANDS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
            <option value="unknown">Number not given</option>
          </select>
          <select className="select" aria-label="Follow-up" value={filters.followUp} onChange={(e) => set({ followUp: e.target.value as Filters["followUp"] })}>
            <option value="all">Any follow-up</option>
            <option value="due">Follow-up due or overdue</option>
            <option value="none">No follow-up set</option>
          </select>
          <select className="select" aria-label="Sort by" value={filters.sort} onChange={(e) => set({ sort: e.target.value as Filters["sort"] })}>
            <option value="newest">Newest first</option>
            <option value="followup">Follow-up soonest</option>
            <option value="largest">Largest group first</option>
          </select>
          {filtering && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
              Clear filters
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table className="table" style={{ minWidth: 1000 }}>
            <thead>
              <tr>
                <th style={{ minWidth: 200 }}>Company</th>
                <th>People</th>
                <th>Frequency</th>
                <th>Quotation</th>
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
                        <Icon name="cloche" size="lg" />
                      </span>
                      <h4>No corporate catering enquiries</h4>
                      <p>{filtering ? "No enquiry matches these filters. Try clearing one." : "Enquiries from companies that want food for their teams appear here."}</p>
                      {filtering && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
                          Clear filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {page.rows.map((e) => {
                const stage = quoteStage(e);
                const note = quoteNote(e);
                const late = quoteLate(e, today);
                return (
                  <tr className="rowlink" key={e.id} onClick={() => setOpenId(e.id)}>
                    <td>
                      <div className="td-strong">{e.company}</div>
                      <div className="muted xs" style={{ whiteSpace: "nowrap" }}>
                        {e.contactName} · {e.ref}
                      </div>
                    </td>
                    <td>
                      {e.headcount === null ? (
                        <span className="muted sm">Not given</span>
                      ) : (
                        <>
                          <span className="td-strong">{e.headcount.toLocaleString("en-GB")}</span> <span className="muted xs">people</span>
                        </>
                      )}
                    </td>
                    <td>
                      <div className="sm">{FREQUENCY_LABEL[e.frequency]}</div>
                      {e.firstNeededOn && <div className="muted xs" style={{ whiteSpace: "nowrap" }}>from {dayLabel(e.firstNeededOn)}</div>}
                    </td>
                    <td>
                      {stage === "none" ? <span className="muted sm">—</span> : <span className={`badge ${QUOTE_BADGE[stage]}`}>{QUOTE_LABEL[stage]}</span>}
                      {note && (
                        <div className="xs" style={{ whiteSpace: "nowrap", marginTop: 3, color: late ? "var(--red)" : undefined, fontWeight: late ? 700 : undefined }} data-late={late ? "true" : undefined}>
                          {late ? `Late · ${note}` : <span className="muted">{note}</span>}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={STATUS_LABEL[e.status]} />
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <FollowUpCell date={e.followUpOn} today={today} closed={!isOpen(e.status)} />
                    </td>
                    <td className="sm" style={{ whiteSpace: "nowrap" }}>
                      {dayLabel(e.receivedAt.slice(0, 10))}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        aria-label={`View ${e.company}`}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setOpenId(e.id);
                        }}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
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
        <CorporateDialog
          key={current.id}
          enquiry={current}
          today={today}
          canManage={canManage}
          onClose={() => setOpenId(null)}
          onStatus={(s) => changeStatus(current, s)}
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

function CorporateDialog({
  enquiry: e,
  today,
  canManage,
  onClose,
  onStatus,
  onFollowUp,
  onNote,
}: {
  enquiry: CorporateEnquiry;
  today: string;
  canManage: boolean;
  onClose: () => void;
  onStatus: (s: Status) => void;
  onFollowUp: (d: string | null) => void;
  onNote: (n: string) => void;
}) {
  const open = isOpen(e.status);
  const state = followUpState(e.followUpOn, today);
  const stage = quoteStage(e);
  const note = quoteNote(e);
  const late = quoteLate(e, today);
  const steps = nextSteps(e.status);
  const quoteLine = stage === "none" ? "No quotation was sent" : stage === "sent" ? note || "Sent" : `${QUOTE_LABEL[stage]}${note ? ` · ${note}` : ""}`;
  return (
    <Modal
      wide
      title={`${e.company} · ${e.ref}`}
      onClose={onClose}
      footer={
        <>
          {canManage && (
            <a className="btn btn-primary" href={mailtoHref(e.email, `Your corporate catering enquiry (${e.ref}) with Curry Crafted`)}>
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
        {stage !== "none" && <span className={`badge ${QUOTE_BADGE[stage]}`}>Quotation: {QUOTE_LABEL[stage]}</span>}
        {late && <span className="badge b-red">Quotation late</span>}
        {open && state === "overdue" && <span className="badge b-red">Follow-up overdue</span>}
        {open && state === "today" && <span className="badge b-amber">Follow-up today</span>}
        <span className="muted xs">Received {stamp(e.receivedAt)}</span>
      </div>

      {canManage ? (
        <>
          <div className="sect-label">Manage this enquiry</div>
          <div className="form-grid">
            <div className="field" style={{ minWidth: 0 }}>
              <label className="label" htmlFor="cc-status">
                Status
              </label>
              <select id="cc-status" className="select" style={{ width: "100%", minWidth: 0 }} value={e.status} onChange={(ev) => onStatus(ev.target.value as Status)}>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <FollowUpField key={`${e.id}-${e.followUpOn ?? "none"}`} id="cc-follow" value={e.followUpOn} today={today} disabled={!open} onSave={onFollowUp} />
          </div>
          <div className="field" style={{ minWidth: 0 }}>
            <span className="label">Quotation</span>
            <div className="row wrap" style={{ gap: 10 }}>
              <span className="sm" data-testid="quote-line">
                {quoteLine}
              </span>
              {steps.map((s, i) => (
                <button key={s.to} type="button" className={`btn btn-sm ${i === 0 && s.to !== "declined" ? "btn-primary" : "btn-ghost"}`} onClick={() => onStatus(s.to)}>
                  {s.label}
                </button>
              ))}
            </div>
            <span className="hint">The quotation itself is prepared and sent outside this page. Here you only record where it has got to. No amounts are stored.</span>
          </div>
        </>
      ) : (
        <>
          <div className="sect-label">Status &amp; quotation</div>
          <dl className="detail-list">
            <dt>Status</dt>
            <dd>{STATUS_LABEL[e.status]}</dd>
            <dt>Quotation</dt>
            <dd>{quoteLine}</dd>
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
          <div className="sect-label">Company</div>
          <dl className="detail-list">
            <dt>Name</dt>
            <dd>{e.company}</dd>
            <dt>Sector</dt>
            <dd>{e.sector}</dd>
            <dt>Location</dt>
            <dd>
              {e.town}, {e.postcode}
            </dd>
          </dl>
        </div>
        <div>
          <div className="sect-label">Contact</div>
          <dl className="detail-list">
            <dt>Name</dt>
            <dd>{e.contactName}</dd>
            <dt>Job title</dt>
            <dd>{e.jobTitle || "—"}</dd>
            <dt>Email</dt>
            <dd>
              <a href={mailtoHref(e.email, `Your corporate catering enquiry (${e.ref}) with Curry Crafted`)}>{e.email}</a>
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
        <dt>People</dt>
        <dd>{headcountText(e)}</dd>
        <dt>Frequency</dt>
        <dd>{FREQUENCY_LABEL[e.frequency]}</dd>
        <dt>First order wanted</dt>
        <dd>{e.firstNeededOn ? dayLabel(e.firstNeededOn) : "Not given"}</dd>
        <dt>Quotation needed by</dt>
        <dd>{e.quoteNeededBy ? dayLabel(e.quoteNeededBy) : "Not given"}</dd>
        <dt>Delivery or collection</dt>
        <dd>{FULFILMENT[e.fulfilment]}</dd>
        <dt>Dietary needs</dt>
        <dd>
          {e.dietary.length === 0 ? (
            "None mentioned"
          ) : (
            <span className="row wrap" style={{ gap: 6 }}>
              {e.dietary.map((d) => (
                <span key={d} className="chip">
                  {d}
                </span>
              ))}
            </span>
          )}
        </dd>
      </dl>
      <div className="sect-label">Their message</div>
      <p style={{ margin: 0, padding: "12px 14px", background: "var(--cream)", border: "1px solid var(--line2)", borderRadius: 11, fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{e.message}</p>

      <NotesAndActivity entries={e.activity} onAddNote={onNote} canAdd={canManage} />
    </Modal>
  );
}
