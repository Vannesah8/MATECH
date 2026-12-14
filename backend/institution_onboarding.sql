-- MaTech onboarding extension. Apply after foundation.sql; stage and test first.
begin;
create table public.platform_administrators(
 user_id uuid primary key references auth.users(id) on delete cascade,
 active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.platform_administrators enable row level security;
revoke all on public.platform_administrators from public, anon, authenticated;
grant select on public.platform_administrators to authenticated;
create policy platform_admin_self on public.platform_administrators for select to authenticated
 using (user_id=(select auth.uid()) and active);

create table public.institution_requests(
 id uuid primary key default gen_random_uuid(),
 requester_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 120),
 institution_type text not null check(institution_type in ('club','academy','school','university','federation','association','sports_management')),
 sport text not null check(sport in ('football','rugby','athletics','basketball')),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewed_by uuid references auth.users(id) on delete set null,
 organization_id uuid unique references public.organizations(id),
 constraint request_state_valid check (
 (status='pending' and reviewed_at is null and reviewed_by is null and organization_id is null)
 or (status='approved' and reviewed_at is not null and organization_id is not null)
 or (status='rejected' and reviewed_at is not null and organization_id is null))
);
create unique index one_pending_institution_request on public.institution_requests(requester_id) where status='pending';
create index institution_requests_queue on public.institution_requests(status,created_at);
alter table public.institution_requests enable row level security;
revoke all on public.institution_requests from public, anon, authenticated;
grant select on public.institution_requests to authenticated;
grant insert(name,institution_type,sport) on public.institution_requests to authenticated;
grant update(status) on public.institution_requests to authenticated;
create policy institution_request_read on public.institution_requests for select to authenticated
 using (requester_id=(select auth.uid()) or exists(select 1 from public.platform_administrators p where p.user_id=(select auth.uid()) and p.active));
create policy institution_request_submit on public.institution_requests for insert to authenticated
 with check (requester_id=(select auth.uid()) and status='pending' and organization_id is null and reviewed_at is null and reviewed_by is null);
create policy institution_request_review on public.institution_requests for update to authenticated
 using (status='pending' and requester_id<>(select auth.uid()) and exists(select 1 from public.platform_administrators p where p.user_id=(select auth.uid()) and p.active))
 with check (status in ('approved','rejected') and requester_id<>(select auth.uid()) and exists(select 1 from public.platform_administrators p where p.user_id=(select auth.uid()) and p.active));

-- Privileged work is restricted to this unexposed trigger, not a callable RPC.
-- Only an authorized platform admin may provision a new tenant for another confirmed account.
-- The review update and all provisioning inserts run in one transaction.
create function matech_private.process_institution_request()
returns trigger language plpgsql security definer set search_path = '' as $$
declare actor uuid := (select auth.uid()); new_org uuid;
begin
 if actor is null or not exists(select 1 from auth.users u where u.id=actor and u.email_confirmed_at is not null and u.email is not null) then
  raise exception 'Confirmed email required' using errcode='42501';
 end if;
 if tg_op='INSERT' then
  if new.requester_id<>actor or new.status<>'pending' or new.reviewed_by is not null or new.reviewed_at is not null or new.organization_id is not null then
   raise exception 'Invalid request' using errcode='42501';
  end if;
  new.name=trim(new.name);
  return new;
 end if;
 if actor=old.requester_id or not exists(select 1 from public.platform_administrators p where p.user_id=actor and p.active) then
  raise exception 'Independent platform approval required' using errcode='42501';
 end if;
 if old.status<>'pending' or new.status not in ('approved','rejected') then
  raise exception 'Request is not pending' using errcode='23514';
 end if;
 if new.id is distinct from old.id or new.requester_id is distinct from old.requester_id or new.name is distinct from old.name or new.institution_type is distinct from old.institution_type or new.sport is distinct from old.sport or new.created_at is distinct from old.created_at or new.reviewed_at is distinct from old.reviewed_at or new.reviewed_by is distinct from old.reviewed_by or new.organization_id is distinct from old.organization_id then
  raise exception 'Request identity and review metadata are immutable' using errcode='42501';
 end if;
 if new.status='approved' then
  if not exists(select 1 from auth.users u where u.id=old.requester_id and u.email_confirmed_at is not null and u.email is not null) then
   raise exception 'Requester email not confirmed' using errcode='42501';
  end if;
  insert into public.organizations(name,institution_type) values(old.name,old.institution_type) returning id into new_org;
  insert into public.organization_members(organization_id,user_id,role) values(new_org,old.requester_id,'owner');
  insert into public.workspaces(organization_id,sport,name) values(new_org,old.sport,initcap(old.sport));
  new.organization_id=new_org;
 end if;
 new.reviewed_by=actor;
 new.reviewed_at=now();
 return new;
end;
$$;
revoke all on function matech_private.process_institution_request() from public, anon, authenticated;
create trigger process_institution_request before insert or update on public.institution_requests
 for each row execute function matech_private.process_institution_request();
commit;
