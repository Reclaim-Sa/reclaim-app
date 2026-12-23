"use client";
import { useMemo, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, History } from "lucide-react";
import AppShell from "../../../components/AppShell";
import { PageHeader, Card, Badge, Empty, Loading, Notice, Button, Field } from "../../../components/ui";
import useOrgData from "../../../components/useOrgData";
import { useWorkspace, fmtDateTime } from "../../../lib/workspace";
import { friendlyError } from "../../../lib/supabase";

function Movements() {
  const ws = useWorkspace();
  const [items, e1, reloadItems] = useOrgData("stock_items", { order: "name", ascending: true, limit: 5000 });
  const [moves, e2, reloadMoves] = useOrgData("stock_movements", { limit: 300 });
  const [f, setF] = useState({ item: "", type: "receive", qty: "", ref: "", note: "" }), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const byId = useMemo(() => Object.fromEntries((items || []).map(i => [i.id, i])), [items]);
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const sel = byId[f.item];
  async function submit(e) {
    e.preventDefault(); setErr(""); setOk("");
    const qty = Number(f.qty); if (!Number.isSafeInteger(qty) || qty <= 0) { setErr("Enter a whole number greater than 0."); return; }
    setBusy(true);
    const { error } = await ws.db.rpc("record_stock_movement", { p_organisation_id: ws.orgId, p_stock_item_id: f.item, p_movement_type: f.type, p_quantity: qty, p_reference: f.ref || null, p_note: f.note || null });
    setBusy(false);
    if (error) { setErr(friendlyError(error)); return; }
    setOk(`${f.type === "receive" ? "Received" : "Issued"} ${qty} ${sel?.unit || ""} of ${sel?.name}.`); setF(x => ({ ...x, qty: "", ref: "", note: "" })); reloadItems(); reloadMoves();
  }
  return <>
    <PageHeader eyebrow="Stock" title="Receive & issue stock" text="Every change records who did it, when, and the quantity before and after." />
    <Notice type="error" onClose={() => setErr("")}>{err || e1 || e2}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <div className="rc-grid rc-split">
      <Card title="Record a movement" text={ws.isManager ? "" : "Only managers can receive or issue stock. You can submit a stock request instead."}>
        {!items ? <Loading /> : !items.length ? <Empty title="No stock items yet" text="Add items on the Stock items page first." /> :
        <form className="rc-form" onSubmit={submit}>
          <Field label="Item" wide><select required value={f.item} onChange={set("item")}><option value="">Choose an item…</option>{items.map(i => <option key={i.id} value={i.id}>{i.name} ({i.sku}) · {i.quantity} {i.unit}</option>)}</select></Field>
          <Field label="Type"><select value={f.type} onChange={set("type")}><option value="receive">Receive (stock in)</option><option value="issue">Issue (stock out)</option></select></Field>
          <Field label="Quantity"><input required type="number" min="1" step="1" value={f.qty} onChange={set("qty")} /></Field>
          <Field label="Reference" hint="Delivery note, invoice or job number"><input maxLength={120} value={f.ref} onChange={set("ref")} /></Field>
          <Field label="Note"><input maxLength={500} value={f.note} onChange={set("note")} /></Field>
          {sel && f.qty && Number(f.qty) > 0 && <p className="rc-small rc-muted rc-field-wide" style={{ margin: 0 }}>After saving: {f.type === "receive" ? sel.quantity + Number(f.qty) : sel.quantity - Number(f.qty)} {sel.unit}</p>}
          <div className="rc-form-actions"><Button type="submit" busy={busy} disabled={!ws.isManager || !ws.canWrite}>{f.type === "receive" ? <ArrowDownToLine size={16} /> : <ArrowUpFromLine size={16} />} Save</Button></div>
        </form>}
      </Card>
      <Card title="Movement history" text="Most recent first">
        {!moves ? <Loading /> : moves.length ? <div className="rc-table-wrap"><table className="rc-table"><thead><tr><th>When</th><th>Item</th><th className="rc-num">Change</th><th className="rc-num rc-table-hide-sm">After</th><th className="rc-table-hide-sm">By</th></tr></thead>
          <tbody>{moves.map(m => <tr key={m.id}><td className="rc-small">{fmtDateTime(m.created_at)}</td><td><div className="rc-strong">{byId[m.stock_item_id]?.name || "Item"}</div><div className="rc-small rc-muted">{m.reference || ""}{m.note ? (m.reference ? " · " : "") + m.note : ""}</div></td>
            <td className="rc-num"><Badge tone={m.movement_type === "receive" ? "green" : "amber"}>{m.movement_type === "receive" ? "+" : "−"}{m.quantity}</Badge></td><td className="rc-num rc-table-hide-sm">{m.quantity_after}</td><td className="rc-small rc-table-hide-sm">{ws.memberName(m.actor_id)}</td></tr>)}</tbody></table></div>
          : <Empty icon={History} title="No movements yet" text="Receiving and issuing stock will show here." />}
      </Card>
    </div>
  </>;
}
export default function Page() { return <AppShell title="Receive & issue"><Movements /></AppShell>; }
