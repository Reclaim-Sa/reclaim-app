"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getSupabase, isConfigured } from "./supabase";

const Ctx = createContext(null);
const KEY = "reclaim.currentOrg";

function readStore() { try { return window.localStorage.getItem(KEY) || ""; } catch { return ""; } }
function writeStore(v) { try { window.localStorage.setItem(KEY, v); } catch { /* storage unavailable */ } }

export function WorkspaceProvider({ children }) {
  const db = getSupabase();
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [orgs, setOrgs] = useState([]);
  const [orgId, setOrgId] = useState("");
  const [sub, setSub] = useState(null);
  const [members, setMembers] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");

  const loadOrgs = useCallback(async () => {
    if (!db) return;
    const { data: { session } } = await db.auth.getSession();
    const uid = session?.user?.id;
    if (!uid) { setOrgs([]); setOrgId(""); return; }
    // Only the signed-in person's own memberships (RLS also lets members read their teammates' rows)
    const { data, error: e } = await db.from("memberships")
      .select("organisation_id,role,organisations(id,name,currency,country)")
      .eq("user_id", uid)
      .order("created_at");
    if (e) { setError(e.message); return; }
    const list = (data || []).filter(m => m.organisations);
    setOrgs(list);
    const saved = readStore();
    const pick = list.find(m => m.organisation_id === saved) ? saved : (list[0]?.organisation_id || "");
    setOrgId(pick);
  }, [db]);

  useEffect(() => {
    if (!db) { setReady(true); return; }
    let live = true;
    const timeout = setTimeout(() => { if (live) setReady(true); }, 8000); // never hang on a slow network
    db.auth.getSession().then(async ({ data }) => {
      if (!live) return;
      setUser(data.session?.user || null);
      if (data.session?.user) await loadOrgs();
      if (live) { clearTimeout(timeout); setReady(true); }
    }).catch(err => { if (live) { setError(err.message); setReady(true); } });
    const { data: { subscription } } = db.auth.onAuthStateChange((_e, session) => {
      if (!live) return;
      setUser(session?.user || null);
      if (!session?.user) { setOrgs([]); setOrgId(""); }
    });
    return () => { live = false; clearTimeout(timeout); subscription.unsubscribe(); };
  }, [db, loadOrgs]);

  const loadOrgDetails = useCallback(async () => {
    if (!db || !orgId) { setSub(null); setMembers([]); return; }
    const [s, m] = await Promise.all([
      db.from("subscriptions").select("*").eq("organisation_id", orgId).maybeSingle(),
      db.from("memberships").select("user_id,role,email,full_name,created_at").eq("organisation_id", orgId).order("created_at"),
    ]);
    setSub(s.data || null);
    setMembers(m.data || []);
  }, [db, orgId]);
  useEffect(() => { loadOrgDetails(); }, [loadOrgDetails]);

  const loadUnread = useCallback(async () => {
    if (!db || !user || !orgId) { setUnread(0); return; }
    const { count } = await db.from("notifications").select("id", { count: "exact", head: true })
      .eq("organisation_id", orgId).is("read_at", null);
    setUnread(count || 0);
  }, [db, user, orgId]);
  useEffect(() => {
    loadUnread();
    const t = setInterval(loadUnread, 60000);
    return () => clearInterval(t);
  }, [loadUnread]);

  const selectOrg = useCallback(id => { setOrgId(id); writeStore(id); }, []);
  const membership = orgs.find(m => m.organisation_id === orgId);
  const org = membership?.organisations || null;
  const role = membership?.role || null;
  const isManager = ["owner", "admin", "manager"].includes(role);
  const isAdmin = ["owner", "admin"].includes(role);
  const now = Date.now();
  const trialEnds = sub?.trial_ends_at ? new Date(sub.trial_ends_at).getTime() : 0;
  const canWrite = !!sub && ((sub.status === "trialing" && trialEnds > now) || ["active", "past_due"].includes(sub.status));
  const trialDaysLeft = sub?.status === "trialing" ? Math.max(0, Math.ceil((trialEnds - now) / 86400000)) : null;
  const currency = org?.currency || "ZAR";
  const money = useCallback(n => {
    const v = Number(n) || 0;
    try { return new Intl.NumberFormat(currency === "ZAR" ? "en-ZA" : "en-GB", { style: "currency", currency, maximumFractionDigits: 2 }).format(v); }
    catch { return currency + " " + v.toFixed(2); }
  }, [currency]);
  const memberName = useCallback(id => {
    if (!id) return "Unassigned";
    if (id === user?.id) return "You";
    const m = members.find(x => x.user_id === id);
    return m ? (m.full_name || m.email || "Team member") : "Former member";
  }, [members, user]);

  const value = useMemo(() => ({
    db, configured: isConfigured(), ready, user, orgs, orgId, org, role, isManager, isAdmin, sub, canWrite, trialDaysLeft,
    members, memberName, money, currency, unread, error, selectOrg, reloadOrgs: loadOrgs, reloadDetails: loadOrgDetails, reloadUnread: loadUnread,
  }), [db, ready, user, orgs, orgId, org, role, isManager, isAdmin, sub, canWrite, trialDaysLeft, members, memberName, money, currency, unread, error, selectOrg, loadOrgs, loadOrgDetails, loadUnread]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWorkspace() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return v;
}

export const CURRENCIES = [
  ["ZAR", "South African rand (R)"], ["USD", "US dollar ($)"], ["GBP", "British pound (£)"], ["EUR", "Euro (€)"],
  ["AUD", "Australian dollar (A$)"], ["CAD", "Canadian dollar (C$)"], ["NZD", "New Zealand dollar (NZ$)"],
  ["BWP", "Botswana pula (P)"], ["NAD", "Namibian dollar (N$)"], ["KES", "Kenyan shilling (KSh)"], ["NGN", "Nigerian naira (₦)"],
  ["AED", "UAE dirham (AED)"], ["INR", "Indian rupee (₹)"],
];

export function fmtDate(d) {
  if (!d) return "—";
  const x = new Date(d);
  return isNaN(x) ? "—" : x.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
export function fmtDateTime(d) {
  if (!d) return "—";
  const x = new Date(d);
  return isNaN(x) ? "—" : x.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
export function label(s) { return s ? String(s).replace(/_/g, " ").replace(/^./, c => c.toUpperCase()) : ""; }
