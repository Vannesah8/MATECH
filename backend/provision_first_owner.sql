-- Run in the dedicated MaTech project's SQL Editor as a trusted administrator.
-- First create a confirmed user in Authentication > Users.
-- Replace both placeholders before running. Never paste a password into SQL.
begin;
do $$
declare
  owner_id uuid := '00000000-0000-0000-0000-000000000000';
  institution_name text := 'YOUR_INSTITUTION_NAME';
  new_org uuid;
begin
  if owner_id='00000000-0000-0000-0000-000000000000' or institution_name='YOUR_INSTITUTION_NAME' then
    raise exception 'Replace owner UUID and institution name first';
  end if;
  if not exists(select 1 from auth.users where id=owner_id and email_confirmed_at is not null) then
    raise exception 'A confirmed Supabase Auth user is required';
  end if;
  if exists(select 1 from public.organization_members where user_id=owner_id and active and role='owner') then
    raise exception 'This user already owns an institution. Review existing memberships before provisioning another.';
  end if;
  insert into public.organizations(name,institution_type)
  values (institution_name,'club') returning id into new_org;
  insert into public.organization_members(organization_id,user_id,role)
  values (new_org,owner_id,'owner');
  insert into public.workspaces(organization_id,sport,name)
  values (new_org,'football','Football');
end $$;
commit;
