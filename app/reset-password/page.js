"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthLayout from "../../components/AuthLayout";
import Logo from "../../components/Logo";
import { Button, Field, Notice } from "../../components/ui";
import { useWorkspace } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

export default function Reset() {
  const ws = useWorkspace(); const router = useRouter();
  const [pw, setPw] = useState(""), [pw2, setPw2] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState(false);
  useEffect(() => { document.title = "Choose a new password · RECLAIM"; }, []);
  async function submit(e) {
    e.preventDefault(); setErr("");
    if (pw.length < 10) { setErr("Use at least 10 characters."); return; }
    if (pw !== pw2) { setErr("The two passwords don't match."); return; }
    setBusy(true);
    const { error } = await ws.db.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setErr(friendlyError(error)); else { setOk(true); setTimeout(() => router.replace("/dashboard"), 1500); }
  }
  if (ws.ready && !ws.user) return <AuthLayout><Logo /><h1>Link expired</h1><p>This reset link is no longer valid. Request a new one.</p><Link className="rc-btn rc-btn-primary rc-btn-block" href="/forgot-password">Request a new link</Link></AuthLayout>;
  return <AuthLayout><Logo /><h1>Choose a new password</h1><p>You'll stay signed in after saving.</p>
    <Notice type="error">{err}</Notice>{ok && <Notice type="success">Password updated. Opening your workspace…</Notice>}
    <form onSubmit={submit}>
      <Field label="New password" hint="At least 10 characters"><input type="password" autoComplete="new-password" required value={pw} onChange={e => setPw(e.target.value)} /></Field>
      <Field label="Repeat new password"><input type="password" autoComplete="new-password" required value={pw2} onChange={e => setPw2(e.target.value)} /></Field>
      <Button type="submit" busy={busy} className="rc-btn-block" disabled={!ws.user}>Save password</Button>
    </form></AuthLayout>;
}
