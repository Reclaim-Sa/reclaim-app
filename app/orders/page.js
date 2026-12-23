"use client";
import { useMemo, useState } from "react";
import { ShoppingCart, Plus } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Card, Badge, Empty, Loading, Notice, Button, Field, Modal, STATUS_TONE } from "../../components/ui";
import useOrgData from "../../components/useOrgData";
import { useWorkspace, fmtDate, label } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

function Orders() {
  const ws = useWorkspace();
  const [items] = useOrgData("stock_items", { order: "name", ascending: true, limit: 5000 });
  const [orders, e2, reload] = useOrgData("purchase_orders", { limit: 500 });
  const [open, setOpen] = useState(false), [f, setF] = useState({ item: "", supplier: "", ref: "", qty: "", note: "" }), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const byId = useMemo(() => Object.fromEntries((items || []).map(i => [i.id, i])), [items]);
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  async function submit(e) {
    e.preventDefault(); setErr("");
    const qty = Number(f.qty); if (!Number.isSafeInteger(qty) || qty <= 0) { setErr("Enter a whole number greater than 0."); return; }
    setBusy(true);
    const { error } = await ws.db.from("purchase_orders").insert({ organisation_id: ws.orgId, stock_item_id: f.item, supplier: f.supplier.trim(), order_reference: f.ref.trim(), ordered_quantity: qty, note: f.note.trim() || null, created_by: ws.user.id });
    setBusy(false);
    if (error) { setErr(friendlyError(error)); return; }
    setOpen(false); setOk("Order recorded. When it arrives, receive it on the Receive & issue page."); setF({ item: "", supplier: "", ref: "", qty: "", note: "" }); reload();
  }
  return <>
    <PageHeader eyebrow="Stock" title="Purchase orders" text="Keep track of what you've ordered and from whom. If a delivery is wrong, report it as a recovery case."
      actions={ws.isManager && <Button onClick={() => setOpen(true)} disabled={!ws.canWrite || !items?.length}><Plus size={16} /> New order</Button>} />
    <Notice type="error" onClose={() => setErr("")}>{err || e2}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <Card>{!orders ? <Loading /> : orders.length ? <div className="rc-table-wrap"><table className="rc-table"><thead><tr><th>Order</th><th>Item</th><th className="rc-num">Qty</th><th className="rc-table-hide-sm">Supplier</th><th>Status</th><th className="rc-table-hide-sm">Date</th></tr></thead>
      <tbody>{orders.map(o => <tr key={o.id}><td className="rc-strong">{o.order_reference}</td><td>{byId[o.stock_item_id]?.name || "Item"}</td><td className="rc-num">{o.ordered_quantity}</td><td className="rc-table-hide-sm">{o.supplier}</td><td><Badge tone={STATUS_TONE[o.status]}>{label(o.status)}</Badge></td><td className="rc-table-hide-sm rc-small">{fmtDate(o.created_at)}</td></tr>)}</tbody></table></div>
      : <Empty icon={ShoppingCart} title="No purchase orders yet" text={items?.length ? "Record orders so your team knows what's on the way." : "Add stock items first, then record orders for them."} />}</Card>
    <Modal open={open} title="New purchase order" onClose={() => setOpen(false)}>
      <form className="rc-form" onSubmit={submit}>
        <Field label="Item" wide><select required value={f.item} onChange={set("item")}><option value="">Choose an item…</option>{(items || []).map(i => <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>)}</select></Field>
        <Field label="Supplier"><input required maxLength={160} value={f.supplier} onChange={set("supplier")} /></Field>
        <Field label="Order reference"><input required maxLength={120} value={f.ref} onChange={set("ref")} /></Field>
        <Field label="Quantity ordered"><input required type="number" min="1" step="1" value={f.qty} onChange={set("qty")} /></Field>
        <Field label="Note"><input maxLength={500} value={f.note} onChange={set("note")} /></Field>
        <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" busy={busy}>Save order</Button></div></form>
    </Modal>
  </>;
}
export default function Page() { return <AppShell title="Purchase orders"><Orders /></AppShell>; }
