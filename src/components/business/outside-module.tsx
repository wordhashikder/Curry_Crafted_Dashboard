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
  CHECKS,
  type CheckKey,
  DEFAULT_FILTERS,
  EVENT_TYPES,
  type Filters,
  GUEST_BANDS,
  type OutsideEnquiry,
  STATUSES,
  STATUS_LABEL,
  type Status,
  checksDone,
  dateNote,
  datePassed,
  filterOutside,
  guestsText,
  isOpen,
  outsideCsv,
  outsideKpis,
  pageOf,
  sameDateCount,
  statusCounts,
  timeText,
  withCheck,
  withFollowUp,
  withNote,
  withStatus,
} from "@/lib/outside";

const PAGE = NAV_ITEMS.find((i) => i.slug === "outside-catering");

/**
 * Outside Catering: enquiries for food at an event somewhere else, tracked from first contact to an accepted quotation.
 * Runs on demo data for now (see lib/outside.ts). Changes are kept in this page's state only.
 * `canManage` mirrors the backend rule: view-only roles see everything but cannot change anything.
 */
export function OutsideModule({ initial, today, canManage }: { initial: OutsideEnquiry[]; today: string; canManage: boolean }) {
  const { toast, userName } = useShell();
  const [items, setItems] = useState(initial);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [openId, setOpenId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const filtered = useMemo(() => filterOutside(items, filters, today), [items, filters, today]);
  const page = useMemo(() => pageOf(filtered, filters.page), [filtered, filters.page]);
  const counts = useMemo(() => statusCounts(items, filters, today), [items, filters, today]);
  const kpis = useMemo(() => outsideKpis(items, today), [items, today]);
  const current = openId === null ? null : (items.find((e) => e.id === openId) ?? null);
  const filtering = filters.q.trim() !== "" || filters.status !== "all" || filters.eventType !== "all" || filters.when !== "all" || filters.guests !== "all";

  const by = userName || "Staff";
  const change = (id: number, fn: (e: OutsideEnquiry, at: string) => OutsideEnquiry) => setItems((list) => list.map((e) => (e.id === id ? fn(e, new Date().toISOString()) : e)));

  // The screens only mirror what the backend will enforce: a view-only role never reaches these, and this guard stops them even if one is called.
  const changeStatus = (e: OutsideEnquiry, status: Status) => {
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
            <b>{e.eventName}</b> will be marked as declined and will drop out of the open enquiries. You can reopen it later by changing the status.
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
    saveCsv("curry-crafted-outside-catering-enquiries-demo.csv", outsideCsv(filtered));
    toast(`CSV exported (${filtered.length} ${filtered.length === 1 ? "row" : "rows"}, demo data)`);
  };

  const tabs: { value: Filters["status"]; label: string }[] = [{ value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s.value, label: s.label }))];

  return (
    <>
      <PageHead title={PAGE?.title ?? "Outside Catering"} sub={PAGE?.sub}>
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
          <div className="lbl">Being planned</div>
          <div className="val">{kpis.planning}</div>
          <div className="sub">under review or waiting for details</div>
        </div>
        <div className="kpi">
          <div className="lbl">Quotations out</div>
          <div className="val">{kpis.quotesOut}</div>
          <div className="sub">waiting for a reply</div>
        </div>
        <div className="kpi">
          <div className="lbl">Accepted events soon</div>
          <div className="val">{kpis.eventsSoon}</div>
          <div className="sub">in the next 30 days</div>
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
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search event, contact, venue, town…" aria-label="Search outside catering enquiries" />
          </div>
          <select className="select" aria-label="Event type" value={filters.eventType} onChange={(e) => set({ eventType: e.target.value as Filters["eventType"] })}>
            <option value="all">Any event type</option>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Event date" value={filters.when} onChange={(e) => set({ when: e.target.value as Filters["when"] })}>
            <option value="all">Any event date</option>
            <option value="next30">Next 30 days</option>
            <option value="later">More than 30 days away</option>
            <option value="past">Date has passed</option>
            <option value="unfixed">Date not fixed</option>
          </select>
          <select className="select" aria-label="Guest numbers" value={filters.guests} onChange={(e) => set({ guests: e.target.value as Filters["guests"] })}>
            <option value="all">Any number of guests</option>
            {GUEST_BANDS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
            <option value="unknown">Number not given</option>
          </select>
          <select className="select" aria-label="Sort by" value={filters.sort} onChange={(e) => set({ sort: e.target.value as Filters["sort"] })}>
            <option value="newest">Newest enquiry first</option>
            <option value="eventdate">Event date, soonest first</option>
            <option value="followup">Follow-up soonest</option>
            <option value="guests">Most guests first</option>
          </select>
          {filtering && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
              Clear filters
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table className="table" style={{ minWidth: 1040 }}>
            <thead>
              <tr>
                <th style={{ minWidth: 230 }}>Event</th>
                <th>Event date</th>
                <th>Guests</th>
                <th style={{ minWidth: 170 }}>Venue</th>
                <th>Status</th>
                <th>Follow-up</th>
                <th style={{ width: "1%" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {page.rows.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty">
                      <span className="em-ic">
                        <Icon name="cal" size="lg" />
                      </span>
                      <h4>No outside catering enquiries</h4>
                      <p>{filtering ? "No enquiry matches these filters. Try clearing one." : "Enquiries for food at an event appear here."}</p>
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
                const passed = datePassed(e, today);
                const clash = sameDateCount(items, e);
                const done = checksDone(e.checks);
                return (
                  <tr className="rowlink" key={e.id} onClick={() => setOpenId(e.id)}>
                    <td>
                      <div className="td-strong">{e.eventName}</div>
                      <div className="muted xs" style={{ whiteSpace: "nowrap" }}>
                        {e.eventType} · {e.ref}
                      </div>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {e.eventDate ? (
                        <>
                          <div className="td-strong">{dayLabel(e.eventDate)}</div>
                          <div className="xs" style={{ color: passed ? "var(--red)" : undefined, fontWeight: passed ? 700 : undefined }} data-passed={passed ? "true" : undefined}>
                            {passed ? `Date passed · ${dateNote(e, today)}` : <span className="muted">{dateNote(e, today)}</span>}
                          </div>
                          {clash > 0 && (
                            <span className="badge b-amber" style={{ marginTop: 4 }} data-clash={clash} title="Another enquiry has the same event date">
                              Same day as {clash === 1 ? "another" : `${clash} others`}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="muted sm">Date not fixed</span>
                      )}
                    </td>
                    <td>
                      {e.guests === null ? (
                        <span className="muted sm">Not given</span>
                      ) : (
                        <>
                          <span className="td-strong">{e.guests.toLocaleString("en-GB")}</span> <span className="muted xs">guests</span>
                        </>
                      )}
                      <div className="muted xs" style={{ whiteSpace: "nowrap" }}>
                        {e.dietary.length === 0 ? "No dietary needs listed" : `${e.dietary.length} dietary ${e.dietary.length === 1 ? "need" : "needs"}`}
                      </div>
                    </td>
                    <td>
                      <div className="sm">{e.venueName}</div>
                      <div className="muted xs" style={{ whiteSpace: "nowrap" }}>
                        {e.town} {e.postcode}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={STATUS_LABEL[e.status]} />
                      {e.status !== "declined" && (
                        <div className="muted xs" style={{ marginTop: 3, whiteSpace: "nowrap" }}>
                          {done} of {CHECKS.length} confirmed
                        </div>
                      )}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <FollowUpCell date={e.followUpOn} today={today} closed={!isOpen(e.status)} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        aria-label={`View ${e.eventName}`}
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
        <OutsideDialog
          key={current.id}
          enquiry={current}
          clash={sameDateCount(items, current)}
          today={today}
          canManage={canManage}
          onClose={() => setOpenId(null)}
          onStatus={(s) => changeStatus(current, s)}
          onFollowUp={(d) => {
            if (!canManage) return;
            change(current.id, (x, at) => withFollowUp(x, d, by, at));
            toast(d ? `Follow-up set for ${dayLabel(d)}` : "Follow-up cleared");
          }}
          onCheck={(k, v) => {
            if (!canManage) return;
            change(current.id, (x, at) => withCheck(x, k, v, by, at));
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

function OutsideDialog({
  enquiry: e,
  clash,
  today,
  canManage,
  onClose,
  onStatus,
  onFollowUp,
  onCheck,
  onNote,
}: {
  enquiry: OutsideEnquiry;
  clash: number;
  today: string;
  canManage: boolean;
  onClose: () => void;
  onStatus: (s: Status) => void;
  onFollowUp: (d: string | null) => void;
  onCheck: (k: CheckKey, v: boolean) => void;
  onNote: (n: string) => void;
}) {
  const open = isOpen(e.status);
  const fstate = followUpState(e.followUpOn, today);
  const passed = datePassed(e, today);
  const done = checksDone(e.checks);
  const closed = e.status === "declined";
  const when = e.eventDate ? `${dayLabel(e.eventDate)}${e.foodTime ? `, ${timeText(e.foodTime)}` : ""}` : "Not fixed yet";
  return (
    <Modal
      wide
      title={`${e.eventName} · ${e.ref}`}
      onClose={onClose}
      footer={
        <>
          {canManage && (
            <a className="btn btn-primary" href={mailtoHref(e.email, `Your event catering enquiry (${e.ref}) with Curry Crafted`)}>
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
        <span className="badge b-gray">{e.eventType}</span>
        {passed && <span className="badge b-red">Event date has passed</span>}
        {clash > 0 && <span className="badge b-amber">Same day as {clash === 1 ? "another enquiry" : `${clash} others`}</span>}
        {open && fstate === "overdue" && <span className="badge b-red">Follow-up overdue</span>}
        {open && fstate === "today" && <span className="badge b-amber">Follow-up today</span>}
        <span className="muted xs">Received {stamp(e.receivedAt)}</span>
      </div>

      <div className="kpi-grid mb16" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <div className="kpi">
          <div className="lbl">Event date</div>
          <div className="val" style={{ fontSize: 20 }}>
            {e.eventDate ? dayLabel(e.eventDate) : "Not fixed"}
          </div>
          <div className="sub">{[e.eventDate ? dateNote(e, today) : "", e.foodTime ? timeText(e.foodTime) : ""].filter(Boolean).join(" · ") || "no time given"}</div>
        </div>
        <div className="kpi">
          <div className="lbl">Guests</div>
          <div className="val" style={{ fontSize: 20 }}>
            {e.guests === null ? "Not given" : e.guests.toLocaleString("en-GB")}
          </div>
          <div className="sub">{e.dietary.length === 0 ? "no dietary needs listed" : `${e.dietary.length} dietary ${e.dietary.length === 1 ? "need" : "needs"}`}</div>
        </div>
        <div className="kpi">
          <div className="lbl">Venue</div>
          <div className="val" style={{ fontSize: 20 }}>
            {e.venueName}
          </div>
          <div className="sub">
            {e.venueType} · {e.town} {e.postcode}
          </div>
        </div>
      </div>

      {canManage ? (
        <>
          <div className="sect-label">Manage this enquiry</div>
          <div className="form-grid">
            <div className="field" style={{ minWidth: 0 }}>
              <label className="label" htmlFor="oc-status">
                Status
              </label>
              <select id="oc-status" className="select" style={{ width: "100%", minWidth: 0 }} value={e.status} onChange={(ev) => onStatus(ev.target.value as Status)}>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <FollowUpField key={`${e.id}-${e.followUpOn ?? "none"}`} id="oc-follow" value={e.followUpOn} today={today} disabled={!open} onSave={onFollowUp} />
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

      <div className="sect-label">
        Details confirmed with the client ({done} of {CHECKS.length})
      </div>
      <ul style={{ listStyle: "none", margin: "0 0 6px", padding: 0, display: "grid", gap: 8 }} data-testid="checklist">
        {CHECKS.map((c) => (
          <li key={c.key}>
            {canManage ? (
              <label className="row" style={{ gap: 10, cursor: closed ? "default" : "pointer", fontSize: 13 }}>
                <input type="checkbox" checked={e.checks[c.key]} disabled={closed} onChange={(ev) => onCheck(c.key, ev.target.checked)} />
                <span>{c.label}</span>
              </label>
            ) : (
              <span className="row" style={{ gap: 10, fontSize: 13 }}>
                <span className={`badge ${e.checks[c.key] ? "b-green" : "b-gray"}`}>{e.checks[c.key] ? "Done" : "Not yet"}</span>
                <span>{c.label}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="hint" style={{ marginTop: 0, marginBottom: 14 }}>
        Ticking a box only records that it was confirmed with the client. It does not commit Curry Crafted to anything.
      </p>

      <div className="two-col">
        <div>
          <div className="sect-label">Contact</div>
          <dl className="detail-list">
            <dt>Name</dt>
            <dd>{e.contactName}</dd>
            <dt>Email</dt>
            <dd>
              <a href={mailtoHref(e.email, `Your event catering enquiry (${e.ref}) with Curry Crafted`)}>{e.email}</a>
            </dd>
            <dt>Phone</dt>
            <dd>
              <a href={telHref(e.phone)}>{e.phone}</a>
            </dd>
          </dl>
        </div>
        <div>
          <div className="sect-label">Event</div>
          <dl className="detail-list">
            <dt>When</dt>
            <dd>{when}</dd>
            <dt>Guests</dt>
            <dd>{guestsText(e)}</dd>
            <dt>Venue type</dt>
            <dd>{e.venueType}</dd>
          </dl>
        </div>
      </div>

      <div className="sect-label">What they have asked for</div>
      <dl className="detail-list">
        <dt>Services requested</dt>
        <dd>
          {e.services.length === 0 ? (
            "None chosen yet"
          ) : (
            <span className="row wrap" style={{ gap: 6 }}>
              {e.services.map((s) => (
                <span key={s} className="chip">
                  {s}
                </span>
              ))}
            </span>
          )}
        </dd>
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
      <p className="hint" style={{ marginTop: 0 }}>
        These are the enquirer's requests. Whether each one can be provided is decided when the quotation is prepared.
      </p>

      <div className="sect-label">Their message</div>
      <p style={{ margin: 0, padding: "12px 14px", background: "var(--cream)", border: "1px solid var(--line2)", borderRadius: 11, fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{e.message}</p>

      <NotesAndActivity entries={e.activity} onAddNote={onNote} canAdd={canManage} />
    </Modal>
  );
}
