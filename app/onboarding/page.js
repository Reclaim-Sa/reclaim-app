"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthLayout from "../../components/AuthLayout";
import Logo from "../../components/Logo";
import { Button, Field, Notice, Loading } from "../../components/ui";
import { useWorkspace, CURRENCIES } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

export default function Onboarding() {
  const ws = useWorkspace(); const router = useRouter();
  const [name, setName] = useState(""), [currency, setCurrency] = useState("ZAR"), [country, setCountry] = useState("South Africa");
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { document.title = "Set up your workspace · RECLAIM"; }, []);
  useEffect(() => { if (ws.ready && !ws.user && ws.configured) router.replace("/login?next=/onboarding"); }, [ws.ready, ws.user, ws.configured, router]);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr("");
    const { data, error } = await ws.db.rpc("create_organisation", { p_name: name.trim(), p_currency: currency, p_country: country.trim() || null });
    if (error) { setErr(friendlyError(error)); setBusy(false); return; }
    await ws.reloadOrgs(); ws.selectOrg(data); router.replace("/dashboard?welcome=1");
  }
  if (!ws.ready || !ws.user) return <AuthLayout><Loading /></AuthLayout>;
  return <AuthLayout><Logo /><h1>Set up your workspace</h1><p>This is your business's private space. You can invite your team next.</p>
    {ws.orgs.length > 0 && <Notice>You already belong to {ws.orgs.length === 1 ? "a workspace" : ws.orgs.length + " workspaces"}. <a className="rc-link" href="/dashboard">Open it</a> or create another below.</Notice>}
    <Notice type="error">{err}</Notice>
    <form onSubmit={submit}>
      <Field label="Business name"><input required minLength={2} maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Smile Dental Practice" /></Field>
      <Field label="Country"><input value={country} onChange={e => setCountry(e.target.value)} maxLength={80} /></Field>
      <Field label="Currency" hint="Used for losses and recoveries. You can change it later."><select value={currency} onChange={e => setCurrency(e.target.value)}>{CURRENCIES.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></Field>
      <Button type="submit" busy={busy} className="rc-btn-block">Create workspace and start trial</Button>
    </form></AuthLayout>;
}
