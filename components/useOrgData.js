"use client";
import { useCallback, useEffect, useState } from "react";
import { useWorkspace } from "../lib/workspace";
import { friendlyError } from "../lib/supabase";

// Load rows from a table for the current workspace. Returns [rows|null, error, reload].
export default function useOrgData(table, { select = "*", order = "created_at", ascending = false, limit = 1000, filter } = {}) {
  const ws = useWorkspace();
  const [rows, setRows] = useState(null), [err, setErr] = useState("");
  const load = useCallback(async () => {
    if (!ws.db || !ws.orgId) return;
    let q = ws.db.from(table).select(select).eq("organisation_id", ws.orgId).order(order, { ascending }).limit(limit);
    if (filter) q = filter(q);
    const { data, error } = await q;
    if (error) setErr(friendlyError(error)); else { setErr(""); setRows(data || []); }
  }, [ws.db, ws.orgId, table, select, order, ascending, limit, filter]);
  useEffect(() => { load(); }, [load]);
  return [rows, err, load];
}
