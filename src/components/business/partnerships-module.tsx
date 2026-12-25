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
  type Filters,
  PARTNER_TYPES,
  type PartnerEnquiry,
  PROPOSAL_TYPES,
  STATUSES,
  STATUS_LABEL,
  type Status,
  checksDone,
  filterPartnerships,
  isOpen,
  locationText,
  pageOf,
  partnershipKpis,
  partnershipsCsv,
  repeatCount,
  statusCounts,
  websiteHref,
  websiteLabel,
  withCheck,
  withFollowUp,
  withNote,
  withStatus,
} from "@/lib/partnerships";

const PAGE = NAV_ITEMS.find((i) => i.slug === "partnerships");

/**
 * Partnerships: proposals from other businesses and organisations, tracked from first contact to an outcome.
 * Runs on demo data for now (see lib/partnerships.ts). Changes are kept in this page's state only.
 * `canManage` mirrors the backend rule: view-only roles see everything but cannot change anything.
 */
export function PartnershipsModule({ initial, today, canManage }: { initial: PartnerEnquiry[]; today: string; canManage: boolean }) {
  const { toast, userName } = useShell();
  const [items, setItems] = useState(initial);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [openId, setOpenId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const filtered = useMemo(() => filterPartnerships(items, filters), [items, filters]);
  const page = useMemo(() => pageOf(filtered, filters.page), [filtered, filters.page]);
  const counts = useMemo(() => statusCounts(items, filters), [items, filters]);
  const kpis = useMemo(() => partnershipKpis(items, today), [items, today]);
  const current = openId === null ? null : (items.find((e) => e.id === openId) ?? null);
  const filtering = filters.q.trim() !== "" || filters.status !== "all" || filters.partnerType !== "all" || filters.proposal !== "all" || filters.review !== "all";

  const by = userName || "Staff";
  const change = (id: number, fn: (e: PartnerEnquiry, at: string) => PartnerEnquiry) => setItems((list) => list.map((e) => (e.id === id ? fn(e, new Date().toISOString()) : e)));

  // The screens only mirror what the backend will enforce: a view-only role never reaches these, and this guard stops them even if one is called.
  const changeStatus = (e: PartnerEnquiry, status: Status) => {
    if (!canManage || status === e.status) return;
    const apply = () => {
      change(e.id, (x, at) => withStatus(x, status, by, at));
      toast(`${e.ref} marked ${STATUS_LABEL[status]}`);
    };
    if (status === "declined") {
      setConfirm({
        title: "Stop taking this forward?",
        body: (
          <>
            <b>{e.organisation}</b> will be marked as not taking forward and will drop out of the open enquiries. You can reopen it later by changing the status.
          </>
        ),
        okLabel: "Not taking forward",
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
    saveCsv("curry-crafted-partnership-enquiries-demo.csv", partnershipsCsv(filtered));
    toast(`CSV exported (${filtered.length} ${filtered.length === 1 ? "row" : "rows"}, demo data)`);
  };

  const tabs: { value: Filters["status"]; label: string }[] = [{ value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s.value, label: s.label }))];

  return (
    <>
      <PageHead title={PAGE?.title ?? "Partnerships"} sub={PAGE?.sub}>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={filtered.length === 0}>
          <Icon name="dl" size="sm" />
          Export CSV
        </button>
      </PageHead>

      <DemoStrip />

      <div className="kpi-grid mb16" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <div className="kpi">
          <div className="lbl">New proposals</div>
          <div className="val">{kpis.fresh}</div>
          <div className="sub">not yet looked at</div>
        </div>
        <div className="kpi">
          <div className="lbl">Being reviewed</div>
          <div className="val">{kpis.reviewing}</div>
          <div className="sub">under review or waiting for details</div>
        </div>
        <div className="kpi">
          <div className="lbl">In discussion</div>
          <div className="val">{kpis.talks}</div>
          <div className="sub">talking with the applicant</div>
        </div>
        <div className="kpi">
          <div className="lbl">Taken forward</div>
          <div className="val">{kpis.forward}</div>
          <div className="sub">moved to the next step</div>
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
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search organisation, contact, town…" aria-label="Search partnership enquiries" />
          </div>
          <select className="select" aria-label="Partner type" value={filters.partnerType} onChange={(e) => set({ partnerType: e.target.value as Filters["partnerType"] })}>
            <option value="all">Any partner type</option>
            {PARTNER_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Proposal type" value={filters.proposal} onChange={(e) => set({ proposal: e.target.value as Filters["proposal"] })}>
            <option value="all">Any proposal</option>
            {PROPOSAL_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Review progress" value={filters.review} onChange={(e) => set({ review: e.target.value as Filters["review"] })}>
            <option value="all">Any review progress</option>
            <option value="none">No checks done yet</option>
            <option value="partial">Some checks done</option>
            <option value="complete">All checks done</option>
          </select>
          <select className="select" aria-label="Sort by" value={filters.sort} onChange={(e) => set({ sort: e.target.value as Filters["sort"] })}>
            <option value="newest">Newest first</option>
            <option value="followup">Follow-up soonest</option>
            <option value="name">Organisation A to Z</option>
            <option value="review">Most checks done first</option>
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
                <th style={{ minWidth: 200 }}>Organisation</th>
                <th style={{ minWidth: 210 }}>Proposal</th>
                <th>Based in</th>
                <th>Hoped-for start</th>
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
                        <Icon name="link" size="lg" />
                      </span>
                      <h4>No partnership enquiries</h4>
                      <p>{filtering ? "No enquiry matches these filters. Try clearing one." : "Proposals from other businesses and organisations appear here."}</p>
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
                const repeats = repeatCount(items, e);
                const done = checksDone(e.checks);
                return (
                  <tr className="rowlink" key={e.id} onClick={() => setOpenId(e.id)}>
                    <td>
                      <div className="td-strong">{e.organisation}</div>
                      <div className="muted xs" style={{ whiteSpace: "nowrap" }}>
                        {e.partnerType} · {e.ref}
                      </div>
                      {repeats > 0 && (
                        <span className="badge b-amber" style={{ marginTop: 4 }} data-repeat={repeats} title="This organisation has sent another enquiry">
                          Enquired before
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="sm td-strong" style={{ fontWeight: 600 }}>
                        {e.proposalType}
                      </div>
                      <div className="muted xs" style={{ maxWidth: 230, overflowWrap: "anywhere" }}>
                        {e.summary}
                      </div>
                    </td>
                    <td>
                      <div className="sm">
                        {e.town}
                      </div>
                      {e.postcode && <div className="muted xs">{e.postcode}</div>}
                    </td>
                    <td className="sm">{e.timing}</td>
                    <td>
                      <StatusBadge status={STATUS_LABEL[e.status]} />
                      {e.status !== "declined" && (
                        <div className="muted xs" style={{ marginTop: 3, whiteSpace: "nowrap" }}>
                          {done} of {CHECKS.length} checked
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
                        aria-label={`View ${e.organisation} (${e.ref})`}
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
        <PartnershipDialog
          key={current.id}
          enquiry={current}
          earlier={items.filter((x) => x.id !== current.id && repeatCount([x, current], current) > 0)}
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

function PartnershipDialog({
  enquiry: e,
  earlier,
  today,
  canManage,
  onClose,
  onStatus,
  onFollowUp,
  onCheck,
  onNote,
}: {
  enquiry: PartnerEnquiry;
  /** Other enquiries from the same organisation. */
  earlier: PartnerEnquiry[];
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
  const done = checksDone(e.checks);
  const closed = e.status === "declined";
  const link = websiteHref(e.website);
  return (
    <Modal
      wide
      title={`${e.organisation} · ${e.ref}`}
      onClose={onClose}
      footer={
        <>
          {canManage && (
            <a className="btn btn-primary" href={mailtoHref(e.email, `Your partnership enquiry (${e.ref}) with Curry Crafted`)}>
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
        <span className="badge b-gray">{e.partnerType}</span>
        {earlier.length > 0 && <span className="badge b-amber">Enquired before</span>}
        {open && fstate === "overdue" && <span className="badge b-red">Follow-up overdue</span>}
        {open && fstate === "today" && <span className="badge b-amber">Follow-up today</span>}
        <span className="muted xs">Received {stamp(e.receivedAt)}</span>
      </div>

      <div className="kpi-grid mb16" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <div className="kpi">
          <div className="lbl">Proposal</div>
          <div className="val" style={{ fontSize: 20 }}>
            {e.proposalType}
          </div>
          <div className="sub">{e.timing.toLowerCase()}</div>
        </div>
        <div className="kpi">
          <div className="lbl">Organisation</div>
          <div className="val" style={{ fontSize: 20 }}>
            {e.partnerType}
          </div>
          <div className="sub">{locationText(e)}</div>
        </div>
        <div className="kpi">
          <div className="lbl">Review checks</div>
          <div className="val" style={{ fontSize: 20 }}>
            {done} of {CHECKS.length}
          </div>
          <div className="sub">done by staff so far</div>
        </div>
      </div>

      {earlier.length > 0 && (
        <div className="info-strip mb16" role="note" data-testid="repeat-note">
          <Icon name="alert" size="sm" />
          <span>
            <b>This organisation has enquired before:</b> {earlier.map((x) => `${x.ref} (${STATUS_LABEL[x.status]}, ${x.receivedAt.slice(0, 10) === today ? "today" : dayLabel(x.receivedAt.slice(0, 10))})`).join(", ")}.
          </span>
        </div>
      )}

      {canManage ? (
        <>
          <div className="sect-label">Manage this enquiry</div>
          <div className="form-grid">
            <div className="field" style={{ minWidth: 0 }}>
              <label className="label" htmlFor="ps-status">
                Status
              </label>
              <select id="ps-status" className="select" style={{ width: "100%", minWidth: 0 }} value={e.status} onChange={(ev) => onStatus(ev.target.value as Status)}>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <FollowUpField key={`${e.id}-${e.followUpOn ?? "none"}`} id="ps-follow" value={e.followUpOn} today={today} disabled={!open} onSave={onFollowUp} />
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
        Review checks ({done} of {CHECKS.length})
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
        Ticking a box only records that the check was done. It does not approve the proposal or commit Curry Crafted to anything.
      </p>

      <div className="two-col">
        <div>
          <div className="sect-label">Contact</div>
          <dl className="detail-list">
            <dt>Name</dt>
            <dd>{e.contactName}</dd>
            <dt>Role</dt>
            <dd>{e.jobTitle || "Not given"}</dd>
            <dt>Email</dt>
            <dd>
              <a href={mailtoHref(e.email, `Your partnership enquiry (${e.ref}) with Curry Crafted`)}>{e.email}</a>
            </dd>
            <dt>Phone</dt>
            <dd>
              <a href={telHref(e.phone)}>{e.phone}</a>
            </dd>
          </dl>
        </div>
        <div>
          <div className="sect-label">Organisation</div>
          <dl className="detail-list">
            <dt>Website</dt>
            <dd>
              {link ? (
                <a href={link} target="_blank" rel="noopener noreferrer" style={{ overflowWrap: "anywhere" }}>
                  {websiteLabel(e.website)}
                </a>
              ) : (
                <span style={{ overflowWrap: "anywhere" }}>{websiteLabel(e.website) || "Not given"}</span>
              )}
            </dd>
            <dt>Based in</dt>
            <dd>{locationText(e)}</dd>
            <dt>Reach</dt>
            <dd>
              {e.reach ? (
                <>
                  {e.reach}
                  <div className="muted xs">As they describe it. Not checked.</div>
                </>
              ) : (
                "Not given"
              )}
            </dd>
          </dl>
        </div>
      </div>

      <div className="sect-label">What they are proposing</div>
      <dl className="detail-list">
        <dt>Type</dt>
        <dd>{e.proposalType}</dd>
        <dt>Their idea</dt>
        <dd>{e.summary}</dd>
        <dt>Hoped-for start</dt>
        <dd>{e.timing}</dd>
      </dl>
      <p className="hint" style={{ marginTop: 0 }}>
        This is the applicant's own suggestion. It is not something Curry Crafted has offered or agreed to.
      </p>

      <div className="sect-label">Their message</div>
      <p style={{ margin: 0, padding: "12px 14px", background: "var(--cream)", border: "1px solid var(--line2)", borderRadius: 11, fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{e.message}</p>

      <NotesAndActivity entries={e.activity} onAddNote={onNote} canAdd={canManage} />
    </Modal>
  );
}
