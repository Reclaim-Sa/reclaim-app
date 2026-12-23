"use client";
import { useMemo, useState } from "react";
import { ClipboardList, Plus, Search } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Card, Badge, Empty, Loading, Notice, Button, Field, Modal, Tabs, STATUS_TONE, PRIORITY_TONE } from "../../components/ui";
import useOrgData from "../../components/useOrgData";
import { useWorkspace, fmtDate, label } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

const blank = { title: "", department: "", assignee_user_id: "", priority: "medium", due_date: "", notes: "" };

function Tasks() {
  const ws = useWorkspace();
  const [rows, e1, reload] = useOrgData("team_tasks");
  const [tab, setTab] = useState("open"), [query, setQuery] = useState(""), [open, setOpen] = useState(false), [editing, setEditing] = useState(null), [f, setF] = useState(blank), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const shown = useMemo(() => (rows || []).filter(t => {
    if (tab === "open" && t.status === "completed") return false; if (tab === "mine" && (t.assignee_user_id !== ws.user.id || t.status === "completed")) return false;
    if (tab === "overdue" && !(t.status !== "completed" && t.due_date && t.due_date < today)) return false; if (tab === "done" && t.status !== "completed") return false;
    return [t.title, t.department, t.notes].join(" ").toLowerCase().includes(query.toLowerCase());
  }), [rows, tab, query, today, ws.user]);
  function startNew() { setF(blank); setEditing(null); setOpen(true); }
  function startEdit(t) { setF({ title: t.title, department: t.department || "", assignee_user_id: t.assignee_user_id || "", priority: t.priority, due_date: t.due_date || "", notes: t.notes || "" }); setEditing(t); setOpen(true); }
  async function save(e) {
    e.preventDefault(); setBusy(true); setErr("");
    const p = { title: f.title.trim(), department: f.department.trim() || null, assignee_user_id: f.assignee_user_id || null, priority: f.priority, due_date: f.due_date || null, notes: f.notes.trim() || null };
    const r = editing ? await ws.db.from("team_tasks").update(p).eq("id", editing.id).eq("organisation_id", ws.orgId) : await ws.db.from("team_tasks").insert({ ...p, organisation_id: ws.orgId, created_by: ws.user.id });
    setBusy(false);
    if (r.error) { setErr(friendlyError(r.error)); return; }
    setOpen(false); setOk(editing ? "Task updated." : "Task created."); reload();
  }
  async function setStatus(t, s) { const { error } = await ws.db.rpc("update_task_status", { p_task: t.id, p_status: s }); if (error) setErr(friendlyError(error)); else reload(); }
  const n = fn => (rows || []).filter(fn).length;
  return <>
    <PageHeader eyebrow="Team" title="Team tasks" text="Follow-ups with a clear owner and due date." actions={ws.isManager && <Button onClick={startNew} disabled={!ws.canWrite}><Plus size={16} /> New task</Button>} />
    <Notice type="error" onClose={() => setErr("")}>{err || e1}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <Card><Tabs value={tab} onChange={setTab} options={[["open", "Open", n(t => t.status !== "completed")], ["mine", "Mine", n(t => t.assignee_user_id === ws.user.id && t.status !== "completed")], ["overdue", "Overdue", n(t => t.status !== "completed" && t.due_date && t.due_date < today)], ["done", "Completed", n(t => t.status === "completed")]]} />
      <div className="rc-toolbar"><div className="rc-search"><Search size={16} /><input placeholder="Search tasks…" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search tasks" /></div></div>
      {!rows ? <Loading /> : shown.length ? <div className="rc-list">{shown.map(t => { const mine = t.assignee_user_id === ws.user.id, can = (ws.isManager || mine) && ws.canWrite; return <div key={t.id} className="rc-row">
        <span className="rc-row-icon rc-tone-blue"><ClipboardList size={18} /></span>
        <div className="rc-row-main"><h3>{t.title} <Badge tone={PRIORITY_TONE[t.priority]}>{label(t.priority)}</Badge></h3>{t.notes && <p>{t.notes}</p>}
          <div className="rc-row-meta">{ws.memberName(t.assignee_user_id)}{t.department ? " · " + t.department : ""}{t.due_date && <> · Due {fmtDate(t.due_date)}{t.status !== "completed" && t.due_date < today && <strong style={{ color: "var(--red)" }}> · overdue</strong>}</>}</div></div>
        <div className="rc-row-side">{can ? <select className="rc-input" style={{ width: "auto", minHeight: 34, padding: "5px 8px" }} value={t.status} onChange={e => setStatus(t, e.target.value)} aria-label="Task status"><option value="open">Open</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select> : <Badge tone={STATUS_TONE[t.status]}>{label(t.status)}</Badge>}
          {ws.isManager && <Button size="sm" variant="ghost" onClick={() => startEdit(t)} disabled={!ws.canWrite}>Edit</Button>}</div></div>; })}</div>
        : <Empty icon={ClipboardList} title={rows.length ? "Nothing here" : "No tasks yet"} text={ws.isManager ? "Create a task and assign it to someone." : "Tasks assigned to you will appear here."} />}
    </Card>
    <Modal open={open} title={editing ? "Edit task" : "New task"} onClose={() => setOpen(false)}>
      <form className="rc-form" onSubmit={save}>
        <Field label="Task" wide><input required maxLength={160} value={f.title} onChange={set("title")} /></Field>
        <Field label="Assign to"><select value={f.assignee_user_id} onChange={set("assignee_user_id")}><option value="">Unassigned</option>{ws.members.map(m => <option key={m.user_id} value={m.user_id}>{m.user_id === ws.user.id ? "Me" : (m.full_name || m.email)}</option>)}</select></Field>
        <Field label="Due date"><input type="date" value={f.due_date} onChange={set("due_date")} /></Field>
        <Field label="Priority"><select value={f.priority} onChange={set("priority")}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></Field>
        <Field label="Department"><input maxLength={80} value={f.department} onChange={set("department")} /></Field>
        <Field label="Notes" wide><textarea maxLength={2000} value={f.notes} onChange={set("notes")} /></Field>
        <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div></form>
    </Modal>
  </>;
}
export default function Page() { return <AppShell title="Team tasks"><Tasks /></AppShell>; }
