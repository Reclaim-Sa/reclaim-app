"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import AppShell from "../../components/AppShell";
import { PageHeader, Card, Empty, Loading, Button, Notice } from "../../components/ui";
import useOrgData from "../../components/useOrgData";
import { useWorkspace, fmtDateTime } from "../../lib/workspace";

function Notifications() {
  const ws = useWorkspace();
  const [rows, err, reload] = useOrgData("notifications", { limit: 200 });
  const [done, setDone] = useState(false);
  async function markAll() { await ws.db.rpc("mark_notifications_read", { p_ids: null }); setDone(true); reload(); ws.reloadUnread(); }
  useEffect(() => { setDone(false); }, [ws.orgId]);
  const unread = (rows || []).filter(r => !r.read_at).length;
  return <>
    <PageHeader eyebrow="Inbox" title="Notifications" text="Assignments and updates that need your attention." actions={unread > 0 && <Button variant="secondary" onClick={markAll}>Mark all as read</Button>} />
    <Notice type="error">{err}</Notice>{done && <Notice type="success">All caught up.</Notice>}
    <Card>{!rows ? <Loading /> : rows.length ? <div className="rc-list">{rows.map(n => <Link key={n.id} href={n.link || "/dashboard"} className="rc-row" style={{ background: n.read_at ? "" : "#f6f9ff" }}
      onClick={() => { if (!n.read_at) ws.db.rpc("mark_notifications_read", { p_ids: [n.id] }).then(ws.reloadUnread); }}>
      <span className="rc-row-icon rc-tone-blue"><Bell size={18} /></span><div className="rc-row-main"><h3>{n.title}{!n.read_at && <span className="rc-badge rc-badge-blue">New</span>}</h3><p>{n.body}</p><div className="rc-row-meta">{fmtDateTime(n.created_at)}</div></div></Link>)}</div>
      : <Empty icon={Bell} title="No notifications" text="When someone assigns you a case or task, you'll see it here." />}</Card>
  </>;
}
export default function Page() { return <AppShell title="Notifications"><Notifications /></AppShell>; }
