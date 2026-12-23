"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthLayout from "../../components/AuthLayout";
import Logo from "../../components/Logo";
import { Button, Notice, Loading } from "../../components/ui";
import { useWorkspace } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

function Join() {
  const ws = useWorkspace(); const router = useRouter(); const q = useSearchParams();
  const token = q.get("token") || "";
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { document.title = "Join a workspace · RECLAIM"; }, []);
  const here = "/join?token=" + encodeURIComponent(token);
  async function accept() {
    setBusy(true); setErr("");
    const { data, error } = await ws.db.rpc("accept_invitation", { p_token: token });
    if (error) { setErr(friendlyError(error)); setBusy(false); return; }
    await ws.reloadOrgs(); ws.selectOrg(data); router.replace("/dashboard");
  }
  if (!token) return <AuthLayout><Logo /><h1>Invitation link missing</h1><p>Open the full link from your invitation, or ask your manager to send a new one.</p></AuthLayout>;
  if (!ws.ready) return <AuthLayout><Loading /></AuthLayout>;
  if (!ws.user) return <AuthLayout><Logo /><h1>You've been invited</h1><p>Create an account or sign in <strong>with the email address the invitation was sent to</strong>, then you'll join your team's workspace.</p>
    <div style={{ display: "grid", gap: 10 }}><Link className="rc-btn rc-btn-primary" href={"/signup?next=" + encodeURIComponent(here)}>Create account</Link><Link className="rc-btn rc-btn-secondary" href={"/login?next=" + encodeURIComponent(here)}>I already have an account</Link></div></AuthLayout>;
  return <AuthLayout><Logo /><h1>Join your team</h1><p>You're signed in as <strong>{ws.user.email}</strong>.</p>
    <Notice type="error">{err}</Notice>
    <Button busy={busy} className="rc-btn-block" onClick={accept}>Accept invitation</Button>
    <div className="rc-auth-links"><button className="rc-btn rc-btn-ghost" onClick={async () => { await ws.db.auth.signOut(); }}>Use a different account</button></div></AuthLayout>;
}
export default function Page() { return <Suspense><Join /></Suspense>; }
