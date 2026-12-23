"use client";
import { useMemo, useState } from "react";
import { Truck, Plus, Search } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Card, Badge, Empty, Loading, Notice, Button, Field, Modal, Tabs, STATUS_TONE, PRIORITY_TONE } from "../../components/ui";
import useOrgData from "../../components/useOrgData";
import { useWorkspace, fmtDate, label } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

const TYPES = ["Missing parcel", "Late delivery", "Damaged parcel", "Wrong address", "Incorrect items", "Short delivery", "Other"];
const blank = { title: "", issue_type: TYPES[0], courier: "", tracking_number: "", owner_user_id: "", priority: "medium", status: "open", description: "" };

function Couriers() {
  const ws = useWorkspace();
  const [rows, e1, reload] = useOrgData("courier_issues");
  const [tab, setTab] = useState("active"), [query, setQuery] = useState(""), [open, setOpen] = useState(false), [editing, setEditing] = useState(null), [f, setF] = useState(blank), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const shown = useMemo(() => (rows || []).filter(r => (tab === "all" || (tab === "active" ? r.status !== "resolved" : r.status === "resolved")) && [r.title, r.courier, r.tracking_number, r.description].join(" ").toLowerCase().includes(query.toLowerCase())), [rows, tab, query]);
  function startNew() { setF(blank); setEditing(null); setOpen(true); }
  function startEdit(r) { setF({ ...blank, ...Object.fromEntries(Object.keys(blank).map(k => [k, r[k] ?? ""])) }); setEditing(r); setOpen(true); }
  async function save(e) {
    e.preventDefault(); setBusy(true); setErr("");
    const p = { title: f.title.trim(), issue_type: f.issue_type, courier: f.courier.trim() || null, tracking_number: f.tracking_number.trim() || null, owner_user_id: f.owner_user_id || null, priority: f.priority, description: f.description.trim() || null };
    const r = editing ? await ws.db.from("courier_issues").update({ ...p, status: f.status }).eq("id", editing.id).eq("organisation_id", ws.orgId)
      : await ws.db.from("courier_issues").insert({ ...p, organisation_id: ws.orgId, created_by: ws.user.id, owner_user_id: ws.isManager ? p.owner_user_id : null });
    setBusy(false);
    if (r.error) { setErr(friendlyError(r.error)); return; }
    setOpen(false); setOk(editing ? "Issue updated." : "Issue reported."); reload();
  }
  const count = s => (rows || []).filter(r => s === "active" ? r.status !== "resolved" : r.status === "resolved").length;
  return <>
    <PageHeader eyebrow="Deliveries" title="Courier issues" text="Missing, late, damaged or incorrect deliveries, with who is following up. If money is owed, also open a recovery case."
      actions={<Button onClick={startNew} disabled={!ws.canWrite}><Plus size={16} /> Report an issue</Button>} />
    <Notice type="error" onClose={() => setErr("")}>{err || e1}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <Card><Tabs value={tab} onChange={setTab} options={[["active", "Open", count("active")], ["resolved", "Resolved", count("resolved")], ["all", "All", (rows || []).length]]} />
      <div className="rc-toolbar"><div className="rc-search"><Search size={16} /><input placeholder="Search courier, tracking number…" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search courier issues" /></div></div>
      {!rows ? <Loading /> : shown.length ? <div className="rc-list">{shown.map(r => <div key={r.id} className="rc-row">
        <span className="rc-row-icon rc-tone-purple"><Truck size={18} /></span>
        <div className="rc-row-main"><h3>{r.title} <Badge tone={PRIORITY_TONE[r.priority]}>{label(r.priority)}</Badge></h3>
          <p>{r.issue_type}{r.courier ? " · " + r.courier : ""}{r.tracking_number ? " · " + r.tracking_number : ""}</p>
          <div className="rc-row-meta">{ws.memberName(r.owner_user_id)} · Reported {fmtDate(r.created_at)}</div></div>
        <div className="rc-row-side"><Badge tone={STATUS_TONE[r.status]}>{label(r.status)}</Badge>{ws.isManager && <Button size="sm" variant="ghost" onClick={() => startEdit(r)} disabled={!ws.canWrite}>Update</Button>}</div></div>)}</div>
        : <Empty icon={Truck} title={rows.length ? "Nothing here" : "No courier issues"} text="Log a problem as soon as it happens so it isn't forgotten." />}
    </Card>
    <Modal open={open} title={editing ? "Update courier issue" : "Report a courier issue"} onClose={() => setOpen(false)}>
      <form className="rc-form" onSubmit={save}>
        <Field label="Title" wide><input required maxLength={160} value={f.title} onChange={set("title")} placeholder="e.g. Glove delivery not received" /></Field>
        <Field label="Type"><select value={f.issue_type} onChange={set("issue_type")}>{TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Priority"><select value={f.priority} onChange={set("priority")}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></Field>
        <Field label="Courier"><input maxLength={80} value={f.courier} onChange={set("courier")} /></Field>
        <Field label="Tracking number"><input maxLength={80} value={f.tracking_number} onChange={set("tracking_number")} /></Field>
        {ws.isManager && <Field label="Responsible person"><select value={f.owner_user_id} onChange={set("owner_user_id")}><option value="">Unassigned</option>{ws.members.map(m => <option key={m.user_id} value={m.user_id}>{m.user_id === ws.user.id ? "Me" : (m.full_name || m.email)}</option>)}</select></Field>}
        {editing && <Field label="Status"><select value={f.status} onChange={set("status")}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></Field>}
        <Field label="Details" wide><textarea maxLength={2000} value={f.description} onChange={set("description")} /></Field>
        <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div></form>
    </Modal>
  </>;
}
export default function Page() { return <AppShell title="Courier issues"><Couriers /></AppShell>; }
