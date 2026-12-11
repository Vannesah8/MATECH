-- Run only in a disposable MaTech test database as migration owner.
-- Rollback leaves no fixtures. Assumes Supabase auth schema and the MaTech schema.
begin;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','matech-owner-a@example.invalid'),
 ('10000000-0000-4000-8000-000000000002','matech-coach-b@example.invalid'),
 ('10000000-0000-4000-8000-000000000003','matech-athlete-a@example.invalid');
insert into public.organizations(id,name,institution_type) values
 ('20000000-0000-4000-8000-000000000001','Test A','club'),
 ('20000000-0000-4000-8000-000000000002','Test B','club');
insert into public.organization_members(organization_id,user_id,role) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','owner'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','coach'),
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000003','athlete');
insert into public.workspaces(id,organization_id,sport,name) values
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','football','Football'),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','football','Football');
insert into public.squads(id,organization_id,workspace_id,name) values
 ('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Squad A'),
 ('40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','Squad B');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ begin
 if (select count(*) from public.squads)<>1 then raise exception 'Owner isolation failed'; end if;
 if exists(select 1 from public.squads where name='Squad B') then raise exception 'Cross-tenant read'; end if;
 begin
 insert into public.squads(organization_id,workspace_id,name) values
 ('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','Forbidden');
 raise exception 'Cross-tenant insert succeeded';
 exception when insufficient_privilege then null; end;
 begin
 insert into public.athletes(organization_id,workspace_id,squad_id,display_name,position) values
 ('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','Test','Forward');
 raise exception 'Cross-tenant foreign key succeeded';
 exception when foreign_key_violation then null; end;
 begin
 update public.organization_members set role='owner' where user_id='10000000-0000-4000-8000-000000000003';
 raise exception 'Client membership mutation succeeded';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.squads)<>1 then raise exception 'Coach isolation failed'; end if;
 insert into public.athletes(organization_id,workspace_id,squad_id,display_name,position)
 values ('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002','Test player','Forward');
 begin
 insert into public.partnerships(organization_id,workspace_id,partner_name,deliverable)
 values ('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','Test','Test');
 raise exception 'Coach commercial write succeeded';
 exception when insufficient_privilege then null; end;
 if exists(select 1 from public.audit_events) then raise exception 'Coach audit read succeeded'; end if;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$ begin
 if exists(select 1 from public.athletes) or exists(select 1 from public.squads) then raise exception 'Athlete staff data exposed'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.audit_events where table_name='athletes' and operation='INSERT') then raise exception 'Audit event missing'; end if;
end $$;
rollback;
