"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Card, Badge, Notice, Button, Field } from "../../components/ui";
import { useWorkspace, CURRENCIES, fmtDate, label } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";
import { PLANS, CONTACT_EMAIL, price } from "../../lib/plans";

function Settings() {
  const ws = useWorkspace();
  const me = ws.members.find(m => m.user_id === ws.user.id);
  const [org, setOrg] = useState({ name: "", currency: "ZAR", country: "" }), [name, setName] = useState(""), [confirm, setConfirm] = useState("");
  const [err, setErr] = useState(""), [ok, setOk] = useState(""), [busy, setBusy] = useState("");
  useEffect(() => { if (ws.org) setOrg({ name: ws.org.name, currency: ws.org.currency || "ZAR", country: ws.org.country || "" }); }, [ws.org]);
  useEffect(() => { setName(me?.full_name || ""); }, [me?.full_name]);
  async function rpc(key, fn, args, msg, after) { setBusy(key); setErr(""); setOk(""); const { error } = await ws.db.rpc(fn, args); setBusy(""); if (error) setErr(friendlyError(error)); else { setOk(msg); after && (await after()); } }
  const cur = ws.currency === "USD" ? "USD" : "ZAR";
  const plan = ws.sub?.plan, status = ws.sub?.status;
  const request = p => { const subject = `RECLAIM ${p.name} plan for ${ws.org?.name}`; const body = `Hi,\n\nWe'd like to start the ${p.name} plan (${price(p, cur)} per month) for "${ws.org?.name}".\n\nBilling contact: ${ws.user.email}\nWorkspace reference: ${ws.orgId}\n\nPlease send the invoice.\n`;
    return CONTACT_EMAIL ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` : null; };
  return <>
    <PageHeader eyebrow="Settings" title="Settings" text="Your profile, workspace details and plan." />
    <Notice type="error" onClose={() => setErr("")}>{err}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <div className="rc-grid rc-grid-2">
      <Card title="Your profile" text="Your name is shown to your team on cases and tasks.">
        <form className="rc-form" onSubmit={e => { e.preventDefault(); rpc("name", "update_my_name", { p_org: ws.orgId, p_full_name: name }, "Name saved.", ws.reloadDetails); }}>
          <Field label="Full name" wide><input maxLength={120} value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="Email" wide><input value={ws.user.email} disabled /></Field>
          <div className="rc-form-actions"><a className="rc-btn rc-btn-secondary" href="/forgot-password">Change password</a><Button type="submit" busy={busy === "name"}>Save</Button></div></form>
      </Card>
      <Card title="Workspace" text={ws.isAdmin ? "Owners and admins can change these." : "Only owners and admins can change these."}>
        <form className="rc-form" onSubmit={e => { e.preventDefault(); rpc("org", "update_organisation", { p_org: ws.orgId, p_name: org.name, p_currency: org.currency, p_country: org.country }, "Workspace saved.", ws.reloadOrgs); }}>
          <Field label="Business name" wide><input required minLength={2} maxLength={120} value={org.name} disabled={!ws.isAdmin} onChange={e => setOrg(x => ({ ...x, name: e.target.value }))} /></Field>
          <Field label="Country"><input maxLength={80} value={org.country} disabled={!ws.isAdmin} onChange={e => setOrg(x => ({ ...x, country: e.target.value }))} /></Field>
          <Field label="Currency"><select value={org.currency} disabled={!ws.isAdmin} onChange={e => setOrg(x => ({ ...x, currency: e.target.value }))}>{CURRENCIES.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></Field>
          {ws.isAdmin && <div className="rc-form-actions"><Button type="submit" busy={busy === "org"}>Save</Button></div>}</form>
      </Card>
    </div>
    <div id="billing" />
    <Card title="Plan & billing" text={status === "trialing" ? `Free trial · ends ${fmtDate(ws.sub?.trial_ends_at)}` : `${label(plan || "")} plan · ${label(status || "")}${ws.sub?.current_period_end ? " · paid until " + fmtDate(ws.sub.current_period_end) : ""}`}
      actions={<Badge tone={ws.canWrite ? "green" : "amber"}>{ws.canWrite ? (status === "trialing" ? `${ws.trialDaysLeft} days left` : "Active") : "Read-only"}</Badge>}>
      <p className="rc-muted rc-small" style={{ marginTop: 0 }}>Prices are per workspace, per month{cur === "ZAR" ? ", in rand" : ", in US dollars"}. We invoice monthly; pay by EFT or card. You can cancel any time, and your data stays readable.</p>
      <div className="rc-plans">{PLANS.map(p => { const current = plan === p.id && status !== "trialing"; const href = request(p); return <div key={p.id} className={`rc-plan${p.featured ? " featured" : ""}`}>
        <h3>{p.name}</h3><div className="rc-price">{p.from ? "from " : ""}{price(p, cur)}<small> / month</small></div><p className="rc-muted rc-small" style={{ margin: 0 }}>{p.users}</p>
        <ul>{p.features.slice(0, 4).map(x => <li key={x}><Check size={16} />{x}</li>)}</ul>
        {current ? <Button variant="secondary" disabled>Your current plan</Button> : !ws.isAdmin ? <Button variant="secondary" disabled>Ask your owner or admin</Button>
          : href ? <a className={`rc-btn ${p.featured ? "rc-btn-primary" : "rc-btn-secondary"}`} href={href}>Choose {p.name}</a> : <Button variant="secondary" disabled>Online billing coming soon</Button>}
      </div>; })}</div>
    </Card>
    {ws.role === "owner" && <Card title="Delete workspace" text="Only possible for an empty workspace with no other members. This can't be undone.">
      <form className="rc-form" onSubmit={e => { e.preventDefault(); if (window.confirm("Delete this workspace permanently?")) rpc("del", "delete_empty_organisation", { p_organisation_id: ws.orgId, p_confirm_name: confirm }, "Workspace deleted.", async () => { await ws.reloadOrgs(); window.location.href = "/dashboard"; }); }}>
        <Field label={`Type the workspace name (${ws.org?.name}) to confirm`} wide><input value={confirm} onChange={e => setConfirm(e.target.value)} /></Field>
        <div className="rc-form-actions"><Button type="submit" variant="danger" busy={busy === "del"} disabled={confirm !== ws.org?.name}>Delete workspace</Button></div></form></Card>}
  </>;
}
export default function Page() { return <AppShell title="Settings"><Settings /></AppShell>; }
