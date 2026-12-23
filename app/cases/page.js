"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Search, ShieldAlert, Download } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Card, Badge, Empty, Loading, Notice, Tabs, Button, Modal, STATUS_TONE, PRIORITY_TONE } from "../../components/ui";
import CaseForm from "../../components/CaseForm";

const OPEN = ["open", "assigned", "investigating", "waiting_supplier"];
import { useWorkspace, fmtDate, label } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

function csvCell(v) { const s = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }

function Cases() {
  const ws = useWorkspace(); const router = useRouter(); const q = useSearchParams();
  const [rows, setRows] = useState(null), [err, setErr] = useState(""), [tab, setTab] = useState("open"), [query, setQuery] = useState(""), [mine, setMine] = useState(false);
  const [open, setOpen] = useState(q.get("new") === "1");
  const load = useCallback(async () => {
    if (!ws.db || !ws.orgId) return;
    const { data, error } = await ws.db.from("recovery_cases").select("*").eq("organisation_id", ws.orgId).order("created_at", { ascending: false }).limit(1000);
    if (error) setErr(friendlyError(error)); else setRows(data);
  }, [ws.db, ws.orgId]);
  useEffect(() => { load(); }, [load]);
  const today = new Date().toISOString().slice(0, 10);
  const counts = useMemo(() => { const r = rows || []; return { open: r.filter(c => OPEN.includes(c.status)).length, overdue: r.filter(c => OPEN.includes(c.status) && c.due_date && c.due_date < today).length, waiting: r.filter(c => c.status === "waiting_supplier").length, done: r.filter(c => !OPEN.includes(c.status)).length, all: r.length }; }, [rows, today]);
  const shown = useMemo(() => (rows || []).filter(c => {
    if (tab === "open" && !OPEN.includes(c.status)) return false;
    if (tab === "overdue" && !(OPEN.includes(c.status) && c.due_date && c.due_date < today)) return false;
    if (tab === "waiting" && c.status !== "waiting_supplier") return false;
    if (tab === "done" && OPEN.includes(c.status)) return false;
    if (mine && c.assigned_to !== ws.user.id) return false;
    return [c.title, c.supplier, c.reference_number, c.issue_type, c.description].join(" ").toLowerCase().includes(query.toLowerCase());
  }), [rows, tab, query, mine, today, ws.user]);
  function exportCsv() {
    const head = ["Title", "Issue", "Status", "Priority", "Supplier", "Reference", "Assigned to", "Estimated loss", "Recovered", "Outstanding", "Due", "Created"];
    const lines = [head.join(",")].concat(shown.map(c => [c.title, c.issue_type, label(c.status), label(c.priority), c.supplier, c.reference_number, ws.memberName(c.assigned_to), c.estimated_loss, c.confirmed_recovered,
      OPEN.includes(c.status) ? (c.estimated_loss - c.confirmed_recovered).toFixed(2) : 0, c.due_date, c.created_at?.slice(0, 10)].map(csvCell).join(",")));
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `reclaim-cases-${today}.csv`; a.click(); URL.revokeObjectURL(a.href);
  }
  return <>
    <PageHeader eyebrow="Loss recovery" title="Recovery cases" text={ws.isManager ? "Every problem, who owns it, and how much has actually come back." : "Problems you reported or that are assigned to you."}
      actions={<><Button variant="secondary" onClick={exportCsv} disabled={!shown.length}><Download size={16} /> Export</Button><Button onClick={() => setOpen(true)} disabled={!ws.canWrite}><Plus size={16} /> Report a problem</Button></>} />
    <Notice type="error">{err}</Notice>
    <Card>
      <Tabs value={tab} onChange={setTab} options={[["open", "Open", counts.open], ["overdue", "Overdue", counts.overdue], ["waiting", "Waiting on supplier", counts.waiting], ["done", "Resolved & closed", counts.done], ["all", "All", counts.all]]} />
      <div className="rc-toolbar"><div className="rc-search"><Search size={16} /><input placeholder="Search title, supplier, reference…" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search cases" /></div>
        <label className="rc-check"><input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} /> Assigned to me</label></div>
      {!rows ? <Loading /> : shown.length ? <div className="rc-list">{shown.map(c => <Link key={c.id} href={`/cases/${c.id}`} className="rc-row">
        <span className="rc-row-icon rc-tone-amber"><ShieldAlert size={18} /></span>
        <div className="rc-row-main"><h3>{c.title} <Badge tone={PRIORITY_TONE[c.priority]}>{label(c.priority)}</Badge></h3>
          <p>{c.issue_type}{c.supplier ? " · " + c.supplier : ""}{c.reference_number ? " · " + c.reference_number : ""}</p>
          <div className="rc-row-meta">{ws.memberName(c.assigned_to)} · Reported {fmtDate(c.created_at)}{c.due_date && OPEN.includes(c.status) && <> · Due {fmtDate(c.due_date)}{c.due_date < today && <strong style={{ color: "var(--red)" }}> · overdue</strong>}</>}</div></div>
        <div className="rc-row-side"><div style={{ textAlign: "right" }}><div className="rc-strong">{ws.money(c.confirmed_recovered)} <span className="rc-muted rc-small">of {ws.money(c.estimated_loss)}</span></div><div className="rc-small rc-muted">recovered</div></div>
          <Badge tone={STATUS_TONE[c.status]}>{label(c.status)}</Badge></div></Link>)}</div>
        : <Empty icon={ShieldAlert} title={rows.length ? "No cases match" : "No recovery cases yet"} text={rows.length ? "Try another tab or search." : "Report a wrong delivery, damaged stock or missing credit note, and RECLAIM will track it until it's resolved."}
          action={!rows.length && <Button onClick={() => setOpen(true)} disabled={!ws.canWrite}><Plus size={16} /> Report a problem</Button>} />}
    </Card>
    <Modal open={open} wide title="Report a problem" onClose={() => setOpen(false)}>
      <CaseForm onCancel={() => setOpen(false)} onDone={id => { setOpen(false); router.push(`/cases/${id}`); }} />
    </Modal>
  </>;
}
export default function Page() { return <AppShell title="Recovery cases"><Suspense><Cases /></Suspense></AppShell>; }
