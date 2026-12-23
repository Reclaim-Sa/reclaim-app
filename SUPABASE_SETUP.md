# RECLAIM — Supabase setup

The full, current launch steps are in [`LAUNCH.md`](LAUNCH.md).

## Security model (summary)
- Every business table has an `organisation_id` and Row Level Security. Signed-out visitors have no access to any table or function.
- Memberships, invitations, subscriptions, recovery-case changes, stock movements, audit history and notifications are written only by `security definer` functions that check the caller's role.
- Stock quantities cannot be edited directly (column-level grants); they change through `record_stock_movement` or an approved stock take.
- A workspace becomes read-only when its trial ends or its plan is cancelled (`org_can_write`). Data stays readable.
- Never put the service-role / secret key in a `NEXT_PUBLIC_` variable or in GitHub.

## Testing
The migrations were tested on PostgreSQL 16 with Supabase Auth v2.170 and PostgREST 12: 89 database security checks (two unrelated businesses, every role, invitation abuse, trial expiry, signed-out access) and a 27-step browser test of the full owner/member journey. Repeat the sample-data test in `LAUNCH.md` step 4 on your own project before the first real business.
