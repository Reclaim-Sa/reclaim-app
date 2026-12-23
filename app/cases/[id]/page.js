"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, UserPlus, MessageSquare, RotateCcw, Banknote, Pencil, Printer } from "lucide-react";
import AppShell from "../../../components/AppShell";
import { Card, Badge, Loading, Notice, Button, Modal, Field, STATUS_TONE, PRIORITY_TONE } from "../../../components/ui";
import { useWorkspace, fmtDate, fmtDateTime, label } from "../../../lib/workspace";
import { friendlyError } from "../../../lib/supabase";

const EVENT_TITLE = { created: "Case reported", status_changed: "Status changed", assigned: "Assignment", note: "Note", recovery_confirmed: "Recovery confirmed", loss_updated: "Estimate updated", reopened: "Case reopened" };
const RECOVERY_TYPES = [["credit_note", "Credit note"], ["refund", "Refund"], ["replacement", "Replacement stock"], ["stock_correction", "Stock correction"], ["other", "Other"]];
const NEXT = { open: ["investigating"], assigned: ["investigating"], investigating: ["waiting_supplier"], waiting_supplier: ["investigating"] };

function CaseView() {
  const ws = useWorkspace(); const { id } = useParams();
  const [c, setC] = useState(undefined), [events, setEvents] = useState([]), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const [dlg, setDlg] = useState(null), [busy, setBusy] = useState(false), [form, setForm] = useState({});
  const load = useCallback(async () => {
    if (!ws.db || !id) return;
    const [a, b] = await Promise.all([
      ws.db.from("recovery_cases").select("*").eq("id", id).maybeSingle(),
      ws.db.from("recovery_case_events").select("*").eq("case_id", id).order("created_at", { ascending: false }),
    ]);
    if (a.error) setErr(friendlyError(a.error));
    setC(a.data || null); setEvents(b.data || []);
  }, [ws.db, id]);
  useEffect(() => { load(); }, [load]);

  async function run(fn, args, success) {
    setBusy(true); setErr(""); setOk("");
    const { error } = await ws.db.rpc(fn, args);
    setBusy(false);
    if (error) { setErr(friendlyError(error)); return false; }
    await load(); setDlg(null); setForm({}); setOk(success); return true;
  }
  if (c === undefined) return <Loading />;
  if (c === null) return <Card><h2>Case not found</h2><p className="rc-muted">It may have been removed, or you don't have access to it.</p><Link className="rc-btn rc-btn-secondary" href="/cases">Back to cases</Link></Card>;

  const closed = ["resolved", "closed"].includes(c.status);
  const isAssignee = c.assigned_to === ws.user.id;
  const canProgress = !closed && ws.canWrite && (ws.isManager || isAssignee);
  const outstanding = Math.max(0, c.estimated_loss - c.confirmed_recovered);
  const pct = c.estimated_loss > 0 ? Math.min(100, Math.round((c.confirmed_recovered / c.estimated_loss) * 100)) : 0;
  const today = new Date().toISOString().slice(0, 10);
  const f = k => e => setForm(x => ({ ...x, [k]: e.target.value }));

  return <>
    <div className="rc-toolbar" style={{ justifyContent: "space-between" }}><Link className="rc-btn rc-btn-ghost" href="/cases"><ArrowLeft size={16} /> All cases</Link>
      <Button variant="secondary" size="sm" onClick={() => window.print()}><Printer size={15} /> Print</Button></div>
    <div className="rc-page-head"><div><div className="rc-eyebrow">{c.issue_type}</div><h1>{c.title}</h1>
      <p style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><Badge tone={STATUS_TONE[c.status]}>{label(c.status)}</Badge><Badge tone={PRIORITY_TONE[c.priority]}>{label(c.priority)} priority</Badge>
        {c.due_date && !closed && <span className="rc-small" style={{ color: c.due_date < today ? "var(--red)" : "var(--muted)" }}>Follow up by {fmtDate(c.due_date)}{c.due_date < today ? " (overdue)" : ""}</span>}</p></div>
      <div className="rc-page-actions">
        {canProgress && (NEXT[c.status] || []).map(s => <Button key={s} variant="secondary" busy={busy} onClick={() => run("set_recovery_status", { p_case: c.id, p_status: s, p_note: "" }, "Status updated.")}>Mark as {label(s).toLowerCase()}</Button>)}
        {!closed && ws.isManager && ws.canWrite && <Button variant="success" onClick={() => setDlg("recover")}><Banknote size={16} /> Record recovery</Button>}
        {closed && ws.isManager && ws.canWrite && <Button variant="secondary" onClick={() => setDlg("reopen")}><RotateCcw size={16} /> Reopen</Button>}
      </div></div>
    <Notice type="error" onClose={() => setErr("")}>{err}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <div className="rc-grid rc-split-r">
      <div>
        <Card title="Money">
          <div className="rc-grid rc-grid-3" style={{ marginBottom: 14 }}>
            <div><div className="rc-small rc-muted">Estimated loss</div><div className="rc-strong" style={{ fontSize: 20 }}>{ws.money(c.estimated_loss)}</div></div>
            <div><div className="rc-small rc-muted">Confirmed recovered</div><div className="rc-strong" style={{ fontSize: 20, color: "var(--green)" }}>{ws.money(c.confirmed_recovered)}</div></div>
            <div><div className="rc-small rc-muted">{closed ? "Not recovered" : "Still outstanding"}</div><div className="rc-strong" style={{ fontSize: 20, color: outstanding ? "var(--amber)" : "var(--green)" }}>{ws.money(outstanding)}</div></div>
          </div>
          <div className="rc-progress" aria-label={`${pct}% recovered`}><i style={{ width: pct + "%" }} /></div>
          <p className="rc-small rc-muted" style={{ marginBottom: 0 }}>Only credits, refunds or replacements actually received are counted as recovered. {!closed && ws.isManager && ws.canWrite && <button className="rc-btn rc-btn-ghost rc-btn-sm" onClick={() => { setForm({ amount: String(c.estimated_loss) }); setDlg("estimate"); }}><Pencil size={14} /> Change estimate</button>}</p>
        </Card>
        <Card title="Details">
          <dl className="rc-kv">
            <dt>Supplier</dt><dd>{c.supplier || "—"}</dd><dt>Reference</dt><dd>{c.reference_number || "—"}</dd>
            <dt>Expected</dt><dd>{c.expected_items || "—"}</dd><dt>Received</dt><dd>{c.received_items || "—"}</dd>
            <dt>Department</dt><dd>{c.department || "—"}</dd><dt>Reported by</dt><dd>{ws.memberName(c.created_by)} · {fmtDate(c.created_at)}</dd>
            {c.recovery_type && <><dt>Recovered as</dt><dd>{label(c.recovery_type)}</dd></>}
            {c.resolved_at && <><dt>Closed</dt><dd>{fmtDate(c.resolved_at)}</dd></>}
          </dl>
          {c.description && <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{c.description}</p>}
        </Card>
      </div>
      <div>
        <Card title="Responsible person" actions={!closed && ws.isManager && ws.canWrite && <Button size="sm" variant="secondary" onClick={() => { setForm({ user: c.assigned_to || "" }); setDlg("assign"); }}><UserPlus size={15} /> {c.assigned_to ? "Reassign" : "Assign"}</Button>}>
          <p style={{ margin: 0 }} className="rc-strong">{ws.memberName(c.assigned_to)}</p>
          {!c.assigned_to && <p className="rc-small rc-muted" style={{ marginBottom: 0 }}>{ws.isManager ? "Assign someone so this gets followed up." : "A manager will assign this."}</p>}
        </Card>
        <Card title="History" actions={!closed && ws.canWrite && <Button size="sm" variant="secondary" onClick={() => setDlg("note")}><MessageSquare size={15} /> Add note</Button>}>
          <ul className="rc-timeline">{events.map(e => <li key={e.id} className={e.event_type === "recovery_confirmed" ? "money" : ""}>
            <strong>{EVENT_TITLE[e.event_type] || label(e.event_type)}{e.event_type === "recovery_confirmed" && e.amount ? " · " + ws.money(e.amount) : ""}</strong>
            {e.note && e.note !== "Case created" && <p>{e.note}</p>}<small>{ws.memberName(e.actor_id)} · {fmtDateTime(e.created_at)}</small></li>)}</ul>
        </Card>
        {!closed && ws.isManager && ws.canWrite && <Card title="Finish this case">
          <div style={{ display: "grid", gap: 10 }}>
            <Button variant="secondary" onClick={() => setDlg("resolve")}><CheckCircle2 size={16} /> Mark resolved</Button>
            <Button variant="danger" onClick={() => setDlg("close")}>Close without (full) recovery</Button></div></Card>}
      </div>
    </div>

    <Modal open={dlg === "recover"} title="Record money recovered" onClose={() => setDlg(null)}>
      <form className="rc-form" onSubmit={e => { e.preventDefault(); run("confirm_recovery", { p_case: c.id, p_amount: Number(form.amount), p_type: form.type || "credit_note", p_note: form.note || "" }, "Recovery recorded."); }}>
        <Notice type="info"><span>Only record what has actually been received, for example a credit note on your account or a refund in the bank. Up to {ws.money(outstanding)} is still outstanding.</span></Notice>
        <Field label={`Amount recovered (${ws.currency})`}><input required type="number" min="0.01" step="0.01" max={outstanding} value={form.amount || ""} onChange={f("amount")} /></Field>
        <Field label="How was it recovered?"><select value={form.type || "credit_note"} onChange={f("type")}>{RECOVERY_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Reference or note" wide><input maxLength={500} value={form.note || ""} onChange={f("note")} placeholder="e.g. Credit note CN-1234" /></Field>
        <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={() => setDlg(null)}>Cancel</Button><Button type="submit" variant="success" busy={busy}>Save recovery</Button></div></form>
    </Modal>
    <Modal open={dlg === "assign"} title="Assign responsible person" onClose={() => setDlg(null)}>
      <form onSubmit={e => { e.preventDefault(); run("assign_recovery_case", { p_case: c.id, p_user: form.user || null }, "Assignment updated."); }} style={{ display: "grid", gap: 14 }}>
        <Field label="Team member"><select value={form.user || ""} onChange={f("user")}><option value="">Unassigned</option>{ws.members.map(m => <option key={m.user_id} value={m.user_id}>{m.user_id === ws.user.id ? "Me" : (m.full_name || m.email)} ({m.role})</option>)}</select></Field>
        <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={() => setDlg(null)}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div></form>
    </Modal>
    <Modal open={dlg === "note"} title="Add a note" onClose={() => setDlg(null)}>
      <form onSubmit={e => { e.preventDefault(); run("add_recovery_note", { p_case: c.id, p_note: form.note || "" }, "Note added."); }} style={{ display: "grid", gap: 14 }}>
        <Field label="Note" hint="e.g. who you spoke to and what they promised"><textarea required maxLength={2000} value={form.note || ""} onChange={f("note")} /></Field>
        <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={() => setDlg(null)}>Cancel</Button><Button type="submit" busy={busy}>Add note</Button></div></form>
    </Modal>
    <Modal open={dlg === "estimate"} title="Change estimated loss" onClose={() => setDlg(null)}>
      <form onSubmit={e => { e.preventDefault(); run("update_estimated_loss", { p_case: c.id, p_amount: Number(form.amount), p_reason: form.reason || "" }, "Estimate updated."); }} style={{ display: "grid", gap: 14 }}>
        <Field label={`New estimate (${ws.currency})`} hint={`Cannot be less than ${ws.money(c.confirmed_recovered)} already recovered`}><input required type="number" min={c.confirmed_recovered} step="0.01" value={form.amount || ""} onChange={f("amount")} /></Field>
        <Field label="Reason"><input required minLength={3} maxLength={500} value={form.reason || ""} onChange={f("reason")} /></Field>
        <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={() => setDlg(null)}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div></form>
    </Modal>
    <Modal open={["resolve", "close", "reopen"].includes(dlg)} title={dlg === "resolve" ? "Mark case resolved" : dlg === "close" ? "Close without full recovery" : "Reopen case"} onClose={() => setDlg(null)}>
      <form onSubmit={e => { e.preventDefault(); dlg === "reopen" ? run("reopen_recovery_case", { p_case: c.id, p_reason: form.note || "" }, "Case reopened.") : run("set_recovery_status", { p_case: c.id, p_status: dlg === "resolve" ? "resolved" : "closed", p_note: form.note || "" }, dlg === "resolve" ? "Case resolved." : "Case closed."); }} style={{ display: "grid", gap: 14 }}>
        {dlg === "resolve" && outstanding > 0 && <Notice type="warn">{ws.money(outstanding)} has not been recorded as recovered. Record any money received first.</Notice>}
        <Field label={dlg === "resolve" ? "Outcome (optional)" : "Reason"}><textarea required={dlg !== "resolve"} minLength={dlg !== "resolve" ? 3 : 0} maxLength={2000} value={form.note || ""} onChange={f("note")} /></Field>
        <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={() => setDlg(null)}>Cancel</Button><Button type="submit" variant={dlg === "close" ? "danger" : "primary"} busy={busy}>Confirm</Button></div></form>
    </Modal>
  </>;
}
export default function Page() { return <AppShell title="Recovery case"><CaseView /></AppShell>; }
