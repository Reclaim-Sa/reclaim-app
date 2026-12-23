# RECLAIM

Business loss-prevention and operational-control platform: stock problems, supplier and courier issues, team follow-ups and **confirmed loss recovery**, in one workspace per business.

- **Stack:** Next.js 14 (App Router) · React 18 · Supabase (Postgres, Auth, Row Level Security) · Vercel
- **Launch steps:** see [`LAUNCH.md`](LAUNCH.md)
- **Database:** `supabase/migrations/` (apply in date order)

## What's in the app

| Area | Route | Notes |
|---|---|---|
| Marketing, pricing, legal | `/`, `/pricing`, `/privacy`, `/terms`, `/demo` | `/demo` uses sample data only |
| Sign-in | `/signup`, `/login`, `/forgot-password`, `/reset-password`, `/join?token=` | Email + password via Supabase Auth |
| Workspace setup | `/onboarding` | Creates workspace, owner membership and 14-day trial |
| Overview | `/dashboard` | Money at risk, confirmed recovered, overdue, low stock, my tasks |
| Recovery cases | `/cases`, `/cases/[id]` | Audited workflow: assign → investigate → waiting on supplier → resolve/close; manager-only recovery confirmation; CSV export |
| Stock | `/stock`, `/stock/movements`, `/stock/takes`, `/orders`, `/requests` | Quantities change only through audited movements or approved stock takes; CSV import; barcode search |
| Couriers, tasks | `/couriers`, `/tasks` | Assignment notifications |
| Team | `/team` | Invitations (hashed one-time links, email-matched, 7-day expiry), role changes |
| Settings | `/settings` | Profile, workspace currency, plans and billing, safe deletion |

## Roles
- **Owner:** everything, including billing and deleting an empty workspace
- **Admin:** team and settings, plus manager rights
- **Manager:** sees all cases, assigns, records recoveries, manages stock
- **Member:** reports problems, submits requests and counts, works on what's assigned to them

All rules are enforced in the database (RLS and `security definer` functions), not only in the interface.

## Local development
```bash
npm install
cp .env.example .env.local   # fill in your development Supabase URL and publishable key
npm run dev
```
