"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LayoutDashboard, ShieldAlert, Package, Truck, ClipboardList, Users, Settings, Bell, Menu, X, LogOut, ChevronDown } from "lucide-react";
import Logo from "./Logo";
import { useWorkspace } from "../lib/workspace";
import { Loading } from "./ui";

const NAV = [
  ["/dashboard", "Overview", LayoutDashboard],
  ["/cases", "Recovery cases", ShieldAlert],
  ["/stock", "Stock", Package, [["/stock", "Stock items"], ["/stock/movements", "Receive & issue"], ["/stock/takes", "Stock takes"], ["/orders", "Purchase orders"], ["/requests", "Stock requests"]]],
  ["/couriers", "Courier issues", Truck],
  ["/tasks", "Team tasks", ClipboardList],
  ["/team", "Team", Users],
  ["/settings", "Settings", Settings],
];

export default function AppShell({ children, title }) {
  const ws = useWorkspace();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const signingOut = useRef(false);

  useEffect(() => { setOpen(false); setMenu(false); }, [path]);
  useEffect(() => {
    if (!ws.ready || !ws.configured) return;
    if (!ws.user) { if (!signingOut.current) router.replace("/login?next=" + encodeURIComponent(path)); }
    else if (!ws.orgs.length && path !== "/onboarding") router.replace("/onboarding");
  }, [ws.ready, ws.configured, ws.user, ws.orgs.length, path, router]);
  useEffect(() => { document.title = title ? `${title} · RECLAIM` : "RECLAIM"; }, [title]);

  if (!ws.configured) return <div className="rc-center"><div className="rc-auth-card"><Logo /><h1>Not connected yet</h1><p>This copy of RECLAIM is not connected to its database. If you run RECLAIM, add the Supabase project URL and publishable key in your hosting settings.</p><Link className="rc-btn rc-btn-secondary" href="/demo">Explore the demo instead</Link></div></div>;
  if (!ws.ready || !ws.user || !ws.orgs.length) return <div className="rc-center"><Loading text="Opening your workspace…" /></div>;

  const active = href => href === "/stock" ? ["/stock", "/orders", "/requests"].some(p => path.startsWith(p)) : path === href || path.startsWith(href + "/");
  async function signOut() { signingOut.current = true; await ws.db.auth.signOut(); window.location.replace("/login"); }

  return <div className="rc-app">
    <aside className={`rc-side${open ? " open" : ""}`} aria-label="Main navigation">
      <div className="rc-side-top"><Logo light href="/dashboard" /><button className="rc-icon-btn rc-only-mobile" aria-label="Close menu" onClick={() => setOpen(false)}><X size={20} /></button></div>
      {ws.orgs.length > 1 ? <label className="rc-org-switch"><span>Workspace</span>
        <select value={ws.orgId} onChange={e => ws.selectOrg(e.target.value)}>{ws.orgs.map(o => <option key={o.organisation_id} value={o.organisation_id}>{o.organisations.name}</option>)}</select></label>
        : <div className="rc-org-name"><span>Workspace</span><strong>{ws.org?.name}</strong></div>}
      <nav>{NAV.map(([href, text, Icon, sub]) => <div key={href}>
        <Link href={href} className={active(href) ? "on" : ""}><Icon size={18} aria-hidden />{text}</Link>
        {sub && active(href) && <div className="rc-subnav">{sub.map(([h, t]) => <Link key={h} href={h} className={path === h ? "on" : ""}>{t}</Link>)}</div>}
      </div>)}</nav>
      <div className="rc-side-foot">{ws.trialDaysLeft !== null ? <><strong>Free trial</strong><span>{ws.trialDaysLeft} day{ws.trialDaysLeft === 1 ? "" : "s"} left</span><Link href="/settings#billing">Choose a plan</Link></>
        : <><strong>{ws.sub?.plan ? ws.sub.plan.replace("_", "-").replace(/^./, c => c.toUpperCase()) + " plan" : "Plan"}</strong><span>{ws.sub?.status === "active" ? "Active" : ws.sub?.status?.replace("_", " ")}</span></>}</div>
    </aside>
    {open && <div className="rc-scrim" onClick={() => setOpen(false)} />}
    <div className="rc-main">
      <header className="rc-top">
        <button className="rc-icon-btn rc-only-mobile" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={22} /></button>
        <div className="rc-top-title">{title}</div>
        <div className="rc-top-actions">
          <Link href="/notifications" className="rc-icon-btn rc-bell" aria-label={`Notifications${ws.unread ? `, ${ws.unread} unread` : ""}`}><Bell size={20} />{ws.unread > 0 && <em>{ws.unread > 9 ? "9+" : ws.unread}</em>}</Link>
          <div className="rc-user"><button onClick={() => setMenu(m => !m)} aria-expanded={menu}><span className="rc-avatar">{(ws.user.email || "?")[0].toUpperCase()}</span><ChevronDown size={14} /></button>
            {menu && <div className="rc-menu"><div className="rc-menu-who"><strong>{ws.user.email}</strong><span>{ws.role && ws.role[0].toUpperCase() + ws.role.slice(1)} · {ws.org?.name}</span></div>
              <Link href="/settings">Settings</Link><button onClick={signOut}><LogOut size={16} /> Sign out</button></div>}</div>
        </div>
      </header>
      {!ws.canWrite && ws.sub && <div className="rc-banner rc-banner-warn">Your free trial has ended, so this workspace is read-only. Your data is safe. <Link href="/settings#billing">Choose a plan</Link> to keep working.</div>}
      {ws.canWrite && ws.trialDaysLeft !== null && ws.trialDaysLeft <= 3 && <div className="rc-banner">Your free trial ends in {ws.trialDaysLeft} day{ws.trialDaysLeft === 1 ? "" : "s"}. <Link href="/settings#billing">Choose a plan</Link></div>}
      <main className="rc-content">{children}</main>
    </div>
  </div>;
}
