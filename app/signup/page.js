"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthLayout from "../../components/AuthLayout";
import Logo from "../../components/Logo";
import { Button, Field, Notice } from "../../components/ui";
import { useWorkspace } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

function Signup() {
  const ws = useWorkspace(); const router = useRouter(); const q = useSearchParams();
  const next = (q.get("next") || "").startsWith("/") && !(q.get("next") || "").startsWith("//") ? q.get("next") : "/onboarding";
  const [email, setEmail] = useState(q.get("email") || ""), [password, setPassword] = useState(""), [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sent, setSent] = useState(false);
  useEffect(() => { document.title = "Start your free trial · RECLAIM"; }, []);
  useEffect(() => { if (ws.ready && ws.user) router.replace(next); }, [ws.ready, ws.user, next, router]);
  async function submit(e) {
    e.preventDefault(); if (!ws.db) return;
    if (password.length < 10) { setErr("Use at least 10 characters for your password."); return; }
    if (!agree) { setErr("Please accept the Terms and Privacy Notice to continue."); return; }
    setBusy(true); setErr("");
    const { data, error } = await ws.db.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin + next } });
    setBusy(false);
    if (error) { setErr(friendlyError(error)); return; }
    if (data.session) { await ws.reloadOrgs(); router.replace(next); } else setSent(true);
  }
  if (sent) return <AuthLayout><Logo /><h1>Check your email</h1><p>We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account, then you can set up your workspace.</p>
    <Notice>Can't find it? Check your spam folder, or wait a minute and try signing in.</Notice><Link className="rc-btn rc-btn-secondary rc-btn-block" href="/login">Go to sign in</Link></AuthLayout>;
  return <AuthLayout><Logo /><h1>Start your free trial</h1><p>14 days free, no card needed. Set up in about five minutes.</p>
    {!ws.configured && <Notice type="warn">Sign-up is not available on this copy of RECLAIM yet.</Notice>}
    <Notice type="error">{err}</Notice>
    <form onSubmit={submit}>
      <Field label="Work email"><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
      <Field label="Create a password" hint="At least 10 characters"><input type="password" autoComplete="new-password" required minLength={10} value={password} onChange={e => setPassword(e.target.value)} /></Field>
      <label className="rc-check"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /> <span>I agree to the <Link className="rc-link" href="/terms" target="_blank">Terms</Link> and <Link className="rc-link" href="/privacy" target="_blank">Privacy Notice</Link>.</span></label>
      <Button type="submit" busy={busy} className="rc-btn-block" disabled={!ws.configured}>Create account</Button>
    </form>
    <div className="rc-auth-links"><span>Already have an account? <Link href={"/login" + (q.get("next") ? "?next=" + encodeURIComponent(next) : "")}>Sign in</Link></span></div>
  </AuthLayout>;
}
export default function Page() { return <Suspense><Signup /></Suspense>; }
