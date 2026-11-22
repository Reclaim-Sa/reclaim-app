# RECLAIM development verification — 2026-11-22

## Verified
- Supabase project `reclaim-development` (`wplifghitypxnkdgipet`) is ACTIVE_HEALTHY.
- Read-only inspection of `information_schema.tables` confirmed nine public tables: `activity_events`, `courier_issues`, `memberships`, `organisations`, `recovery_case_events`, `recovery_cases`, `stock_items`, `stock_requests`, `team_tasks`.
- Read-only inspection of `pg_tables` confirmed row-level security is enabled on all nine tables.
- The separate original project `Reclaim-Sa's Project` also exists. Do not confuse it with development.

## Not yet verified
- That the website uses the development project, or that its environment variables are correctly configured.
- That signup, login, password reset, session persistence, organisation creation, and logout work end-to-end.
- That policies prevent cross-organisation access or unauthorised role escalation; RLS enabled does not prove policies are correct.
- That UI records persist after refresh.
- That notifications or integrations operate.

## Safe next actions
1. Inspect the app's auth and Supabase client code and Vercel environment variable *names* (never print secrets).
2. Test the schema and policies in the development project with isolated test users and organisations.
3. Wire a small authenticated read/write vertical slice (e.g. stock item) to the development database only, then test refresh and tenant isolation.
4. Update outdated `SUPABASE_SETUP.md` language to distinguish the installed development schema from the still-unconnected public demo.

**No customer, patient, or confidential business data should be entered during this phase.**
