"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthLayout from "../../components/AuthLayout";
import Logo from "../../components/Logo";
import { Button, Field, Notice } from "../../components/ui";
import { useWorkspace } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

function safeNext(n) { return n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard"; }

function Login() {
  const ws = useWorkspace(); const router = useRouter(); const q = useSearchParams();
  const next = safeNext(q.get("next"));
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { document.title = "Sign in · RECLAIM"; }, []);
  useEffect(() => { if (ws.ready && ws.user) router.replace(next); }, [ws.ready, ws.user, next, router]);
  async function submit(e) {
    e.preventDefault(); if (!ws.db) return; setBusy(true); setErr("");
    const { error } = await ws.db.auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setErr(friendlyError(error)); setBusy(false); return; }
    await ws.reloadOrgs(); router.replace(next);
  }
  return <AuthLayout><Logo /><h1>Welcome back</h1><p>Sign in to your RECLAIM workspace.</p>
    {!ws.configured && <Notice type="warn">Sign-in is not available on this copy of RECLAIM yet.</Notice>}
    <Notice type="error">{err}</Notice>
    <form onSubmit={submit}>
      <Field label="Email address"><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
      <Field label="Password"><input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></Field>
      <Button type="submit" busy={busy} className="rc-btn-block" disabled={!ws.configured}>Sign in</Button>
    </form>
    <div className="rc-auth-links"><Link href="/forgot-password">Forgot password?</Link><span>New here? <Link href={"/signup" + (q.get("next") ? "?next=" + encodeURIComponent(next) : "")}>Start free trial</Link></span></div>
  </AuthLayout>;
}
export default function Page() { return <Suspense><Login /></Suspense>; }
