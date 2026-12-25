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
import { websiteHref, websiteLabel } from "@/lib/partnerships";
import {
  BUSINESS_TYPES,
  CHECKS,
  type CheckKey,
  DEFAULT_FILTERS,
  FREQUENCIES,
  type Filters,
  PACKAGING_NEEDS,
  QUANTITY_BANDS,
  STATUSES,
  STATUS_LABEL,
  type Status,
  type WhiteLabelEnquiry,
  checksDone,
  filterWhiteLabel,
  isOpen,
  locationText,
  missingDetails,
  pageOf,
  quantityText,
  statusCounts,
  whiteLabelCsv,
  whiteLabelKpis,
  withCheck,
  withFollowUp,
  withNote,
  withStatus,
} from "@/lib/whitelabel";

const PAGE = NAV_ITEMS.find((i) => i.slug === "white-label");

const chips = (items: string[], empty: string) =>
  items.length === 0 ? (
    empty
  ) : (
    <span className="row wrap" style={{ gap: 6 }}>
      {items.map((s) => (
        <span key={s} className="chip">
          {s}
        </span>
      ))}
    </span>
  );

/**
 * White-label: businesses that want food sold under their own brand, tracked from first contact to an outcome.
 * Runs on demo data for now (see lib/whitelabel.ts). Changes are kept in this page's state only.
 * `canManage` mirrors the backend rule: view-only roles see everything but cannot change anything.
 */
