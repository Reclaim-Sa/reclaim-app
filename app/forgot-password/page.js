"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import AuthLayout from "../../components/AuthLayout";
import Logo from "../../components/Logo";
import { Button, Field, Notice } from "../../components/ui";
import { useWorkspace } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

export default function Forgot() {
  const ws = useWorkspace();
  const [email, setEmail] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(false), [err, setErr] = useState("");
  useEffect(() => { document.title = "Reset password · RECLAIM"; }, []);
  async function submit(e) {
    e.preventDefault(); if (!ws.db) return; setBusy(true); setErr("");
    const { error } = await ws.db.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + "/reset-password" });
    setBusy(false);
    if (error) setErr(friendlyError(error)); else setDone(true); // same message whether or not the email exists
  }
  return <AuthLayout><Logo /><h1>Reset your password</h1>
    {done ? <><p>If an account exists for <strong>{email}</strong>, we've sent a link to choose a new password. The link works for a limited time.</p><Link className="rc-btn rc-btn-secondary rc-btn-block" href="/login">Back to sign in</Link></>
      : <><p>Enter your email and we'll send you a reset link.</p><Notice type="error">{err}</Notice>
        <form onSubmit={submit}><Field label="Email address"><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
          <Button type="submit" busy={busy} className="rc-btn-block" disabled={!ws.configured}>Send reset link</Button></form>
        <div className="rc-auth-links"><Link href="/login">Back to sign in</Link></div></>}
  </AuthLayout>;
}
