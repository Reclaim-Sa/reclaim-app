"use client";
import { useState } from "react";
import { UserPlus, Copy, Mail, Users } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Card, Badge, Empty, Loading, Notice, Button, Field, Modal } from "../../components/ui";
import useOrgData from "../../components/useOrgData";
import { useWorkspace, fmtDate, label } from "../../lib/workspace";
import { friendlyError } from "../../lib/supabase";

const ROLE_HELP = { owner: "Full control, including billing and deleting the workspace", admin: "Manages the team and settings, plus everything a manager can do",
  manager: "Sees all cases, assigns work, records recoveries and manages stock", member: "Reports problems, submits requests and works on what's assigned to them" };
const ROLE_TONE = { owner: "purple", admin: "blue", manager: "green", member: "grey" };

function Team() {
  const ws = useWorkspace();
  const [invites, e1, reloadInv] = useOrgData("invitations", { select: "id,email,role,created_at,expires_at,accepted_at,revoked_at", limit: 200 });
  const [open, setOpen] = useState(false), [f, setF] = useState({ email: "", role: "member" }), [link, setLink] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState("");
  async function invite(e) {
    e.preventDefault(); setBusy(true); setErr("");
    const { data, error } = await ws.db.rpc("create_invitation", { p_org: ws.orgId, p_email: f.email.trim(), p_role: f.role });
    setBusy(false);
    if (error) { setErr(friendlyError(error)); return; }
    setLink(window.location.origin + "/join?token=" + data); reloadInv();
  }
  async function act(fn, args, msg) { setErr(""); const { error } = await ws.db.rpc(fn, args); if (error) setErr(friendlyError(error)); else { setOk(msg); ws.reloadDetails(); reloadInv(); } }
  const pending = (invites || []).filter(i => !i.accepted_at && !i.revoked_at && new Date(i.expires_at) > new Date());
  const mailto = `mailto:${encodeURIComponent(f.email)}?subject=${encodeURIComponent("Join " + (ws.org?.name || "our team") + " on RECLAIM")}&body=${encodeURIComponent(`Hi,\n\nYou've been invited to join ${ws.org?.name} on RECLAIM. Open this link and sign up or sign in with this email address (${f.email}):\n\n${link}\n\nThe link expires in 7 days.`)}`;
  return <>
    <PageHeader eyebrow="Team" title="Team & access" text="Everyone signs in with their own account. Roles decide what each person can see and do."
      actions={ws.isAdmin && <Button onClick={() => { setF({ email: "", role: "member" }); setLink(""); setOpen(true); }} disabled={!ws.canWrite}><UserPlus size={16} /> Invite someone</Button>} />
    <Notice type="error" onClose={() => setErr("")}>{err || (ws.isAdmin ? e1 : "")}</Notice><Notice type="success" onClose={() => setOk("")}>{ok}</Notice>
    <Card title={`Members (${ws.members.length})`}>
      <div className="rc-list">{ws.members.map(m => <div key={m.user_id} className="rc-row">
        <span className="rc-avatar">{(m.full_name || m.email || "?")[0].toUpperCase()}</span>
        <div className="rc-row-main"><h3>{m.full_name || m.email || "Team member"}{m.user_id === ws.user.id && <span className="rc-muted rc-small"> (you)</span>} <Badge tone={ROLE_TONE[m.role]}>{label(m.role)}</Badge></h3>
          <p>{m.full_name ? m.email : ""}</p><div className="rc-row-meta">{ROLE_HELP[m.role]}</div></div>
        <div className="rc-row-side">
          {ws.isAdmin && m.role !== "owner" && m.user_id !== ws.user.id && <select className="rc-input" style={{ width: "auto", minHeight: 34, padding: "5px 8px" }} value={m.role} aria-label="Change role" disabled={!ws.canWrite || (ws.role === "admin" && m.role === "admin")}
            onChange={e => act("change_member_role", { p_org: ws.orgId, p_user: m.user_id, p_role: e.target.value }, "Role updated.")}>
            {ws.role === "owner" && <option value="admin">Admin</option>}{ws.role === "admin" && m.role === "admin" && <option value="admin">Admin</option>}<option value="manager">Manager</option><option value="member">Member</option></select>}
          {m.role !== "owner" && (m.user_id === ws.user.id || (ws.isAdmin && !(ws.role === "admin" && m.role === "admin"))) && <Button size="sm" variant="danger" onClick={() => { if (window.confirm(m.user_id === ws.user.id ? "Leave this workspace?" : `Remove ${m.email || "this person"} from the workspace? Their open cases and tasks become unassigned.`)) act("remove_member", { p_org: ws.orgId, p_user: m.user_id }, m.user_id === ws.user.id ? "You left the workspace." : "Member removed.").then(() => { if (m.user_id === ws.user.id) window.location.href = "/dashboard"; }); }}>{m.user_id === ws.user.id ? "Leave" : "Remove"}</Button>}
        </div></div>)}</div>
    </Card>
    {ws.isAdmin && <Card title="Pending invitations" text="Invitations expire after 7 days.">
      {!invites ? <Loading /> : pending.length ? <div className="rc-list">{pending.map(i => <div key={i.id} className="rc-row"><div className="rc-row-main"><h3>{i.email} <Badge tone={ROLE_TONE[i.role]}>{label(i.role)}</Badge></h3><div className="rc-row-meta">Sent {fmtDate(i.created_at)} · expires {fmtDate(i.expires_at)}</div></div>
        <div className="rc-row-side"><Button size="sm" variant="secondary" onClick={() => act("revoke_invitation", { p_invitation: i.id }, "Invitation cancelled.")}>Cancel</Button></div></div>)}</div>
        : <Empty icon={Users} title="No pending invitations" />}</Card>}
    <Modal open={open} title="Invite a team member" onClose={() => setOpen(false)}>
      {!link ? <form className="rc-form" onSubmit={invite}>
        <Field label="Their email address" wide><input type="email" required value={f.email} onChange={e => setF(x => ({ ...x, email: e.target.value }))} /></Field>
        <Field label="Role" wide hint={ROLE_HELP[f.role]}><select value={f.role} onChange={e => setF(x => ({ ...x, role: e.target.value }))}><option value="member">Member</option><option value="manager">Manager</option>{ws.role === "owner" && <option value="admin">Admin</option>}</select></Field>
        <div className="rc-form-actions"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" busy={busy}>Create invitation</Button></div></form>
      : <div style={{ display: "grid", gap: 14 }}><Notice type="success">Invitation created for {f.email}. Send them this private link. It only works for that email address and expires in 7 days.</Notice>
        <input className="rc-input" readOnly value={link} onFocus={e => e.target.select()} aria-label="Invitation link" />
        <div className="rc-form-actions"><a className="rc-btn rc-btn-secondary" href={mailto}><Mail size={16} /> Open in email</a><Button onClick={() => { navigator.clipboard?.writeText(link); setOk("Link copied."); setOpen(false); }}><Copy size={16} /> Copy link</Button></div></div>}
    </Modal>
  </>;
}
export default function Page() { return <AppShell title="Team"><Team /></AppShell>; }