export function WhiteLabelModule({ initial, today, canManage }: { initial: WhiteLabelEnquiry[]; today: string; canManage: boolean }) {
  const { toast, userName } = useShell();
  const [items, setItems] = useState(initial);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [openId, setOpenId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const filtered = useMemo(() => filterWhiteLabel(items, filters), [items, filters]);
  const page = useMemo(() => pageOf(filtered, filters.page), [filtered, filters.page]);
  const counts = useMemo(() => statusCounts(items, filters), [items, filters]);
  const kpis = useMemo(() => whiteLabelKpis(items, today), [items, today]);
  const current = openId === null ? null : (items.find((e) => e.id === openId) ?? null);
  const filtering = filters.q.trim() !== "" || filters.status !== "all" || filters.businessType !== "all" || filters.packaging !== "all" || filters.frequency !== "all" || filters.quantity !== "all";

  const by = userName || "Staff";
  const change = (id: number, fn: (e: WhiteLabelEnquiry, at: string) => WhiteLabelEnquiry) => setItems((list) => list.map((e) => (e.id === id ? fn(e, new Date().toISOString()) : e)));

  // The screens only mirror what the backend will enforce: a view-only role never reaches these, and this guard stops them even if one is called.
  const changeStatus = (e: WhiteLabelEnquiry, status: Status) => {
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
            <b>{e.business}</b> will be marked as not taking forward and will drop out of the open enquiries. You can reopen it later by changing the status.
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
    saveCsv("curry-crafted-white-label-enquiries-demo.csv", whiteLabelCsv(filtered));
    toast(`CSV exported (${filtered.length} ${filtered.length === 1 ? "row" : "rows"}, demo data)`);
  };

  const tabs: { value: Filters["status"]; label: string }[] = [{ value: "all", label: "All" }, ...STATUSES.map((s) => ({ value: s.value, label: s.label }))];

  return (
    <>
      <PageHead title={PAGE?.title ?? "White-label Supply"} sub={PAGE?.sub}>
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
          <div className="lbl">Being reviewed</div>
          <div className="val">{kpis.reviewing}</div>
          <div className="sub">under review or waiting for details</div>
        </div>
        <div className="kpi">
          <div className="lbl">Details missing</div>
          <div className="val" style={kpis.missing > 0 ? { color: "var(--amber)" } : undefined}>
            {kpis.missing}
          </div>
          <div className="sub">no quantity, frequency, packaging or products yet</div>
        </div>
        <div className="kpi">
          <div className="lbl">Quotations out</div>
          <div className="val">{kpis.quotesOut}</div>
          <div className="sub">waiting for a reply</div>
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
            <input value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search business, contact, product, town…" aria-label="Search white-label enquiries" />
          </div>
          <select className="select" aria-label="Business type" value={filters.businessType} onChange={(e) => set({ businessType: e.target.value as Filters["businessType"] })}>
            <option value="all">Any business type</option>
            {BUSINESS_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Packaging" value={filters.packaging} onChange={(e) => set({ packaging: e.target.value as Filters["packaging"] })}>
            <option value="all">Any packaging</option>
            {PACKAGING_NEEDS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Supply frequency" value={filters.frequency} onChange={(e) => set({ frequency: e.target.value as Filters["frequency"] })}>
            <option value="all">Any supply frequency</option>
            {FREQUENCIES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select className="select" aria-label="Quantity" value={filters.quantity} onChange={(e) => set({ quantity: e.target.value as Filters["quantity"] })}>
            <option value="all">Any quantity</option>
            {QUANTITY_BANDS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
            <option value="unknown">Quantity not given</option>
          </select>
          <select className="select" aria-label="Sort by" value={filters.sort} onChange={(e) => set({ sort: e.target.value as Filters["sort"] })}>
            <option value="newest">Newest first</option>
            <option value="followup">Follow-up soonest</option>
            <option value="quantity">Largest quantity first</option>
            <option value="name">Business A to Z</option>
          </select>
          {filtering && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
              Clear filters
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table className="table" style={{ minWidth: 960 }}>
            <thead>
              <tr>
                <th style={{ minWidth: 190 }}>Business</th>
                <th style={{ minWidth: 180 }}>Products wanted</th>
                <th style={{ minWidth: 170 }}>Packaging</th>
                <th>Quantity &amp; supply</th>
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
                        <Icon name="tag" size="lg" />
                      </span>
                      <h4>No white-label enquiries</h4>
                      <p>{filtering ? "No enquiry matches these filters. Try clearing one." : "Enquiries from businesses that want food under their own brand appear here."}</p>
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
                const missing = missingDetails(e);
                const done = checksDone(e.checks);
                return (
                  <tr className="rowlink" key={e.id} onClick={() => setOpenId(e.id)}>
                    <td>
                      <div className="td-strong">{e.business}</div>
                      <div className="muted xs">
                        {e.businessType} <span style={{ whiteSpace: "nowrap" }}>· {e.ref}</span>
                      </div>
                      {missing.length > 0 && (
                        <span className="badge b-amber" style={{ marginTop: 4 }} data-missing={missing.length} title={`Not given yet: ${missing.join(", ").toLowerCase()}`}>
                          Details missing
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="sm td-strong" style={{ fontWeight: 600 }}>
                        {e.productRoute}
                      </div>
                      <div className="muted xs" style={{ maxWidth: 220, overflowWrap: "anywhere" }}>
                        {e.products.length === 0 ? "No products named yet" : e.products.join(", ")}
                      </div>
                    </td>
                    <td>
                      <div className="sm">{e.packaging}</div>
                      <div className="muted xs">{e.labelNeeds.length === 0 ? "No labelling listed" : `${e.labelNeeds.length} labelling ${e.labelNeeds.length === 1 ? "item" : "items"}`}</div>
                    </td>
                    <td>
                      {e.quantity === null ? (
                        <span className="muted sm">Quantity not given</span>
                      ) : (
                        <>
                          <span className="td-strong">{e.quantity.toLocaleString("en-GB")}</span> <span className="muted xs">portions</span>
                        </>
                      )}
                      <div className="muted xs" style={{ whiteSpace: "nowrap" }}>
                        {e.frequency === "Not sure yet" ? "Frequency not sure" : e.frequency}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={STATUS_LABEL[e.status]} />
                      {e.status !== "declined" && (
                        <div className="muted xs" style={{ marginTop: 3, whiteSpace: "nowrap" }}>
                          {done} of {CHECKS.length} reviewed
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
                        aria-label={`View ${e.business} (${e.ref})`}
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
        <WhiteLabelDialog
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

function WhiteLabelDialog({
  enquiry: e,
  today,
  canManage,
  onClose,
  onStatus,
  onFollowUp,
  onCheck,
  onNote,
}: {
  enquiry: WhiteLabelEnquiry;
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
  const missing = missingDetails(e);
  const link = websiteHref(e.website);
  return (
    <Modal
      wide
      title={`${e.business} · ${e.ref}`}
      onClose={onClose}
      footer={
        <>
          {canManage && (
            <a className="btn btn-primary" href={mailtoHref(e.email, `Your white-label enquiry (${e.ref}) with Curry Crafted`)}>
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
        <span className="badge b-gray">{e.businessType}</span>
        {missing.length > 0 && <span className="badge b-amber">Details missing</span>}
        {open && fstate === "overdue" && <span className="badge b-red">Follow-up overdue</span>}
        {open && fstate === "today" && <span className="badge b-amber">Follow-up today</span>}
        <span className="muted xs">Received {stamp(e.receivedAt)}</span>
      </div>

      <div className="kpi-grid mb16" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <div className="kpi">
          <div className="lbl">Estimated quantity</div>
          <div className="val" style={{ fontSize: 20 }}>
            {e.quantity === null ? "Not given" : e.quantity.toLocaleString("en-GB")}
          </div>
          <div className="sub">{e.quantity === null ? "they did not say how much" : "portions each time, as they estimate"}</div>
        </div>
        <div className="kpi">
          <div className="lbl">Supply frequency</div>
          <div className="val" style={{ fontSize: 20 }}>
            {e.frequency}
          </div>
          <div className="sub">{e.start.toLowerCase()}</div>
        </div>
        <div className="kpi">
          <div className="lbl">Packaging</div>
          <div className="val" style={{ fontSize: 20 }}>
            {e.packaging}
          </div>
          <div className="sub">{e.labelNeeds.length === 0 ? "no labelling listed" : `${e.labelNeeds.length} labelling ${e.labelNeeds.length === 1 ? "item" : "items"} wanted`}</div>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="info-strip mb16" role="note" data-testid="missing-note">
          <Icon name="alert" size="sm" />
          <span>
            <b>Still to find out:</b> {missing.join(", ").toLowerCase()}. The applicant has not given {missing.length === 1 ? "this" : "these"} yet.
          </span>
        </div>
      )}

      {canManage ? (
        <>
          <div className="sect-label">Manage this enquiry</div>
          <div className="form-grid">
            <div className="field" style={{ minWidth: 0 }}>
              <label className="label" htmlFor="wl-status">
                Status
              </label>
              <select id="wl-status" className="select" style={{ width: "100%", minWidth: 0 }} value={e.status} onChange={(ev) => onStatus(ev.target.value as Status)}>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <FollowUpField key={`${e.id}-${e.followUpOn ?? "none"}`} id="wl-follow" value={e.followUpOn} today={today} disabled={!open} onSave={onFollowUp} />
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
        Requirements reviewed ({done} of {CHECKS.length})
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
        Ticking a box only records that it was reviewed. It does not approve anything or commit Curry Crafted to anything.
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
              <a href={mailtoHref(e.email, `Your white-label enquiry (${e.ref}) with Curry Crafted`)}>{e.email}</a>
            </dd>
            <dt>Phone</dt>
            <dd>
              <a href={telHref(e.phone)}>{e.phone}</a>
            </dd>
          </dl>
        </div>
        <div>
          <div className="sect-label">Business</div>
          <dl className="detail-list">
            <dt>Type</dt>
            <dd>{e.businessType}</dd>
            <dt>Stage</dt>
            <dd>{e.stage}</dd>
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
          </dl>
        </div>
      </div>

      <div className="sect-label">Packaging requirements</div>
      <dl className="detail-list">
        <dt>Packaging</dt>
        <dd>{e.packaging}</dd>
        <dt>Labelling wanted</dt>
        <dd>{chips(e.labelNeeds, "None listed")}</dd>
        <dt>Their notes</dt>
        <dd>{e.packagingNotes || "None"}</dd>
      </dl>

      <div className="sect-label">Product requirements</div>
      <dl className="detail-list">
        <dt>How they see it</dt>
        <dd>{e.productRoute}</dd>
        <dt>Products named</dt>
        <dd>{chips(e.products, "None named yet")}</dd>
        <dt>Dietary needs</dt>
        <dd>{chips(e.dietary, "None mentioned")}</dd>
        <dt>Their notes</dt>
        <dd>{e.productNotes || "None"}</dd>
      </dl>

      <div className="sect-label">Quantity &amp; supply</div>
      <dl className="detail-list">
        <dt>Estimated quantity</dt>
        <dd>
          {quantityText(e)}
          {e.quantity !== null && <span className="muted xs"> each time, as they estimate</span>}
        </dd>
        <dt>Supply frequency</dt>
        <dd>{e.frequency}</dd>
        <dt>Hoped-for start</dt>
        <dd>{e.start}</dd>
      </dl>
      <p className="hint" style={{ marginTop: 0 }}>
        Everything above is what the applicant asked for. It is not an offer, a price, a minimum or a promise, and whether it can be met has not been decided.
      </p>

      <div className="sect-label">Their message</div>
      <p style={{ margin: 0, padding: "12px 14px", background: "var(--cream)", border: "1px solid var(--line2)", borderRadius: 11, fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{e.message}</p>

      <NotesAndActivity entries={e.activity} onAddNote={onNote} canAdd={canManage} />
    </Modal>
  );
}
