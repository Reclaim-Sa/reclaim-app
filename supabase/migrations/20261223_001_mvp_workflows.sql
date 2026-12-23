-- RECLAIM MVP workflows. Apply after all earlier migrations, in a development project first.
-- Adds: workspace settings (currency), 14-day trial and plans, team invitations and role management,
-- audited recovery-case workflow, task status updates, stock request review, in-app notifications,
-- and tighter column-level permissions so stock quantities only change through audited movements.

-- ---------------------------------------------------------------------------
-- 1. Workspace settings, plans and trial
-- ---------------------------------------------------------------------------
alter table public.organisations add column if not exists currency text not null default 'ZAR'
 check (currency ~ '^[A-Z]{3}$');
alter table public.organisations add column if not exists country text;

create table if not exists public.subscriptions (
 organisation_id uuid primary key references public.organisations(id) on delete cascade,
 plan text not null default 'trial' check (plan in ('trial','starter','business','multi_branch')),
 status text not null default 'trialing' check (status in ('trialing','active','past_due','cancelled')),
 trial_ends_at timestamptz not null default (now() + interval '14 days'),
 current_period_end timestamptz,
 billing_email text,
 notes text,
 updated_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
create policy "members read subscription" on public.subscriptions
 for select to authenticated using (public.is_org_member(organisation_id));
-- No client writes. The RECLAIM operator activates plans from the Supabase dashboard or a trusted billing webhook.
revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

-- A workspace can be changed while its trial runs or its plan is active or briefly past due.
create or replace function public.org_can_write(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(
  select 1 from public.subscriptions s where s.organisation_id = p_org and (
   (s.status = 'trialing' and s.trial_ends_at > now()) or s.status in ('active','past_due')))
$$;

-- Existing workspaces get a trial row.
insert into public.subscriptions(organisation_id) select id from public.organisations on conflict do nothing;

-- Member directory details (filled by trusted functions from the signed-in user's own token).
alter table public.memberships add column if not exists email text;
alter table public.memberships add column if not exists full_name text;

create or replace function public.is_org_admin(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.memberships m where m.organisation_id=p_org and m.user_id=(select auth.uid()) and m.role in ('owner','admin'))
$$;

create or replace function public.create_organisation(p_name text, p_currency text default 'ZAR', p_country text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 if p_name is null or length(trim(p_name)) not between 2 and 120 then raise exception 'Invalid organisation name'; end if;
 if p_currency is null or p_currency !~ '^[A-Z]{3}$' then raise exception 'Invalid currency'; end if;
 if (select count(*) from public.organisations o where o.created_by = auth.uid()) >= 5 then
  raise exception 'Workspace limit reached. Contact support to add more.'; end if;
 insert into public.organisations(name,created_by,currency,country)
  values(trim(p_name),auth.uid(),p_currency,nullif(trim(p_country),'')) returning id into v_id;
 insert into public.memberships(organisation_id,user_id,role,email)
  values(v_id,auth.uid(),'owner',lower(auth.jwt()->>'email'));
 insert into public.subscriptions(organisation_id) values(v_id);
 return v_id;
end;$$;
revoke all on function public.create_organisation(text) from public, anon, authenticated;
drop function if exists public.create_organisation(text);
revoke all on function public.create_organisation(text,text,text) from public, anon;
grant execute on function public.create_organisation(text,text,text) to authenticated;

create or replace function public.update_organisation(p_org uuid, p_name text, p_currency text, p_country text)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if not public.is_org_admin(p_org) then raise exception 'Owner or admin access required'; end if;
 if p_name is null or length(trim(p_name)) not between 2 and 120 then raise exception 'Invalid organisation name'; end if;
 if p_currency is null or p_currency !~ '^[A-Z]{3}$' then raise exception 'Invalid currency'; end if;
 update public.organisations set name=trim(p_name), currency=p_currency, country=nullif(trim(p_country),'') where id=p_org;
end;$$;
revoke all on function public.update_organisation(uuid,text,text,text) from public, anon;
grant execute on function public.update_organisation(uuid,text,text,text) to authenticated;

create or replace function public.update_my_name(p_org uuid, p_full_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if not public.is_org_member(p_org) then raise exception 'Not a member of this workspace'; end if;
 if length(coalesce(p_full_name,'')) > 120 then raise exception 'Name is too long'; end if;
 update public.memberships set full_name=nullif(trim(p_full_name),''), email=coalesce(email,lower(auth.jwt()->>'email'))
  where organisation_id=p_org and user_id=auth.uid();
end;$$;
revoke all on function public.update_my_name(uuid,text) from public, anon;
grant execute on function public.update_my_name(uuid,text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. In-app notifications
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
 id uuid primary key default gen_random_uuid(),
 organisation_id uuid not null references public.organisations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 kind text not null,
 title text not null,
 body text not null default '',
 link text,
 dedupe_key text,
 created_at timestamptz not null default now(),
 read_at timestamptz
);
create unique index if not exists notifications_dedupe_idx on public.notifications(user_id,dedupe_key) where dedupe_key is not null;
create index if not exists notifications_user_idx on public.notifications(user_id,created_at desc);
alter table public.notifications enable row level security;
create policy "users read own notifications" on public.notifications
 for select to authenticated using (user_id = (select auth.uid()) and public.is_org_member(organisation_id));
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

create or replace function public.notify(p_org uuid, p_user uuid, p_kind text, p_title text, p_body text, p_link text, p_dedupe text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if p_user is null or p_user = auth.uid() then return; end if; -- no self-notifications
 insert into public.notifications(organisation_id,user_id,kind,title,body,link,dedupe_key)
 values(p_org,p_user,p_kind,left(p_title,160),left(coalesce(p_body,''),500),p_link,p_dedupe)
 on conflict (user_id,dedupe_key) where dedupe_key is not null do nothing;
end;$$;
revoke all on function public.notify(uuid,uuid,text,text,text,text,text) from public, anon, authenticated;

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 update public.notifications set read_at=now()
  where user_id=auth.uid() and read_at is null and (p_ids is null or id = any(p_ids));
end;$$;
revoke all on function public.mark_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Team invitations and role management
-- ---------------------------------------------------------------------------
create table if not exists public.invitations (
 id uuid primary key default gen_random_uuid(),
 organisation_id uuid not null references public.organisations(id) on delete cascade,
 email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
 role text not null check (role in ('admin','manager','member')),
 token_hash text not null unique,
 invited_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now() + interval '7 days'),
 accepted_at timestamptz,
 accepted_by uuid references auth.users(id),
 revoked_at timestamptz
);
create index if not exists invitations_org_idx on public.invitations(organisation_id,created_at desc);
alter table public.invitations enable row level security;
create policy "admins read invitations" on public.invitations
 for select to authenticated using (public.is_org_admin(organisation_id));
revoke all on public.invitations from anon, authenticated;
grant select (id,organisation_id,email,role,invited_by,created_at,expires_at,accepted_at,revoked_at) on public.invitations to authenticated;

-- Returns a one-time token; only its SHA-256 hash is stored.
create or replace function public.create_invitation(p_org uuid, p_email text, p_role text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_token text; v_email text := lower(trim(p_email)); v_caller_role text;
begin
 select role into v_caller_role from public.memberships where organisation_id=p_org and user_id=auth.uid();
 if v_caller_role is null or v_caller_role not in ('owner','admin') then raise exception 'Owner or admin access required'; end if;
 if p_role not in ('admin','manager','member') then raise exception 'Invalid role'; end if;
 if p_role='admin' and v_caller_role<>'owner' then raise exception 'Only the owner can invite admins'; end if;
 if v_email is null or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email address'; end if;
 if not public.org_can_write(p_org) then raise exception 'This workspace is read-only until a plan is active'; end if;
 if exists(select 1 from public.memberships m where m.organisation_id=p_org and lower(m.email)=v_email) then
  raise exception 'This person is already a member'; end if;
 if (select count(*) from public.invitations i where i.organisation_id=p_org and i.created_at > now()-interval '1 day') >= 30 then
  raise exception 'Too many invitations today. Try again tomorrow.'; end if;
 update public.invitations set revoked_at=now()
  where organisation_id=p_org and lower(email)=v_email and accepted_at is null and revoked_at is null;
 v_token := encode(extensions.gen_random_bytes(24),'hex');
 insert into public.invitations(organisation_id,email,role,token_hash,invited_by)
  values(p_org,v_email,p_role,encode(extensions.digest(v_token,'sha256'),'hex'),auth.uid());
 return v_token;
end;$$;
revoke all on function public.create_invitation(uuid,text,text) from public, anon;
grant execute on function public.create_invitation(uuid,text,text) to authenticated;

create or replace function public.revoke_invitation(p_invitation uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
 select organisation_id into v_org from public.invitations where id=p_invitation;
 if v_org is null or not public.is_org_admin(v_org) then raise exception 'Invitation not found'; end if;
 update public.invitations set revoked_at=now() where id=p_invitation and accepted_at is null;
end;$$;
revoke all on function public.revoke_invitation(uuid) from public, anon;
grant execute on function public.revoke_invitation(uuid) to authenticated;

-- The signed-in user's email must match the invited email.
create or replace function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare inv public.invitations%rowtype; v_email text := lower(auth.jwt()->>'email');
begin
 if auth.uid() is null then raise exception 'Sign in to accept the invitation'; end if;
 select * into inv from public.invitations
  where token_hash=encode(extensions.digest(coalesce(p_token,''),'sha256'),'hex') for update;
 if not found or inv.revoked_at is not null then raise exception 'This invitation is not valid'; end if;
 if inv.accepted_at is not null then raise exception 'This invitation has already been used'; end if;
 if inv.expires_at < now() then raise exception 'This invitation has expired. Ask for a new one.'; end if;
 if v_email is null or v_email<>lower(inv.email) then
  raise exception 'This invitation was sent to a different email address. Sign in with %', inv.email; end if;
 insert into public.memberships(organisation_id,user_id,role,email)
  values(inv.organisation_id,auth.uid(),inv.role,v_email)
  on conflict (organisation_id,user_id) do nothing;
 update public.invitations set accepted_at=now(), accepted_by=auth.uid() where id=inv.id;
 perform public.notify(inv.organisation_id,inv.invited_by,'member_joined','New team member joined',
  v_email||' accepted your invitation.','/team','join:'||inv.id);
 return inv.organisation_id;
end;$$;
revoke all on function public.accept_invitation(text) from public, anon;
grant execute on function public.accept_invitation(text) to authenticated;

create or replace function public.change_member_role(p_org uuid, p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_caller text; v_target text;
begin
 select role into v_caller from public.memberships where organisation_id=p_org and user_id=auth.uid();
 select role into v_target from public.memberships where organisation_id=p_org and user_id=p_user;
 if v_caller is null or v_caller not in ('owner','admin') then raise exception 'Owner or admin access required'; end if;
 if v_target is null then raise exception 'Member not found'; end if;
 if p_role not in ('admin','manager','member') then raise exception 'Invalid role'; end if;
 if v_target='owner' then raise exception 'The owner role cannot be changed here'; end if;
 if p_user=auth.uid() then raise exception 'You cannot change your own role'; end if;
 if v_caller='admin' and (p_role='admin' or v_target='admin') then raise exception 'Only the owner can manage admins'; end if;
 update public.memberships set role=p_role where organisation_id=p_org and user_id=p_user;
end;$$;
revoke all on function public.change_member_role(uuid,uuid,text) from public, anon;
grant execute on function public.change_member_role(uuid,uuid,text) to authenticated;

create or replace function public.remove_member(p_org uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_caller text; v_target text;
begin
 select role into v_caller from public.memberships where organisation_id=p_org and user_id=auth.uid();
 select role into v_target from public.memberships where organisation_id=p_org and user_id=p_user;
 if v_target is null then raise exception 'Member not found'; end if;
 if v_target='owner' then raise exception 'The owner cannot be removed'; end if;
 if p_user<>auth.uid() then -- removing someone else
  if v_caller is null or v_caller not in ('owner','admin') then raise exception 'Owner or admin access required'; end if;
  if v_caller='admin' and v_target='admin' then raise exception 'Only the owner can remove admins'; end if;
 end if;
 delete from public.memberships where organisation_id=p_org and user_id=p_user;
 update public.recovery_cases set assigned_to=null, updated_at=now() where organisation_id=p_org and assigned_to=p_user and status not in ('resolved','closed');
 update public.team_tasks set assignee_user_id=null where organisation_id=p_org and assignee_user_id=p_user and status<>'completed';
end;$$;
revoke all on function public.remove_member(uuid,uuid) from public, anon;
grant execute on function public.remove_member(uuid,uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Write access follows the plan; stock quantities only change through audited movements
-- ---------------------------------------------------------------------------
drop policy if exists "org managers add stock" on public.stock_items;
drop policy if exists "org managers update stock" on public.stock_items;
drop policy if exists "org managers delete stock" on public.stock_items;
create policy "org managers add stock" on public.stock_items for insert to authenticated
 with check (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id));
create policy "org managers update stock" on public.stock_items for update to authenticated
 using (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id))
 with check (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id));
-- Deleting is blocked once an item has history (foreign keys) and otherwise limited to managers.
create policy "org managers delete stock" on public.stock_items for delete to authenticated
 using (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id));
revoke update on public.stock_items from authenticated, anon;
grant update (name,sku,category,reorder_level,unit,supplier,location,updated_at) on public.stock_items to authenticated;

drop policy if exists "members submit own requests" on public.stock_requests;
create policy "members submit own requests" on public.stock_requests for insert to authenticated
 with check (public.is_org_member(organisation_id) and public.org_can_write(organisation_id)
  and requested_by=auth.uid() and status='pending' and reviewed_by is null);
drop policy if exists "managers review requests" on public.stock_requests;
revoke update on public.stock_requests from authenticated, anon;

create or replace function public.review_stock_request(p_request uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.stock_requests%rowtype;
begin
 select * into r from public.stock_requests where id=p_request for update;
 if not found or not public.is_org_manager(r.organisation_id) then raise exception 'Request not found'; end if;
 if not public.org_can_write(r.organisation_id) then raise exception 'This workspace is read-only until a plan is active'; end if;
 if r.status<>'pending' then raise exception 'Already reviewed'; end if;
 update public.stock_requests set status=case when p_approve then 'approved' else 'rejected' end, reviewed_by=auth.uid() where id=r.id;
 perform public.notify(r.organisation_id,r.requested_by,'stock_request','Stock request '||case when p_approve then 'approved' else 'declined' end,
  'Your stock request was reviewed.','/requests',null);
end;$$;
revoke all on function public.review_stock_request(uuid,boolean) from public, anon;
grant execute on function public.review_stock_request(uuid,boolean) to authenticated;

drop policy if exists "members create courier issues" on public.courier_issues;
create policy "members create courier issues" on public.courier_issues for insert to authenticated
 with check (public.is_org_member(organisation_id) and public.org_can_write(organisation_id) and created_by=auth.uid()
  and (owner_user_id is null or exists(select 1 from public.memberships m where m.organisation_id=courier_issues.organisation_id and m.user_id=courier_issues.owner_user_id)));
drop policy if exists "managers update courier issues" on public.courier_issues;
create policy "managers update courier issues" on public.courier_issues for update to authenticated
 using (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id))
 with check (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id)
  and (owner_user_id is null or exists(select 1 from public.memberships m where m.organisation_id=courier_issues.organisation_id and m.user_id=courier_issues.owner_user_id)));
revoke update on public.courier_issues from authenticated, anon;
grant update (title,issue_type,courier,tracking_number,owner_user_id,priority,status,description) on public.courier_issues to authenticated;

drop policy if exists "managers create tasks" on public.team_tasks;
create policy "managers create tasks" on public.team_tasks for insert to authenticated
 with check (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id) and created_by=auth.uid()
  and (assignee_user_id is null or exists(select 1 from public.memberships m where m.organisation_id=team_tasks.organisation_id and m.user_id=team_tasks.assignee_user_id)));
drop policy if exists "managers update tasks" on public.team_tasks;
create policy "managers update tasks" on public.team_tasks for update to authenticated
 using (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id))
 with check (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id)
  and (assignee_user_id is null or exists(select 1 from public.memberships m where m.organisation_id=team_tasks.organisation_id and m.user_id=team_tasks.assignee_user_id)));
revoke update on public.team_tasks from authenticated, anon;
grant update (title,department,assignee_user_id,priority,status,due_date,notes) on public.team_tasks to authenticated;

-- The person a task is assigned to may update its progress.
create or replace function public.update_task_status(p_task uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.team_tasks%rowtype;
begin
 select * into t from public.team_tasks where id=p_task for update;
 if not found or not public.is_org_member(t.organisation_id) then raise exception 'Task not found'; end if;
 if not (public.is_org_manager(t.organisation_id) or coalesce(t.assignee_user_id=auth.uid(),false)) then raise exception 'Only the assignee or a manager can update this task'; end if;
 if not public.org_can_write(t.organisation_id) then raise exception 'This workspace is read-only until a plan is active'; end if;
 if p_status not in ('open','in_progress','completed') then raise exception 'Invalid status'; end if;
 update public.team_tasks set status=p_status where id=t.id;
 if p_status='completed' and t.created_by<>auth.uid() then
  perform public.notify(t.organisation_id,t.created_by,'task_completed','Task completed',t.title,'/tasks',null);
 end if;
end;$$;
revoke all on function public.update_task_status(uuid,text) from public, anon;
grant execute on function public.update_task_status(uuid,text) to authenticated;

create or replace function public.notify_task_assignee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if new.assignee_user_id is not null and (tg_op='INSERT' or new.assignee_user_id is distinct from old.assignee_user_id) then
  perform public.notify(new.organisation_id,new.assignee_user_id,'task_assigned','New task assigned to you',new.title,'/tasks','task:'||new.id||':'||new.assignee_user_id);
 end if;
 return new;
end;$$;
drop trigger if exists team_tasks_notify on public.team_tasks;
create trigger team_tasks_notify after insert or update of assignee_user_id on public.team_tasks
 for each row execute function public.notify_task_assignee();

create or replace function public.notify_courier_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if new.owner_user_id is not null and (tg_op='INSERT' or new.owner_user_id is distinct from old.owner_user_id) then
  perform public.notify(new.organisation_id,new.owner_user_id,'courier_assigned','Courier issue assigned to you',new.title,'/couriers','courier:'||new.id||':'||new.owner_user_id);
 end if;
 return new;
end;$$;
drop trigger if exists courier_issues_notify on public.courier_issues;
create trigger courier_issues_notify after insert or update of owner_user_id on public.courier_issues
 for each row execute function public.notify_courier_owner();

-- Stock movements, counts and purchase orders also respect the plan.
drop policy if exists "members submit stock counts" on public.stock_counts;
create policy "members submit stock counts" on public.stock_counts for insert to authenticated
 with check (public.is_org_member(organisation_id) and public.org_can_write(organisation_id) and counted_by=auth.uid()
  and status='pending' and reviewed_by is null and reviewed_at is null);
revoke update, delete on public.stock_counts from authenticated, anon;
drop policy if exists "managers create purchase orders" on public.purchase_orders;
create policy "managers create purchase orders" on public.purchase_orders for insert to authenticated
 with check (public.is_org_manager(organisation_id) and public.org_can_write(organisation_id) and created_by=auth.uid() and status='ordered');
revoke update, delete on public.purchase_orders from authenticated, anon;
revoke insert, update, delete on public.stock_movements from authenticated, anon;
revoke insert, update, delete on public.activity_events from authenticated, anon;
revoke insert, update, delete on public.organisations, public.memberships from authenticated, anon;

create or replace function public.record_stock_movement_checked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is not null and not public.org_can_write(new.organisation_id) then
  raise exception 'This workspace is read-only until a plan is active'; end if;
 return new;
end;$$;
drop trigger if exists stock_movements_plan_check on public.stock_movements;
create trigger stock_movements_plan_check before insert on public.stock_movements
 for each row execute function public.record_stock_movement_checked();

-- ---------------------------------------------------------------------------
-- 5. Recovery cases: every change goes through an audited function
-- ---------------------------------------------------------------------------
alter table public.recovery_case_events drop constraint if exists recovery_case_events_event_type_check;
alter table public.recovery_case_events add constraint recovery_case_events_event_type_check
 check (event_type in ('created','status_changed','assigned','note','recovery_confirmed','loss_updated','reopened'));
alter table public.recovery_cases add column if not exists recovery_type text
 check (recovery_type is null or recovery_type in ('credit_note','refund','replacement','stock_correction','other'));

-- Staff see cases they created or are assigned to; managers see all cases in the workspace.
drop policy if exists "members read recovery cases" on public.recovery_cases;
create policy "members read recovery cases" on public.recovery_cases for select to authenticated using (
 public.is_org_manager(organisation_id) or (public.is_org_member(organisation_id)
  and (created_by=(select auth.uid()) or assigned_to=(select auth.uid()))));
drop policy if exists "members read recovery history" on public.recovery_case_events;
create policy "members read recovery history" on public.recovery_case_events for select to authenticated using (
 exists(select 1 from public.recovery_cases c where c.id=recovery_case_events.case_id and c.organisation_id=recovery_case_events.organisation_id
  and (public.is_org_manager(c.organisation_id) or (public.is_org_member(c.organisation_id)
   and (c.created_by=(select auth.uid()) or c.assigned_to=(select auth.uid()))))));
drop policy if exists "members create recovery cases" on public.recovery_cases;
revoke insert on public.recovery_cases from authenticated;

create or replace function public.can_view_case(c public.recovery_cases)
returns boolean language sql stable security definer set search_path = '' as $$
 select public.is_org_manager(c.organisation_id) or (public.is_org_member(c.organisation_id)
  and (c.created_by=(select auth.uid()) or c.assigned_to=(select auth.uid())))
$$;
revoke all on function public.can_view_case(public.recovery_cases) from public, anon;

create or replace function public.create_recovery_case(
 p_org uuid, p_category text, p_issue_type text, p_title text, p_description text default '',
 p_supplier text default null, p_reference text default null, p_expected text default null, p_received text default null,
 p_priority text default 'medium', p_estimated_loss numeric default 0, p_due_date date default null,
 p_assigned_to uuid default null, p_department text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_status text := 'open';
begin
 if not public.is_org_member(p_org) then raise exception 'Not a member of this workspace'; end if;
 if not public.org_can_write(p_org) then raise exception 'This workspace is read-only until a plan is active'; end if;
 if p_assigned_to is not null then
  if not public.is_org_manager(p_org) then raise exception 'Only managers can assign cases'; end if;
  if not exists(select 1 from public.memberships m where m.organisation_id=p_org and m.user_id=p_assigned_to) then raise exception 'Assignee is not a member'; end if;
  v_status := 'assigned';
 end if;
 if p_estimated_loss is null or p_estimated_loss < 0 or p_estimated_loss > 1000000000 then raise exception 'Invalid estimated loss'; end if;
 if length(coalesce(p_description,''))>4000 or length(coalesce(p_supplier,''))>160 or length(coalesce(p_reference,''))>120
  or length(coalesce(p_expected,''))>1000 or length(coalesce(p_received,''))>1000 then raise exception 'A field is too long'; end if;
 insert into public.recovery_cases(organisation_id,created_by,assigned_to,category,issue_type,title,description,department,supplier,
   reference_number,expected_items,received_items,priority,status,estimated_loss,due_date)
 values(p_org,auth.uid(),p_assigned_to,p_category,trim(p_issue_type),trim(p_title),coalesce(p_description,''),nullif(trim(p_department),''),
   nullif(trim(p_supplier),''),nullif(trim(p_reference),''),nullif(trim(p_expected),''),nullif(trim(p_received),''),p_priority,v_status,
   round(p_estimated_loss,2),p_due_date)
 returning id into v_id;
 insert into public.recovery_case_events(organisation_id,case_id,event_type,note,amount) values(p_org,v_id,'created','Case created',round(p_estimated_loss,2));
 if p_assigned_to is not null then
  insert into public.recovery_case_events(organisation_id,case_id,event_type,note) values(p_org,v_id,'assigned','Assigned at creation');
  perform public.notify(p_org,p_assigned_to,'case_assigned','Recovery case assigned to you',trim(p_title),'/cases/'||v_id,'case:'||v_id||':'||p_assigned_to);
 end if;
 return v_id;
end;$$;
revoke all on function public.create_recovery_case(uuid,text,text,text,text,text,text,text,text,text,numeric,date,uuid,text) from public, anon;
grant execute on function public.create_recovery_case(uuid,text,text,text,text,text,text,text,text,text,numeric,date,uuid,text) to authenticated;

create or replace function public.assign_recovery_case(p_case uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.recovery_cases%rowtype; v_name text;
begin
 select * into c from public.recovery_cases where id=p_case for update;
 if not found or not public.is_org_manager(c.organisation_id) then raise exception 'Case not found or manager access required'; end if;
 if not public.org_can_write(c.organisation_id) then raise exception 'This workspace is read-only until a plan is active'; end if;
 if c.status in ('resolved','closed') then raise exception 'Reopen the case before reassigning it'; end if;
 if p_user is not null then
  select coalesce(full_name,email) into v_name from public.memberships where organisation_id=c.organisation_id and user_id=p_user;
  if not found then raise exception 'Assignee is not a member'; end if;
 end if;
 update public.recovery_cases set assigned_to=p_user, status=case when status='open' and p_user is not null then 'assigned' else status end, updated_at=now() where id=c.id;
 insert into public.recovery_case_events(organisation_id,case_id,event_type,note)
  values(c.organisation_id,c.id,'assigned',case when p_user is null then 'Unassigned' else 'Assigned to '||coalesce(v_name,'a team member') end);
 perform public.notify(c.organisation_id,p_user,'case_assigned','Recovery case assigned to you',c.title,'/cases/'||c.id,'case:'||c.id||':'||coalesce(p_user::text,''));
end;$$;
revoke all on function public.assign_recovery_case(uuid,uuid) from public, anon;
grant execute on function public.assign_recovery_case(uuid,uuid) to authenticated;

-- Allowed: open/assigned -> investigating -> waiting_supplier -> resolved | closed (no recovery).
create or replace function public.set_recovery_status(p_case uuid, p_status text, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare c public.recovery_cases%rowtype; v_mgr boolean;
begin
 select * into c from public.recovery_cases where id=p_case for update;
 if not found or not public.can_view_case(c) then raise exception 'Case not found'; end if;
 if not public.org_can_write(c.organisation_id) then raise exception 'This workspace is read-only until a plan is active'; end if;
 v_mgr := public.is_org_manager(c.organisation_id);
 if not (v_mgr or coalesce(c.assigned_to=auth.uid(),false)) then raise exception 'Only the assigned person or a manager can change the status'; end if;
 if p_status not in ('investigating','waiting_supplier','resolved','closed') then raise exception 'Invalid status'; end if;
 if c.status in ('resolved','closed') then raise exception 'This case is closed. A manager can reopen it.'; end if;
 if p_status in ('resolved','closed') and not v_mgr then raise exception 'Only a manager can resolve or close a case'; end if;
 if p_status='closed' and length(trim(coalesce(p_note,'')))<3 then raise exception 'Add a short reason for closing without recovery'; end if;
 if length(coalesce(p_note,''))>2000 then raise exception 'Note is too long'; end if;
 update public.recovery_cases set status=p_status, updated_at=now(),
  resolved_at=case when p_status in ('resolved','closed') then now() else null end where id=c.id;
 insert into public.recovery_case_events(organisation_id,case_id,event_type,note)
  values(c.organisation_id,c.id,'status_changed',replace(c.status,'_',' ')||' → '||replace(p_status,'_',' ')||coalesce(nullif(': '||trim(p_note),': '),''));
 if c.created_by<>auth.uid() then
  perform public.notify(c.organisation_id,c.created_by,'case_status','Case update: '||replace(p_status,'_',' '),c.title,'/cases/'||c.id,null);
 end if;
end;$$;
revoke all on function public.set_recovery_status(uuid,text,text) from public, anon;
grant execute on function public.set_recovery_status(uuid,text,text) to authenticated;

create or replace function public.reopen_recovery_case(p_case uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.recovery_cases%rowtype;
begin
 select * into c from public.recovery_cases where id=p_case for update;
 if not found or not public.is_org_manager(c.organisation_id) then raise exception 'Case not found or manager access required'; end if;
 if not public.org_can_write(c.organisation_id) then raise exception 'This workspace is read-only until a plan is active'; end if;
 if c.status not in ('resolved','closed') then raise exception 'Case is not closed'; end if;
 if length(trim(coalesce(p_reason,'')))<3 then raise exception 'Add a reason for reopening'; end if;
 update public.recovery_cases set status='investigating', resolved_at=null, updated_at=now() where id=c.id;
 insert into public.recovery_case_events(organisation_id,case_id,event_type,note) values(c.organisation_id,c.id,'reopened',left(trim(p_reason),2000));
end;$$;
revoke all on function public.reopen_recovery_case(uuid,text) from public, anon;
grant execute on function public.reopen_recovery_case(uuid,text) to authenticated;

create or replace function public.add_recovery_note(p_case uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.recovery_cases%rowtype;
begin
 select * into c from public.recovery_cases where id=p_case;
 if not found or not public.can_view_case(c) then raise exception 'Case not found'; end if;
 if not public.org_can_write(c.organisation_id) then raise exception 'This workspace is read-only until a plan is active'; end if;
 if length(trim(coalesce(p_note,''))) not between 1 and 2000 then raise exception 'Note must be 1 to 2000 characters'; end if;
 insert into public.recovery_case_events(organisation_id,case_id,event_type,note) values(c.organisation_id,c.id,'note',trim(p_note));
 update public.recovery_cases set updated_at=now() where id=c.id;
end;$$;
revoke all on function public.add_recovery_note(uuid,text) from public, anon;
grant execute on function public.add_recovery_note(uuid,text) to authenticated;

-- Only a manager records money actually received (credit note, refund, replacement or correction).
create or replace function public.confirm_recovery(p_case uuid, p_amount numeric, p_type text, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare c public.recovery_cases%rowtype;
begin
 select * into c from public.recovery_cases where id=p_case for update;
 if not found or not public.is_org_manager(c.organisation_id) then raise exception 'Case not found or manager access required'; end if;
 if not public.org_can_write(c.organisation_id) then raise exception 'This workspace is read-only until a plan is active'; end if;
 if c.status in ('resolved','closed') then raise exception 'Reopen the case before recording a recovery'; end if;
 if p_amount is null or p_amount <= 0 then raise exception 'Enter the amount actually recovered'; end if;
 if round(p_amount,2) + c.confirmed_recovered > c.estimated_loss then
  raise exception 'Recovered total cannot exceed the estimated loss. Update the estimate first if needed.'; end if;
 if p_type not in ('credit_note','refund','replacement','stock_correction','other') then raise exception 'Choose how it was recovered'; end if;
 if length(coalesce(p_note,''))>2000 then raise exception 'Note is too long'; end if;
 update public.recovery_cases set confirmed_recovered=confirmed_recovered+round(p_amount,2), recovery_type=p_type, updated_at=now() where id=c.id;
 insert into public.recovery_case_events(organisation_id,case_id,event_type,note,amount)
  values(c.organisation_id,c.id,'recovery_confirmed',replace(p_type,'_',' ')||coalesce(nullif(': '||trim(p_note),': '),''),round(p_amount,2));
end;$$;
revoke all on function public.confirm_recovery(uuid,numeric,text,text) from public, anon;
grant execute on function public.confirm_recovery(uuid,numeric,text,text) to authenticated;

create or replace function public.update_estimated_loss(p_case uuid, p_amount numeric, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.recovery_cases%rowtype;
begin
 select * into c from public.recovery_cases where id=p_case for update;
 if not found or not public.is_org_manager(c.organisation_id) then raise exception 'Case not found or manager access required'; end if;
 if not public.org_can_write(c.organisation_id) then raise exception 'This workspace is read-only until a plan is active'; end if;
 if c.status in ('resolved','closed') then raise exception 'Reopen the case before changing the estimate'; end if;
 if p_amount is null or p_amount < c.confirmed_recovered or p_amount > 1000000000 then raise exception 'Estimate cannot be below the amount already recovered'; end if;
 if length(trim(coalesce(p_reason,'')))<3 then raise exception 'Add a reason for the change'; end if;
 update public.recovery_cases set estimated_loss=round(p_amount,2), updated_at=now() where id=c.id;
 insert into public.recovery_case_events(organisation_id,case_id,event_type,note,amount)
  values(c.organisation_id,c.id,'loss_updated','Estimate changed from '||c.estimated_loss||': '||left(trim(p_reason),1900),round(p_amount,2));
end;$$;
revoke all on function public.update_estimated_loss(uuid,numeric,text) from public, anon;
grant execute on function public.update_estimated_loss(uuid,numeric,text) to authenticated;

-- Dashboard totals for the caller's view (staff only see their own cases' numbers).
create or replace function public.recovery_summary(p_org uuid)
returns table(open_cases bigint, overdue_cases bigint, at_risk numeric, recovered numeric, closed_cases bigint)
language sql stable security definer set search_path = '' as $$
 select count(*) filter (where c.status not in ('resolved','closed')),
  count(*) filter (where c.status not in ('resolved','closed') and c.due_date < current_date),
  coalesce(sum(c.estimated_loss - c.confirmed_recovered) filter (where c.status not in ('resolved','closed')),0),
  coalesce(sum(c.confirmed_recovered),0),
  count(*) filter (where c.status in ('resolved','closed'))
 from public.recovery_cases c where c.organisation_id=p_org and public.can_view_case(c)
$$;
revoke all on function public.recovery_summary(uuid) from public, anon;
grant execute on function public.recovery_summary(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Safe deletion also checks the newer tables
-- ---------------------------------------------------------------------------
create or replace function public.delete_empty_organisation(p_organisation_id uuid, p_confirm_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 select o.name into v_name from public.organisations o where o.id=p_organisation_id and o.created_by=auth.uid() for update;
 if v_name is null then raise exception 'Only the workspace creator can delete it'; end if;
 if p_confirm_name is distinct from v_name then raise exception 'Workspace name does not match'; end if;
 if not exists(select 1 from public.memberships m where m.organisation_id=p_organisation_id and m.user_id=auth.uid() and m.role='owner')
  then raise exception 'Owner permission required'; end if;
 if (select count(*) from public.memberships m where m.organisation_id=p_organisation_id)<>1
  then raise exception 'Workspace has other members. Deletion blocked'; end if;
 if exists(select 1 from public.stock_items where organisation_id=p_organisation_id)
  or exists(select 1 from public.stock_requests where organisation_id=p_organisation_id)
  or exists(select 1 from public.courier_issues where organisation_id=p_organisation_id)
  or exists(select 1 from public.team_tasks where organisation_id=p_organisation_id)
  or exists(select 1 from public.activity_events where organisation_id=p_organisation_id)
  or exists(select 1 from public.recovery_cases where organisation_id=p_organisation_id)
  or exists(select 1 from public.purchase_orders where organisation_id=p_organisation_id)
  or exists(select 1 from public.stock_counts where organisation_id=p_organisation_id)
  then raise exception 'Workspace contains business records. Deletion blocked'; end if;
 delete from public.organisations where id=p_organisation_id;
end;$$;
revoke all on function public.delete_empty_organisation(uuid,text) from public, anon;
grant execute on function public.delete_empty_organisation(uuid,text) to authenticated;

-- Nothing in the public schema is available to signed-out visitors.
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon;
revoke execute on function public.is_org_member(uuid), public.is_org_manager(uuid), public.is_org_admin(uuid), public.org_can_write(uuid) from public;
grant execute on function public.is_org_member(uuid), public.is_org_manager(uuid), public.is_org_admin(uuid), public.org_can_write(uuid) to authenticated;
