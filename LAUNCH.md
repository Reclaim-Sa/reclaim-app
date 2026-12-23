# RECLAIM launch checklist

Follow these steps in order. Steps 1–4 are done once. Never paste secret keys into chat, GitHub or code.

## 1. Database (Supabase, development project first)

1. Open the **reclaim-development** project → **SQL Editor**.
2. Run each file in `supabase/migrations/`, **in date order**, that is not yet installed. The development project was last checked on 22 Nov 2026 with only the first and last of the November files installed, so run:
   - `20261115_002_safe_deletion.sql`
   - `20261115_003_stock_movements.sql`
   - `20261115_005_stock_takes.sql`
   - `20261115_006_purchase_orders.sql`
   - `20261223_001_mvp_workflows.sql`
   (If one says something "already exists", stop and ask before continuing.)
3. Check: **Table Editor** should list `subscriptions`, `invitations` and `notifications`, each with RLS enabled.

## 2. Sign-in settings (Supabase → Authentication)

- **URL Configuration → Site URL:** your live address, e.g. `https://reclaim-app-beta.vercel.app` (or your own domain later).
- **Redirect URLs:** add `https://reclaim-app-beta.vercel.app/**`.
- **Providers → Email:** enabled, with **Confirm email** turned on.
- **Password requirements:** minimum length **10**.
- **Emails:** Supabase's built-in email sender is only for testing and allows very few emails per hour. Before real customers, add an SMTP sender under **Project Settings → Authentication → SMTP** (for example Brevo or Resend; both have free tiers) using a RECLAIM email address.

## 3. Website settings (Vercel → Project → Settings → Environment Variables)

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → **Project URL** |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys → **publishable** (or "anon public") key |
| `NEXT_PUBLIC_RECLAIM_CONTACT_EMAIL` | The RECLAIM email that receives plan requests and privacy questions |
| `NEXT_PUBLIC_RECLAIM_LEGAL_NAME` | The legal name of the business that runs RECLAIM (shown in the Privacy Notice and Terms) |

Never add the **service_role** / secret key to Vercel's `NEXT_PUBLIC_` variables. Then **redeploy**.

> **Status 23 Dec 2026:** the Supabase project `bsysfljmddqeikhvidxw` ("Reclaim-Sa's Project") had been paused by Supabase for inactivity, which is why the live site could not sign in. It has been resumed, `20261223_001_mvp_workflows.sql` is installed, the Vercel URL/key already point to it, and the contact email and legal name variables are set. Free Supabase projects pause after a period without use; daily customer use keeps it awake, and the Pro plan prevents pausing.

## 4. Test with sample data (about 20 minutes)

Use two separate email addresses and **no real customer or patient information**:
1. Sign up as owner → create a workspace → add 2 stock items → receive stock.
2. Team → invite your second email as **Member** → open the link in a private window → sign up → accept.
3. As the member: report a problem; check you **cannot** see the owner's cases or add stock.
4. As the owner: assign the case, record a recovery, resolve it. Dashboard shows the recovered amount.
5. Sign up a third email with a **different workspace** and check it sees none of the first workspace's data.

## 5. Activating a paying customer (until Paystack is connected)

When a customer pays your invoice, open **Supabase → Table Editor → subscriptions**, find their `organisation_id` (it's in their plan-request email) and set:
- `plan` = `starter`, `business` or `multi_branch`
- `status` = `active`
- `current_period_end` = the date their paid month ends

If they stop paying, set `status` to `past_due` (still works) and later `cancelled` (read-only; their data is kept).

## 6. Before the first real business

- [ ] Steps 1–4 done and passed
- [ ] SMTP email sender added
- [ ] Contact email and legal name set
- [ ] Privacy Notice and Terms read by you (ideally checked by a lawyer; they are a sound starting point, not legal advice)
- [ ] Supabase **backups**: the free plan keeps daily backups for a short period only; consider the Pro plan once you have paying customers
