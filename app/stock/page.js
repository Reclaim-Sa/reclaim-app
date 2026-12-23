"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Package, Plus, Search, ScanLine, Camera, Upload, ArrowDownUp } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Card, Badge, Empty, Loading, Notice, Tabs, Button, Modal, Field } from "../../components/ui";
import { useWorkspace } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

const blank = { name: "", sku: "", category: "", quantity: "0", reorder_level: "5", unit: "units", supplier: "", location: "" };

// Minimal CSV parser (handles quoted values and commas inside quotes)
function parseCsv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ""));
}

function Stock() {
  const ws = useWorkspace(); const q = useSearchParams();
  const [items, setItems] = useState(null), [err, setErr] = useState(""), [ok, setOk] = useState(""), [filter, setFilter] = useState(q.get("filter") === "low" ? "low" : "all"), [query, setQuery] = useState("");
  const [form, setForm] = useState(blank), [editing, setEditing] = useState(null), [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false), [preview, setPreview] = useState(null);
  const [scanOpen, setScanOpen] = useState(false), [scanMsg, setScanMsg] = useState(""); const video = useRef(null), stream = useRef(null), timer = useRef(null);

  const load = useCallback(async () => {
    if (!ws.db || !ws.orgId) return;
    const { data, error } = await ws.db.from("stock_items").select("*").eq("organisation_id", ws.orgId).order("name").limit(5000);
    if (error) setErr(friendlyError(error)); else setItems(data);
  }, [ws.db, ws.orgId]);
  useEffect(() => { load(); }, [load]);

  const low = (items || []).filter(i => i.quantity <= i.reorder_level);
  const shown = useMemo(() => (items || []).filter(i => (filter === "all" || (filter === "low" ? i.quantity <= i.reorder_level : i.quantity > i.reorder_level))
    && [i.name, i.sku, i.supplier, i.location, i.category].join(" ").toLowerCase().includes(query.toLowerCase())), [items, filter, query]);
  const set = k => e => setForm(x => ({ ...x, [k]: e.target.value }));

  function startNew() { setForm(blank); setEditing(null); setOpen(true); }
  function startEdit(i) { setForm({ name: i.name, sku: i.sku, category: i.category || "", quantity: String(i.quantity), reorder_level: String(i.reorder_level), unit: i.unit, supplier: i.supplier || "", location: i.location || "" }); setEditing(i); setOpen(true); }
  async function save(e) {
    e.preventDefault(); setErr("");
    const qty = Number(form.quantity), re = Number(form.reorder_level);
    if (!Number.isSafeInteger(re) || re < 0 || (!editing && (!Number.isSafeInteger(qty) || qty < 0))) { setErr("Quantities must be whole numbers of 0 or more."); return; }
    setBusy(true);
    const base = { name: form.name.trim(), sku: form.sku.trim(), category: form.category.trim() || "Other", reorder_level: re, unit: form.unit.trim() || "units", supplier: form.supplier.trim() || null, location: form.location.trim() || null };
    const r = editing
      ? await ws.db.from("stock_items").update({ ...base, updated_at: new Date().toISOString() }).eq("id", editing.id).eq("organisation_id", ws.orgId)
      : await ws.db.from("stock_items").insert({ ...base, quantity: qty, organisation_id: ws.orgId });
    setBusy(false);
    if (r.error) { setErr(friendlyError(r.error)); return; }
    setOpen(false); setOk(editing ? "Item updated." : "Item added."); load();
  }
  async function remove(i) {
    if (!window.confirm(`Delete "${i.name}"? This is only possible if it has no stock history.`)) return;
    const { error } = await ws.db.from("stock_items").delete().eq("id", i.id).eq("organisation_id", ws.orgId);
    if (error) setErr(/foreign key|violates/i.test(error.message) ? "This item has stock history, requests or orders, so it can't be deleted. Set its reorder level to 0 instead." : friendlyError(error));
    else { setOpen(false); setOk("Item deleted."); load(); }
  }

  function onFile(e) {
    const file = e.target.files?.[0]; if (!file) return;
    if (file.size > 2_000_000) { setErr("That file is too large. Use a CSV under 2 MB."); return; }
    const rd = new FileReader();
    rd.onload = () => {
      const rows = parseCsv(String(rd.result || ""));
      if (rows.length < 2) { setErr("The file has no rows to import."); return; }
      const head = rows[0].map(h => h.trim().toLowerCase());
      const col = n => head.findIndex(h => n.includes(h));
      const ix = { name: col(["name", "item", "product", "description"]), sku: col(["sku", "code", "product code", "barcode"]), quantity: col(["quantity", "qty", "on hand", "stock"]),
        reorder_level: col(["reorder level", "reorder", "minimum", "min"]), unit: col(["unit", "units", "uom"]), category: col(["category"]), supplier: col(["supplier"]), location: col(["location", "bin"]) };
      if (ix.name < 0 || ix.sku < 0) { setErr("The first row must include column names, with at least 'Name' and 'SKU'."); return; }
      const existing = new Set((items || []).map(i => i.sku.toLowerCase()));
      const list = rows.slice(1).map(r => { const g = k => ix[k] >= 0 ? (r[ix[k]] || "").trim() : "";
        const qn = parseInt(g("quantity") || "0", 10), rn = parseInt(g("reorder_level") || "0", 10);
        const item = { name: g("name"), sku: g("sku"), quantity: Number.isFinite(qn) && qn >= 0 ? qn : 0, reorder_level: Number.isFinite(rn) && rn >= 0 ? rn : 0, unit: g("unit") || "units", category: g("category") || "Other", supplier: g("supplier") || null, location: g("location") || null };
        item.problem = !item.name || !item.sku ? "Missing name or SKU" : existing.has(item.sku.toLowerCase()) ? "SKU already exists" : ""; existing.add(item.sku.toLowerCase()); return item; });
      setPreview(list.slice(0, 2000));
    };
    rd.readAsText(file); e.target.value = "";
  }
  async function runImport() {
    const good = preview.filter(p => !p.problem).map(({ problem, ...r }) => ({ ...r, organisation_id: ws.orgId }));
    if (!good.length) return; setBusy(true); setErr("");
    for (let i = 0; i < good.length; i += 200) {
      const { error } = await ws.db.from("stock_items").insert(good.slice(i, i + 200));
      if (error) { setBusy(false); setErr(`Imported ${i} items, then stopped: ${friendlyError(error)}`); load(); return; }
    }
    setBusy(false); setImportOpen(false); setPreview(null); setOk(`${good.length} items imported.`); load();
  }

  function stopScan() { clearInterval(timer.current); stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; setScanOpen(false); }
  useEffect(() => () => { clearInterval(timer.current); stream.current?.getTracks().forEach(t => t.stop()); }, []);
  async function startScan() {
    if (!("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia) { setErr("Camera scanning isn't supported in this browser. Use a handheld scanner in the search box, or type the code."); return; }
    try {
      const det = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "code_128", "code_39", "upc_a", "upc_e", "itf", "qr_code"] });
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      setScanOpen(true); setScanMsg("Point the camera at the barcode.");
      requestAnimationFrame(async () => {
        if (!video.current) return stopScan(); video.current.srcObject = stream.current; await video.current.play().catch(() => {});
        timer.current = setInterval(async () => { try { const codes = await det.detect(video.current); if (codes.length) { const code = codes[0].rawValue.trim(); setQuery(code); setFilter("all"); stopScan(); } } catch { /* keep trying */ } }, 400);
      });
    } catch (e2) { setErr("Camera unavailable: " + e2.message); stopScan(); }
  }

  return <>
    <PageHeader eyebrow="Stock" title="Stock items" text="Quantities change only through receiving, issuing or approved stock takes, so every change is on record."
      actions={ws.isManager && <><Button variant="secondary" onClick={() => setImportOpen(true)} disabled={!ws.canWrite}><Upload size={16} /> Import CSV</Button><Button onClick={startNew} disabled={!ws.canWrite}><Plus size={16} /> Add item</Button></>} />
    <Notice type="error" onClose={() => setErr("")}>{err}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <Card>
      <Tabs value={filter} onChange={setFilter} options={[["all", "All items", (items || []).length], ["low", "Low stock", low.length], ["ok", "In stock", (items || []).length - low.length]]} />
      <div className="rc-toolbar"><div className="rc-search"><Search size={16} /><input placeholder="Search or scan a code…" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search stock" /></div>
        <Button variant="secondary" onClick={startScan}><Camera size={16} /> Scan</Button><Link className="rc-btn rc-btn-secondary" href="/stock/movements"><ArrowDownUp size={16} /> Receive / issue</Link></div>
      {!items ? <Loading /> : shown.length ? <div className="rc-table-wrap"><table className="rc-table"><thead><tr><th>Item</th><th className="rc-table-hide-sm">SKU</th><th className="rc-table-hide-sm">Location</th><th className="rc-num">On hand</th><th className="rc-num rc-table-hide-sm">Reorder at</th><th>Status</th>{ws.isManager && <th></th>}</tr></thead>
        <tbody>{shown.map(i => <tr key={i.id}><td><div className="rc-strong">{i.name}</div><div className="rc-small rc-muted">{i.category}{i.supplier ? " · " + i.supplier : ""}</div></td>
          <td className="rc-table-hide-sm">{i.sku}</td><td className="rc-table-hide-sm">{i.location || "—"}</td><td className="rc-num rc-strong">{i.quantity} <span className="rc-muted rc-small">{i.unit}</span></td>
          <td className="rc-num rc-table-hide-sm">{i.reorder_level}</td><td>{i.quantity === 0 ? <Badge tone="red">Out of stock</Badge> : i.quantity <= i.reorder_level ? <Badge tone="amber">Reorder</Badge> : <Badge tone="green">OK</Badge>}</td>
          {ws.isManager && <td className="rc-num"><Button size="sm" variant="ghost" onClick={() => startEdit(i)} disabled={!ws.canWrite}>Edit</Button></td>}</tr>)}</tbody></table></div>
        : <Empty icon={items.length ? ScanLine : Package} title={items.length ? "No items match" : "No stock items yet"} text={items.length ? "Check the code or try another search." : "Add items one by one, or import a CSV from Excel."}
          action={!items.length && ws.isManager && <Button onClick={startNew} disabled={!ws.canWrite}><Plus size={16} /> Add your first item</Button>} />}
    </Card>

    <Modal open={open} title={editing ? "Edit item" : "Add stock item"} onClose={() => setOpen(false)}>
      <form className="rc-form" onSubmit={save}>
        <Field label="Item name" wide><input required maxLength={160} value={form.name} onChange={set("name")} /></Field>
        <Field label="SKU / product code"><input required maxLength={80} value={form.sku} onChange={set("sku")} /></Field>
        <Field label="Category"><input maxLength={80} value={form.category} onChange={set("category")} placeholder="e.g. Consumables" /></Field>
        {editing ? <Field label="On hand" hint="Change quantities through Receive / issue"><input value={`${editing.quantity} ${editing.unit}`} disabled /></Field>
          : <Field label="Opening quantity"><input type="number" min="0" step="1" value={form.quantity} onChange={set("quantity")} /></Field>}
        <Field label="Reorder level" hint="Flag as low at or below this"><input type="number" min="0" step="1" value={form.reorder_level} onChange={set("reorder_level")} /></Field>
        <Field label="Unit"><input maxLength={30} value={form.unit} onChange={set("unit")} placeholder="boxes, units, litres" /></Field>
        <Field label="Location"><input maxLength={80} value={form.location} onChange={set("location")} /></Field>
        <Field label="Supplier" wide><input maxLength={160} value={form.supplier} onChange={set("supplier")} /></Field>
        <div className="rc-form-actions">{editing && <Button type="button" variant="danger" onClick={() => remove(editing)}>Delete</Button>}<span style={{ flex: 1 }} />
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </Modal>
    <Modal open={importOpen} wide title="Import stock from a CSV file" onClose={() => { setImportOpen(false); setPreview(null); }}>
      {!preview ? <div style={{ display: "grid", gap: 14 }}><p className="rc-muted" style={{ margin: 0 }}>In Excel or Google Sheets, save your list as <strong>CSV</strong>. The first row must be column names. Required: <strong>Name</strong>, <strong>SKU</strong>. Optional: Quantity, Reorder level, Unit, Category, Supplier, Location.</p>
        <label className="rc-btn rc-btn-primary" style={{ width: "fit-content" }}><Upload size={16} /> Choose CSV file<input type="file" accept=".csv,text/csv" hidden onChange={onFile} /></label></div>
        : <><p className="rc-muted">{preview.filter(p => !p.problem).length} ready to import{preview.some(p => p.problem) ? `, ${preview.filter(p => p.problem).length} will be skipped` : ""}.</p>
          <div className="rc-table-wrap" style={{ maxHeight: 320, overflowY: "auto" }}><table className="rc-table"><thead><tr><th>Name</th><th>SKU</th><th className="rc-num">Qty</th><th className="rc-num">Reorder</th><th></th></tr></thead>
            <tbody>{preview.slice(0, 300).map((p, n) => <tr key={n}><td>{p.name}</td><td>{p.sku}</td><td className="rc-num">{p.quantity}</td><td className="rc-num">{p.reorder_level}</td><td>{p.problem ? <Badge tone="red">{p.problem}</Badge> : <Badge tone="green">Ready</Badge>}</td></tr>)}</tbody></table></div>
          <div className="rc-form-actions"><Button variant="secondary" onClick={() => setPreview(null)}>Choose another file</Button><Button busy={busy} onClick={runImport} disabled={!preview.some(p => !p.problem)}>Import {preview.filter(p => !p.problem).length} items</Button></div></>}
    </Modal>
    <Modal open={scanOpen} title="Scan a barcode" onClose={stopScan}><video ref={video} playsInline muted style={{ width: "100%", borderRadius: 12, background: "#000" }} /><p className="rc-muted">{scanMsg}</p></Modal>
  </>;
}
export default function Page() { return <AppShell title="Stock"><Suspense><Stock /></Suspense></AppShell>; }
