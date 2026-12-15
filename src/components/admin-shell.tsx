"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { FrozenRangeRead, FrozenRangeState } from "@/lib/api";
import { callApi } from "@/lib/client-api";
import { BrandLogo } from "@/components/brand-logo";
import { Icon } from "./icons";
import { GROUP_ICONS, hrefFor, NAV, navItemForPath } from "@/lib/nav";

type Sim = "normal" | "loading" | "empty" | "error";
/** The state simulator is a design-review aid: hidden unless NEXT_PUBLIC_SHOW_SIMULATOR=true is set at build time. */
const SHOW_SIMULATOR = process.env.NEXT_PUBLIC_SHOW_SIMULATOR === "true";
/** frozenActive: the saved Frozen range setting. frozenUnavailable: the setting couldn't be read from the server. */
type ShellState = { frozenActive: boolean; frozenUnavailable: boolean; toast: (msg: string) => void; userName: string };
const ShellContext = createContext<ShellState>({ frozenActive: false, frozenUnavailable: false, toast: () => {}, userName: "" });
export const useShell = () => useContext(ShellContext);

type Props = {
  user: { name: string; role: string; initials: string };
  notifications: { event: string; to: string; at: string }[];
  notificationTotal: number;
  /** Frozen range setting as read from the backend for this page load. */
  frozenRange: FrozenRangeRead;
  children: ReactNode;
};

