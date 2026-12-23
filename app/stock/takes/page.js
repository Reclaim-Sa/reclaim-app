"use client";
import { useMemo, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import AppShell from "../../../components/AppShell";
import { PageHeader, Card, Badge, Empty, Loading, Notice, Button, Field, STATUS_TONE } from "../../../components/ui";
import useOrgData from "../../../components/useOrgData";
import { useWorkspace, fmtDateTime, label } from "../../../lib/workspace";
import { friendlyError } from "../../../lib/supabase";

function Takes() {
  const ws = useWorkspace();
  const [items, e1, reloadItems] = useOrgData("stock_items", { order: "name", ascending: true, limit: 5000 });
  const [counts, e2, reloadCounts] = useOrgData("stock_counts", { limit: 300 });
  const [f, setF] = useState({ item: "", counted: "", note: "" }), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const byId = useMemo(() => Object.fromEntries((items || []).map(i => [i.id, i])), [items]);
  const sel = byId[f.item];
  async function submit(e) {
    e.preventDefault(); setErr(""); setOk("");
    const n = Number(f.counted); if (!Number.isSafeInteger(n) || n < 0) { setErr("Enter the number you counted (0 or more)."); return; }
    setBusy(true);
    const { error } = await ws.db.from("stock_counts").insert({ organisation_id: ws.orgId, stock_item_id: f.item, expected_quantity: sel.quantity, counted_quantity: n, note: f.note.trim() || null, counted_by: ws.user.id });
    setBusy(false);
    if (error) { setErr(friendlyError(error)); return; }
    setOk(n === sel.quantity ? "Count saved. It matches the system." : `Count saved. Difference of ${n - sel.quantity} sent to a manager for review.`); setF({ item: "", counted: "", note: "" }); reloadCounts();
  }
  async function review(c, approve) {
    setErr(""); setOk("");
    const { error } = await ws.db.rpc("review_stock_count", { p_count_id: c.id, p_approve: approve });
    if (error) { setErr(friendlyError(error)); return; }
    setOk(approve ? "Count approved and stock adjusted." : "Count rejected. Stock unchanged."); reloadCounts(); reloadItems();
  }
  const pending = (counts || []).filter(c => c.status === "pending");
  return <>
    <PageHeader eyebrow="Stock" title="Stock takes" text="Count what's on the shelf. Differences never change stock automatically: a manager reviews and approves them." />
    <Notice type="error" onClose={() => setErr("")}>{err || e1 || e2}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <div className="rc-grid rc-grid-2">
      <Card title="Enter a count">
        {!items ? <Loading /> : !items.length ? <Empty title="No stock items yet" /> : <form className="rc-form" onSubmit={submit}>
          <Field label="Item" wide><select required value={f.item} onChange={e => setF(x => ({ ...x, item: e.target.value }))}><option value="">Choose an item…</option>{items.map(i => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}</select></Field>
          <Field label="Counted quantity"><input required type="number" min="0" step="1" value={f.counted} onChange={e => setF(x => ({ ...x, counted: e.target.value }))} /></Field>
          <Field label="Note"><input maxLength={500} value={f.note} onChange={e => setF(x => ({ ...x, note: e.target.value }))} /></Field>
          <div className="rc-form-actions"><Button type="submit" busy={busy} disabled={!ws.canWrite}>Save count</Button></div></form>}
      </Card>
      <Card title={`Waiting for review (${pending.length})`} text={ws.isManager ? "Approving sets stock to the counted number and logs the adjustment." : "A manager will review these."}>
        {!counts ? <Loading /> : counts.length ? <div className="rc-list">{counts.map(c => { const d = c.counted_quantity - c.expected_quantity; return <div key={c.id} className="rc-row">
          <div className="rc-row-main"><h3>{byId[c.stock_item_id]?.name || "Item"} <Badge tone={STATUS_TONE[c.status]}>{label(c.status)}</Badge></h3>
            <p>Expected {c.expected_quantity}, counted {c.counted_quantity} · <strong style={{ color: d ? (d < 0 ? "var(--red)" : "var(--amber)") : "var(--green)" }}>{d === 0 ? "no difference" : (d > 0 ? "+" : "") + d}</strong></p>
            <div className="rc-row-meta">{ws.memberName(c.counted_by)} · {fmtDateTime(c.created_at)}{c.note ? " · " + c.note : ""}</div></div>
          {c.status === "pending" && ws.isManager && <div className="rc-row-side"><Button size="sm" variant="secondary" onClick={() => review(c, false)} disabled={!ws.canWrite}>Reject</Button><Button size="sm" onClick={() => review(c, true)} disabled={!ws.canWrite}>Approve</Button></div>}
        </div>; })}</div> : <Empty icon={ClipboardCheck} title="No counts yet" />}
      </Card>
    </div>
  </>;
}
export default function Page() { return <AppShell title="Stock takes"><Takes /></AppShell>; }
