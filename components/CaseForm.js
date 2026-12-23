"use client";
import { useState } from "react";
import { Button, Field, Notice } from "./ui";
import { useWorkspace } from "../lib/workspace";
import { friendlyError } from "../lib/supabase";

export const ISSUE_TYPES = [
  ["courier", "Incorrect supplier delivery"], ["courier", "Short delivery (items missing)"], ["courier", "Damaged in delivery"], ["courier", "Late or lost delivery"],
  ["stock", "Damaged or expired stock"], ["stock", "Stock discrepancy"], ["finance", "Credit note outstanding"], ["finance", "Overcharged on invoice"],
  ["finance", "Missing invoice"], ["task", "Other problem"],
];

export default function CaseForm({ onDone, onCancel }) {
  const ws = useWorkspace();
  const [f, setF] = useState({ issue: ISSUE_TYPES[0][1], title: "", description: "", supplier: "", reference: "", expected: "", received: "", priority: "medium", loss: "", due: "", assignee: "", department: "" });
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  async function submit(e) {
    e.preventDefault(); setErr("");
    const loss = f.loss === "" ? 0 : Number(f.loss);
    if (!Number.isFinite(loss) || loss < 0) { setErr("Estimated loss must be a positive number."); return; }
    setBusy(true);
    const cat = ISSUE_TYPES.find(x => x[1] === f.issue)?.[0] || "task";
    const { data, error } = await ws.db.rpc("create_recovery_case", { p_org: ws.orgId, p_category: cat, p_issue_type: f.issue, p_title: f.title.trim(),
      p_description: f.description.trim(), p_supplier: f.supplier || null, p_reference: f.reference || null, p_expected: f.expected || null, p_received: f.received || null,
      p_priority: f.priority, p_estimated_loss: loss, p_due_date: f.due || null, p_assigned_to: f.assignee || null, p_department: f.department || null });
    setBusy(false);
    if (error) setErr(friendlyError(error)); else onDone(data);
  }
  return <form className="rc-form" onSubmit={submit}>
    {err && <div className="rc-field-wide"><Notice type="error">{err}</Notice></div>}
    <Field label="What went wrong?"><select value={f.issue} onChange={set("issue")}>{ISSUE_TYPES.map(([, t]) => <option key={t}>{t}</option>)}</select></Field>
    <Field label="Priority"><select value={f.priority} onChange={set("priority")}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></Field>
    <Field label="Short title" wide><input required maxLength={160} value={f.title} onChange={set("title")} placeholder="e.g. 50 large gloves received instead of 30 large + 20 medium" /></Field>
    <Field label="Supplier"><input maxLength={160} value={f.supplier} onChange={set("supplier")} /></Field>
    <Field label="Invoice / order / tracking number"><input maxLength={120} value={f.reference} onChange={set("reference")} /></Field>
    <Field label="What was expected"><input maxLength={1000} value={f.expected} onChange={set("expected")} placeholder="e.g. 30 large, 20 medium" /></Field>
    <Field label="What was received"><input maxLength={1000} value={f.received} onChange={set("received")} placeholder="e.g. 50 large" /></Field>
    <Field label={`Estimated loss (${ws.currency})`} hint="Your best estimate. You can update it later."><input inputMode="decimal" type="number" min="0" step="0.01" value={f.loss} onChange={set("loss")} /></Field>
    <Field label="Follow up by"><input type="date" value={f.due} onChange={set("due")} /></Field>
    {ws.isManager && <Field label="Assign to"><select value={f.assignee} onChange={set("assignee")}><option value="">Decide later</option>{ws.members.map(m => <option key={m.user_id} value={m.user_id}>{m.user_id === ws.user.id ? "Me" : (m.full_name || m.email)}</option>)}</select></Field>}
    <Field label="Department"><input maxLength={80} value={f.department} onChange={set("department")} placeholder="e.g. Receiving" /></Field>
    <Field label="Details" wide><textarea maxLength={4000} value={f.description} onChange={set("description")} placeholder="Anything that will help whoever follows this up." /></Field>
    <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" busy={busy} disabled={!ws.canWrite}>Report problem</Button></div>
  </form>;
}