export function AdminShell({ user, notifications, notificationTotal, frozenRange, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const current = navItemForPath(pathname);
  const currentGroup = NAV.find((g) => g.items.some((i) => i.slug === current?.slug))?.group ?? null;
  // Sidebar sections: Overview is always listed; every other section shows only its title until opened, one at a
  // time, and the section holding the current page opens itself (also when the page changes).
  const [openGroup, setOpenGroup] = useState<string | null>(currentGroup === "Overview" ? null : currentGroup);
  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    if (currentGroup && currentGroup !== "Overview") setOpenGroup(currentGroup);
  }
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [sim, setSim] = useState<Sim>("normal");
  const [frozenActive, setFrozenActive] = useState(frozenRange.ok && frozenRange.state.enabled);
  const [frozenSaving, startFrozenSave] = useTransition();
  const frozenUnavailable = !frozenRange.ok;
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
  const bellRef = useRef<HTMLDivElement>(null);

  const toast = useCallback((msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  // "Welcome back" after sign-in (flag cookie set by the login action).
  useEffect(() => {
    if (!document.cookie.split("; ").includes("cc_admin_welcome=1")) return;
    const t = setTimeout(() => {
      document.cookie = "cc_admin_welcome=; Max-Age=0; path=/";
      toast(`Welcome back, ${user.name.split(" ")[0]}`);
    }, 0);
    return () => clearTimeout(t);
  }, [toast, user.name]);

  // Escape closes the drawer and the notifications; clicking outside closes the notifications.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
        setBellOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  // "Loading" is a short preview, as in the reference.
  useEffect(() => {
    if (sim !== "loading") return;
    const t = setTimeout(() => setSim("normal"), 700);
    return () => clearTimeout(t);
  }, [sim]);

  /** Saves the switch through the backend; the public website follows within a few seconds. Reverts if the save fails. */
  const changeFrozen = (next: boolean) => {
    const previous = frozenActive;
    setFrozenActive(next);
    startFrozenSave(async () => {
      const res = await callApi<{ state: FrozenRangeState }>("/api/admin/settings/frozen-range", "PUT", { enabled: next });
      if (res.ok && res.data.state) {
        setFrozenActive(res.data.state.enabled);
        toast(res.data.state.enabled ? "Frozen range ON: the website now shows Chilled and Frozen" : "Frozen range OFF: the website is now Chilled only");
        return;
      }
      setFrozenActive(previous);
      if (res.status === 401) {
        toast("Your session has ended. Please sign in again.");
        router.replace("/login");
        return;
      }
      toast(res.status === 0 ? "Couldn't reach the server. Nothing was changed on the website." : `${res.data.error ?? "Couldn't save."} Nothing was changed on the website.`);
    });
  };

  const signOut = async () => {
    setSigningOut(true);
    await callApi("/api/auth/logout", "POST", {});
    router.replace("/login");
    router.refresh();
  };

  const title = current?.title ?? "Admin";
  const group = currentGroup ?? "Admin";
  const pageHead = current && (
    <div className="page-head">
      <div>
        <h2 className="page-title">{current.title}</h2>
        <p className="page-sub">{current.sub}</p>
      </div>
    </div>
  );

  let body: ReactNode = children;
  if (sim === "loading") {
    body = (
      <>
        {pageHead}
        <div className="kpi-grid" style={{ marginTop: 14 }} aria-busy="true" aria-label="Loading">
          {Array.from({ length: 6 }, (_, i) => (
            <div className="kpi" key={i}>
              <div className="skel" style={{ width: "60%", height: 10 }} />
              <div className="skel" style={{ width: "40%", height: 22, marginTop: 10 }} />
            </div>
          ))}
        </div>
        <div className="card mt16">
          <div className="card-body">
            {Array.from({ length: 5 }, (_, i) => (
              <div className="skel" key={i} style={{ height: 14, marginBottom: 12, width: `${95 - i * 8}%` }} />
            ))}
          </div>
        </div>
      </>
    );
  } else if (sim === "empty") {
    body = (
      <>
        {pageHead}
        <div className="card">
          <div className="empty">
            <span className="em-ic">
              <Icon name="search" size="lg" />
            </span>
            <h4>Nothing to show yet</h4>
            <p>No records matched this view. Once the business starts trading, live records will appear here from the central database.</p>
          </div>
        </div>
      </>
    );
  } else if (sim === "error") {
    body = (
      <>
        {pageHead}
        <div className="card err-card">
          <div className="empty">
            <span className="em-ic" style={{ background: "var(--redbg)", color: "var(--red)" }}>
              <Icon name="alert" size="lg" />
            </span>
            <h4>API error</h4>
            <p>The backend could not complete this request (network/API error). Important operations never fail silently — check the Audit Logs and retry.</p>
            <button className="btn btn-primary" onClick={() => setSim("normal")}>
              <Icon name="refresh" />
              Retry
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <ShellContext.Provider value={{ frozenActive, frozenUnavailable, toast, userName: user.name }}>
      <div className="app">
        <aside id="sidebar" className={`sidebar${sidebarOpen ? " open" : ""}`} aria-label="Admin navigation">
          <div className="sb-brand">
            <div className="sb-logo">
              <BrandLogo variant="navbar" width={176} />
              <div className="sb-tag">Admin Console</div>
            </div>
            <button className="sb-close" onClick={() => setSidebarOpen(false)} aria-label="Close navigation">
              <Icon name="x" />
            </button>
          </div>
          <div
            className="fz-side"
            title={
              frozenUnavailable
                ? "The server can't be reached, so this setting can't be read or changed. The website falls back to Chilled only."
                : "Frozen range: switch ON to sell Chilled and Frozen on the Public Website, OFF for a Chilled-only website. Saved for everyone, takes effect within a few seconds."
            }
            aria-busy={frozenSaving}
          >
            <div className="grow">
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "#F0EBDC" }}>
                Frozen range
                <span
                  id="frozen-range-status"
                  style={{
                    fontSize: 9,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    padding: "1px 6px",
                    borderRadius: 999,
                    background: frozenUnavailable ? "rgba(240, 235, 220, 0.15)" : frozenActive ? "var(--gold)" : "rgba(240, 235, 220, 0.15)",
                    color: frozenUnavailable ? "#F0EBDC" : frozenActive ? "#14261c" : "#F0EBDC",
                  }}
                >
                  {frozenUnavailable ? "N/A" : frozenSaving ? "SAVING" : frozenActive ? "ON" : "OFF"}
                </span>
              </div>
              <div style={{ fontSize: 10.5, color: "var(--gold)", fontWeight: 600 }} aria-live="polite">
                {frozenUnavailable ? "Server not connected" : frozenActive ? "Website: Chilled + Frozen" : "Website: Chilled only"}
              </div>
            </div>
            <label className="switch" style={{ margin: 0, opacity: frozenUnavailable || frozenSaving ? 0.6 : 1, cursor: frozenUnavailable || frozenSaving ? "not-allowed" : "pointer" }}>
              <input
                type="checkbox"
                role="switch"
                checked={frozenActive}
                disabled={frozenUnavailable || frozenSaving}
                aria-label="Frozen range on the Public Website"
                aria-describedby="frozen-range-status"
                onChange={(e) => changeFrozen(e.target.checked)}
              />
              <span className="track" />
            </label>
          </div>
          <nav className="nav-scroll" aria-label="Sections">
            {NAV.map((g) => {
              const link = (it: (typeof g.items)[number]) => (
                <Link
                  key={it.slug}
                  href={hrefFor(it.slug)}
                  className={`nav-item${current?.slug === it.slug ? " active" : ""}`}
                  aria-current={current?.slug === it.slug ? "page" : undefined}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon name={it.icon} />
                  <span>{it.label}</span>
                </Link>
              );
              if (g.group === "Overview") {
                return (
                  <div key={g.group}>
                    <div className="nav-group-label">{g.group}</div>
                    {g.items.map(link)}
                  </div>
                );
              }
              const open = openGroup === g.group;
              const holdsCurrent = currentGroup === g.group;
              const panelId = `nav-sec-${g.group.replace(/[^a-z]/gi, "").toLowerCase()}`;
              return (
                <div key={g.group} className={`nav-sec${open ? " open" : ""}${holdsCurrent ? " has-current" : ""}`}>
                  <button type="button" className="nav-sec-btn" aria-expanded={open} aria-controls={panelId} onClick={() => setOpenGroup(open ? null : g.group)}>
                    <Icon name={GROUP_ICONS[g.group] ?? "folder"} />
                    <span className="grow">{g.group}</span>
                    <span className="nav-sec-count">{g.items.length}</span>
                    <Icon name="chevD" className="nav-sec-chev" />
                  </button>
                  <div id={panelId} className="nav-sub" role="group" aria-label={g.group}>
                    <div className="nav-sub-in">{g.items.map(link)}</div>
                  </div>
                </div>
              );
            })}
          </nav>
          <div className="sb-foot">
            <div className="sb-user">
              <div className="avatar">{user.initials}</div>
              <div className="grow">
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#F0EBDC", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{user.name}</div>
                <div style={{ fontSize: 10.5, color: "var(--gold)", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6 }}>{user.role}</div>
              </div>
            </div>
            <button className="sb-logout" type="button" onClick={signOut} disabled={signingOut}>
              <Icon name="logout" size="sm" />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
            <div className="sb-demo">Secure session</div>
          </div>
        </aside>
        <div className={`sidebar-overlay${sidebarOpen ? " show" : ""}`} onClick={() => setSidebarOpen(false)} aria-hidden="true" />

        <div className="main">
          <header className="topbar">
            <button className="burger" onClick={() => setSidebarOpen(true)} aria-label="Open navigation" aria-controls="sidebar" aria-expanded={sidebarOpen}>
              <Icon name="menu" />
            </button>
            <div className="tb-heading">
              <div className="tb-crumb">{group}</div>
              <h1 className="tb-title">{title}</h1>
            </div>
            <div style={{ flex: 1 }} />
            <div className="tb-search">
              <Icon name="search" />
              <input type="search" placeholder="Search…" aria-label="Search this module" />
            </div>
            {SHOW_SIMULATOR && (
            <div className="sim-wrap">
              <span className="sim-lbl">Simulate</span>
              <select value={sim} onChange={(e) => setSim(e.target.value as Sim)} aria-label="Simulate UI state">
                <option value="normal">Normal</option>
                <option value="loading">Loading</option>
                <option value="empty">Empty</option>
                <option value="error">API error</option>
              </select>
            </div>
            )}
            <div ref={bellRef}>
              <button className="icon-btn" onClick={() => setBellOpen((o) => !o)} aria-label="Notifications" aria-expanded={bellOpen}>
                <Icon name="bell" />
                <span className="dot" />
              </button>
              {bellOpen && (
                <div className="bell-pop" role="dialog" aria-label="Notifications">
                  <div className="hd">
                    Notifications <span className="badge b-red">{notificationTotal}</span>
                  </div>
                  {notifications.map((n) => (
                    <div className="it" key={n.event + n.at}>
                      <Icon name="mail" size="sm" />
                      <div className="grow">
                        <div className="b sm">{n.event}</div>
                        <div className="muted xs">
                          {n.to} · {n.at}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="tb-user">
              <div className="avatar">{user.initials}</div>
              <div>
                <div className="nm">{user.name}</div>
                <div className="rl">{user.role}</div>
              </div>
            </div>
          </header>
          <main className="content" id="main">
            {body}
          </main>
        </div>
      </div>
      <div className="toast-wrap" aria-live="polite">
        {toasts.map((t) => (
          <div className="toast" key={t.id} data-toast>
            {t.msg}
          </div>
        ))}
      </div>
    </ShellContext.Provider>
  );
}
