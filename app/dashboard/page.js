"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldAlert, Wallet, CheckCircle2, AlarmClock, Package, Truck, ClipboardList, Plus, ArrowRight, Users } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Stat, Card, Badge, Empty, Loading, Notice, STATUS_TONE, PRIORITY_TONE } from "../../components/ui";
import { useWorkspace, fmtDate, label } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

function greeting() { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; }

function Overview() {
  const ws = useWorkspace(); const q = useSearchParams();
  const [d, setD] = useState(null), [err, setErr] = useState("");
  useEffect(() => {
    if (!ws.db || !ws.orgId) return; let live = true;
    (async () => {
      const org = ws.orgId;
      const [sum, cases, stock, couriers, tasks] = await Promise.all([
        ws.db.rpc("recovery_summary", { p_org: org }),
        ws.db.from("recovery_cases").select("id,title,status,priority,estimated_loss,confirmed_recovered,due_date,assigned_to,supplier").eq("organisation_id", org).not("status", "in", "(resolved,closed)").order("due_date", { ascending: true, nullsFirst: false }).limit(6),
        ws.db.from("stock_items").select("id,name,quantity,reorder_level,unit").eq("organisation_id", org).order("quantity").limit(200),
        ws.db.from("courier_issues").select("id", { count: "exact", head: true }).eq("organisation_id", org).neq("status", "resolved"),
        ws.db.from("team_tasks").select("id,title,due_date,priority,status,assignee_user_id").eq("organisation_id", org).neq("status", "completed").order("due_date", { ascending: true, nullsFirst: false }).limit(50),
      ]);
      if (!live) return;
      const firstErr = [sum, cases, stock, tasks].find(r => r.error);
      if (firstErr) { setErr(friendlyError(firstErr.error)); return; }
      setD({ sum: sum.data?.[0] || { open_cases: 0, overdue_cases: 0, at_risk: 0, recovered: 0, closed_cases: 0 }, cases: cases.data || [],
        low: (stock.data || []).filter(i => i.quantity <= i.reorder_level), stockCount: (stock.data || []).length, couriers: couriers.count || 0,
        tasks: (tasks.data || []), myTasks: (tasks.data || []).filter(t => t.assignee_user_id === ws.user.id) });
    })();
    return () => { live = false; };
  }, [ws.db, ws.orgId, ws.user]);

  const today = new Date().toISOString().slice(0, 10);
  const empty = d && !d.stockCount && !d.cases.length && !d.tasks.length && Number(d.sum.closed_cases) === 0;
  return <>
    <PageHeader eyebrow={ws.org?.name} title={`${greeting()}${ws.members.find(m => m.user_id === ws.user.id)?.full_name ? ", " + ws.members.find(m => m.user_id === ws.user.id).full_name.split(" ")[0] : ""}`} text="Here's what needs attention and what you've recovered."
      actions={<><Link className="rc-btn rc-btn-primary" href="/cases?new=1"><Plus size={16} /> Report a problem</Link></>} />
    {q.get("welcome") && <Notice type="success">Your workspace is ready and your 14-day free trial has started. Next: add a few stock items, invite your team, and report your first problem.</Notice>}
    <Notice type="error">{err}</Notice>
    {!d && !err ? <Loading /> : d && <>
      <div className="rc-grid rc-grid-4" style={{ marginBottom: 20 }}>
        <Stat label="Money at risk" value={ws.money(d.sum.at_risk)} note="Estimated, still unrecovered" icon={Wallet} tone="amber" />
        <Stat label="Confirmed recovered" value={ws.money(d.sum.recovered)} note="Credits, refunds and replacements received" icon={CheckCircle2} tone="green" />
        <Stat label="Open cases" value={d.sum.open_cases} note={`${d.sum.closed_cases} closed so far`} icon={ShieldAlert} tone="blue" />
        <Stat label="Overdue" value={d.sum.overdue_cases} note="Past their follow-up date" icon={AlarmClock} tone={Number(d.sum.overdue_cases) ? "red" : "green"} />
      </div>
      {empty && <Card title="Get set up in three steps" text="RECLAIM works best when your whole team uses it.">
        <div className="rc-list">
          <Link className="rc-row" href="/stock"><span className="rc-row-icon rc-tone-blue"><Package size={18} /></span><div className="rc-row-main"><h3>Add your stock items</h3><p>Set reorder levels so you see low stock early.</p></div><ArrowRight size={18} /></Link>
          {ws.isAdmin && <Link className="rc-row" href="/team"><span className="rc-row-icon rc-tone-purple"><Users size={18} /></span><div className="rc-row-main"><h3>Invite your team</h3><p>Give each person the right access.</p></div><ArrowRight size={18} /></Link>}
          <Link className="rc-row" href="/cases?new=1"><span className="rc-row-icon rc-tone-amber"><ShieldAlert size={18} /></span><div className="rc-row-main"><h3>Report your first problem</h3><p>A wrong delivery, damaged goods or a missing credit note.</p></div><ArrowRight size={18} /></Link>
        </div></Card>}
      <div className="rc-grid rc-grid-2">
        <Card title="Open recovery cases" text="Sorted by follow-up date" actions={<Link className="rc-btn rc-btn-ghost" href="/cases">View all <ArrowRight size={15} /></Link>}>
          {d.cases.length ? <div className="rc-list">{d.cases.map(c => <Link key={c.id} href={`/cases/${c.id}`} className="rc-row">
            <div className="rc-row-main"><h3>{c.title} <Badge tone={PRIORITY_TONE[c.priority]}>{label(c.priority)}</Badge></h3>
              <div className="rc-row-meta">{ws.memberName(c.assigned_to)}{c.due_date && <> · Due {fmtDate(c.due_date)}{c.due_date < today && <strong style={{ color: "var(--red)" }}> · overdue</strong>}</>}</div></div>
            <div className="rc-row-side"><span className="rc-strong">{ws.money(c.estimated_loss - c.confirmed_recovered)}</span><Badge tone={STATUS_TONE[c.status]}>{label(c.status)}</Badge></div></Link>)}</div>
            : <Empty icon={CheckCircle2} title="No open cases" text="When something goes wrong with a delivery, stock or supplier, report it so it gets followed up." />}
        </Card>
        <div>
          <Card title="Low stock" text={`${d.low.length} item${d.low.length === 1 ? "" : "s"} at or below reorder level`} actions={<Link className="rc-btn rc-btn-ghost" href="/stock?filter=low">Stock <ArrowRight size={15} /></Link>}>
            {d.low.length ? <div className="rc-list">{d.low.slice(0, 5).map(i => <div key={i.id} className="rc-row"><div className="rc-row-main"><h3>{i.name}</h3><div className="rc-row-meta">Reorder at {i.reorder_level} {i.unit}</div></div><Badge tone={i.quantity === 0 ? "red" : "amber"}>{i.quantity} {i.unit} left</Badge></div>)}</div>
              : <p className="rc-muted rc-small">{d.stockCount ? "Everything is above its reorder level." : "No stock items yet."}</p>}
          </Card>
          <Card title="Your tasks" actions={<Link className="rc-btn rc-btn-ghost" href="/tasks">Tasks <ArrowRight size={15} /></Link>}>
            {d.myTasks.length ? <div className="rc-list">{d.myTasks.slice(0, 5).map(t => <div key={t.id} className="rc-row"><div className="rc-row-main"><h3>{t.title}</h3><div className="rc-row-meta">{t.due_date ? "Due " + fmtDate(t.due_date) : "No due date"}</div></div><Badge tone={STATUS_TONE[t.status]}>{label(t.status)}</Badge></div>)}</div>
              : <p className="rc-muted rc-small">Nothing assigned to you right now.</p>}
            <div className="rc-row" style={{ borderTop: "1px solid var(--line)", marginTop: 8 }}><span className="rc-row-icon rc-tone-purple"><Truck size={18} /></span><div className="rc-row-main"><h3>{d.couriers} open courier issue{d.couriers === 1 ? "" : "s"}</h3></div><Link className="rc-btn rc-btn-ghost" href="/couriers">Open</Link></div>
            <div className="rc-row"><span className="rc-row-icon rc-tone-blue"><ClipboardList size={18} /></span><div className="rc-row-main"><h3>{d.tasks.length} open team task{d.tasks.length === 1 ? "" : "s"}</h3></div><Link className="rc-btn rc-btn-ghost" href="/tasks">Open</Link></div>
          </Card>
        </div>
      </div>
    </>}
  </>;
}
export default function Page() { return <AppShell title="Overview"><Suspense><Overview /></Suspense></AppShell>; }
