-- Disposable staging database only, after foundation.sql and institution_onboarding.sql.
-- No permanent records: all writes roll back.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('81000000-0000-4000-8000-000000000001','onboarding-test-1@example.invalid',now()),
 ('81000000-0000-4000-8000-000000000002','onboarding-test-2@example.invalid',now()),
 ('81000000-0000-4000-8000-000000000003','onboarding-admin@example.invalid',now());
insert into public.platform_administrators(user_id) values ('81000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
insert into public.institution_requests(name,institution_type,sport) values('Test academy','academy','athletics');
do $$ begin
 if (select count(*) from public.institution_requests where name='Test academy')<>1 then raise exception 'Requester cannot read own application'; end if;
 update public.institution_requests set status='approved' where name='Test academy';
 if found then raise exception 'Self approval succeeded'; end if;
 begin
 insert into public.platform_administrators(user_id) values('81000000-0000-4000-8000-000000000001');
 raise exception 'Self promotion succeeded';
 exception when insufficient_privilege then null; end;
 begin
 insert into public.institution_requests(name,institution_type,sport,status) values('Invalid','club','football','approved');
 raise exception 'Forged status succeeded';
 exception when insufficient_privilege then null; end;
 begin
 insert into public.institution_requests(name,institution_type,sport) values('Duplicate','club','football');
 raise exception 'Duplicate pending application succeeded';
 exception when unique_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000002',true);
do $$ begin
 if exists(select 1 from public.institution_requests where name='Test academy') then raise exception 'Cross-user request visible'; end if;
end $$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000003',true);
update public.institution_requests set status='approved' where name='Test academy' and status='pending';
do $$ begin
 if not exists(select 1 from public.institution_requests where name='Test academy' and status='approved' and organization_id is not null and reviewed_by='81000000-0000-4000-8000-000000000003') then raise exception 'Approval not recorded'; end if;
 if exists(select 1 from public.organizations where name='Test academy') then raise exception 'Platform reviewer gained tenant data access'; end if;
 update public.institution_requests set status='approved' where name='Test academy';
 if found then raise exception 'Repeated approval succeeded'; end if;
end $$;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
do $$ begin
 if not exists(select 1 from public.organizations where name='Test academy') then raise exception 'Owner missing institution'; end if;
 if not exists(select 1 from public.organization_members m join public.organizations o on o.id=m.organization_id where o.name='Test academy' and m.user_id='81000000-0000-4000-8000-000000000001' and m.role='owner' and m.active) then raise exception 'Owner membership missing'; end if;
 if not exists(select 1 from public.workspaces w join public.organizations o on o.id=w.organization_id where o.name='Test academy' and w.sport='athletics') then raise exception 'First workspace missing'; end if;
end $$;
rollback;
