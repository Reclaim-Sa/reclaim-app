"use client";
import { useMemo, useState } from "react";
import { Inbox } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Card, Badge, Empty, Loading, Notice, Button, Field, STATUS_TONE } from "../../components/ui";
import useOrgData from "../../components/useOrgData";
import { useWorkspace, fmtDateTime, label } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

function Requests() {
  const ws = useWorkspace();
  const [items] = useOrgData("stock_items", { order: "name", ascending: true, limit: 5000 });
  const [reqs, e2, reload] = useOrgData("stock_requests", { limit: 500 });
  const [f, setF] = useState({ item: "", qty: "", note: "" }), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const byId = useMemo(() => Object.fromEntries((items || []).map(i => [i.id, i])), [items]);
  async function submit(e) {
    e.preventDefault(); setErr("");
    const qty = Number(f.qty); if (!Number.isSafeInteger(qty) || qty <= 0) { setErr("Enter a whole number greater than 0."); return; }
    setBusy(true);
    const { error } = await ws.db.from("stock_requests").insert({ organisation_id: ws.orgId, stock_item_id: f.item, quantity: qty, note: f.note.trim() || null, requested_by: ws.user.id });
    setBusy(false);
    if (error) { setErr(friendlyError(error)); return; }
    setOk("Request sent to your managers."); setF({ item: "", qty: "", note: "" }); reload();
  }
  async function review(r, approve) {
    const { error } = await ws.db.rpc("review_stock_request", { p_request: r.id, p_approve: approve });
    if (error) setErr(friendlyError(error)); else { setOk(approve ? "Request approved." : "Request declined."); reload(); }
  }
  return <>
    <PageHeader eyebrow="Stock" title="Stock requests" text="Staff ask for stock; managers approve or decline. Approving doesn't move stock by itself: issue it on Receive & issue." />
    <Notice type="error" onClose={() => setErr("")}>{err || e2}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <div className="rc-grid rc-split">
      <Card title="Request stock">{!items ? <Loading /> : <form className="rc-form" onSubmit={submit}>
        <Field label="Item" wide><select required value={f.item} onChange={e => setF(x => ({ ...x, item: e.target.value }))}><option value="">Choose an item…</option>{items.map(i => <option key={i.id} value={i.id}>{i.name} · {i.quantity} {i.unit} available</option>)}</select></Field>
        <Field label="Quantity"><input required type="number" min="1" step="1" value={f.qty} onChange={e => setF(x => ({ ...x, qty: e.target.value }))} /></Field>
        <Field label="What is it for?"><input maxLength={500} value={f.note} onChange={e => setF(x => ({ ...x, note: e.target.value }))} /></Field>
        <div className="rc-form-actions"><Button type="submit" busy={busy} disabled={!ws.canWrite || !items.length}>Send request</Button></div></form>}</Card>
      <Card title="Requests">{!reqs ? <Loading /> : reqs.length ? <div className="rc-list">{reqs.map(r => <div key={r.id} className="rc-row">
        <div className="rc-row-main"><h3>{r.quantity} × {byId[r.stock_item_id]?.name || "Item"} <Badge tone={STATUS_TONE[r.status]}>{label(r.status)}</Badge></h3>
          <div className="rc-row-meta">{ws.memberName(r.requested_by)} · {fmtDateTime(r.created_at)}{r.note ? " · " + r.note : ""}</div></div>
        {r.status === "pending" && ws.isManager && <div className="rc-row-side"><Button size="sm" variant="secondary" onClick={() => review(r, false)} disabled={!ws.canWrite}>Decline</Button><Button size="sm" onClick={() => review(r, true)} disabled={!ws.canWrite}>Approve</Button></div>}</div>)}</div>
        : <Empty icon={Inbox} title="No requests yet" />}</Card>
    </div>
  </>;
}
export default function Page() { return <AppShell title="Stock requests"><Requests /></AppShell>; }
