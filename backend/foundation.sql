-- MaTech dedicated database only. Initial schema; review and test before deployment.
-- Execute as migration owner, never from an application client.
begin;
create schema matech_private;
revoke all on schema matech_private from public, anon, authenticated;
grant usage on schema matech_private to authenticated;

create table public.organizations(
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 120),
 institution_type text not null check(institution_type in ('club','academy','school','university','federation','association','sports_management')),
 created_at timestamptz not null default now()
);
create table public.organization_members(
 organization_id uuid not null references public.organizations(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('owner','admin','coach','analyst','scout','operations','finance','commercial','athlete')),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 primary key(organization_id,user_id)
);
create index organization_members_user_idx on public.organization_members(user_id,organization_id) where active;
create table public.workspaces(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 sport text not null check(sport in ('football','rugby','athletics','basketball')),
 name text not null check(length(trim(name)) between 1 and 120),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,id),
 unique(organization_id,sport)
);
-- Role checks bypass only membership RLS, not domain table RLS. The private schema must
-- not be added to Data API exposed schemas. No user-provided JWT metadata is trusted.
create function matech_private.has_role(p_org uuid, p_roles text[])
returns boolean language sql stable security definer set search_path = ''
as $$
 select (select auth.uid()) is not null
 and exists(select 1 from public.organization_members m
   where m.organization_id=p_org and m.user_id=(select auth.uid())
   and m.active and m.role=any(p_roles));
$$;
revoke all on function matech_private.has_role(uuid,text[]) from public, anon, authenticated;
grant execute on function matech_private.has_role(uuid,text[]) to authenticated;

create function matech_private.guard_workspace()
returns trigger language plpgsql set search_path = '' as $$
begin
 if new.id is distinct from old.id or new.organization_id is distinct from old.organization_id or new.sport is distinct from old.sport then
  raise exception 'Workspace identity is immutable' using errcode='23514';
 end if;
 new.updated_at=now(); return new;
end; $$;
create trigger workspace_identity before update on public.workspaces
 for each row execute function matech_private.guard_workspace();

create function matech_private.guard_record()
returns trigger language plpgsql set search_path = '' as $$
begin
 if new.id is distinct from old.id or new.organization_id is distinct from old.organization_id or new.workspace_id is distinct from old.workspace_id then
  raise exception 'Record identity is immutable' using errcode='23514';
 end if;
 new.updated_at=now(); return new;
end; $$;

create table public.audit_events(
 id bigint generated always as identity primary key,
 organization_id uuid not null references public.organizations(id),
 actor_id uuid, table_name text not null,
 record_id text not null, operation text not null check(operation in ('INSERT','UPDATE','DELETE')),
 occurred_at timestamptz not null default now()
);
create index audit_org_time_idx on public.audit_events(organization_id,occurred_at desc);
-- Audit stores metadata only, never full athlete, contract or clinical records.
create function matech_private.audit_record()
returns trigger language plpgsql security definer set search_path = '' as $$
declare payload jsonb;
begin
 if tg_op='DELETE' then payload=to_jsonb(old); else payload=to_jsonb(new); end if;
 insert into public.audit_events(organization_id,actor_id,table_name,record_id,operation)
 values ((payload->>'organization_id')::uuid,(select auth.uid()),tg_table_name,
 coalesce(payload->>'id',payload->>'user_id'),tg_op);
 if tg_op='DELETE' then return old; end if; return new;
end; $$;
revoke all on function matech_private.audit_record() from public, anon, authenticated;
revoke all on function matech_private.guard_record() from public, anon, authenticated;
revoke all on function matech_private.guard_workspace() from public, anon, authenticated;

create table public.squads(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 name text not null check (length(trim(name)) between 1 and 120),
 coach_name text, age_group text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger squads_identity before update on public.squads
 for each row execute function matech_private.guard_record();

create table public.athletes(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 squad_id uuid, display_name text not null check (length(trim(display_name)) between 1 and 120),
 jersey_number integer check (jersey_number between 0 and 999),
 position text not null, status text not null default 'active' check(status in ('active','inactive','archived')),
 rating numeric(5,2) check(rating between 0 and 100),
 foreign key(organization_id,workspace_id,squad_id) references public.squads(organization_id,workspace_id,id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger athletes_identity before update on public.athletes
 for each row execute function matech_private.guard_record();
create index athletes_squad_id_idx on public.athletes(organization_id,workspace_id,squad_id);

create table public.training_sessions(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 squad_id uuid not null, title text not null, session_date date not null,
 starts_at timestamptz, ends_at timestamptz, status text not null default 'scheduled' check(status in ('scheduled','completed','cancelled')),
 check(ends_at is null or starts_at is null or ends_at>=starts_at),
 foreign key(organization_id,workspace_id,squad_id) references public.squads(organization_id,workspace_id,id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger training_sessions_identity before update on public.training_sessions
 for each row execute function matech_private.guard_record();
create index training_sessions_squad_id_idx on public.training_sessions(organization_id,workspace_id,squad_id);

create table public.fixtures(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 squad_id uuid not null, title text not null, event_date date not null, opponent text,
 status text not null default 'scheduled' check(status in ('scheduled','completed','cancelled')), result text,
 foreign key(organization_id,workspace_id,squad_id) references public.squads(organization_id,workspace_id,id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger fixtures_identity before update on public.fixtures
 for each row execute function matech_private.guard_record();
create index fixtures_squad_id_idx on public.fixtures(organization_id,workspace_id,squad_id);

create table public.match_reports(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 fixture_id uuid not null, athlete_id uuid, discipline text,
 metrics jsonb not null default '{}'::jsonb check(jsonb_typeof(metrics)='object'),
 notes text,
 foreign key(organization_id,workspace_id,fixture_id) references public.fixtures(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id,athlete_id) references public.athletes(organization_id,workspace_id,id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger match_reports_identity before update on public.match_reports
 for each row execute function matech_private.guard_record();
create index match_reports_fixture_id_idx on public.match_reports(organization_id,workspace_id,fixture_id);
create index match_reports_athlete_id_idx on public.match_reports(organization_id,workspace_id,athlete_id);

create table public.development_plans(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 athlete_id uuid not null, title text not null, review_date date,
 progress integer not null default 0 check(progress between 0 and 100),
 status text not null default 'planned' check(status in ('planned','in_progress','achieved')), coach_feedback text,
 foreign key(organization_id,workspace_id,athlete_id) references public.athletes(organization_id,workspace_id,id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger development_plans_identity before update on public.development_plans
 for each row execute function matech_private.guard_record();
create index development_plans_athlete_id_idx on public.development_plans(organization_id,workspace_id,athlete_id);

create table public.training_logs(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 athlete_id uuid not null, session_id uuid not null,
 attendance text not null check(attendance in ('present','absent','excused')),
 minutes integer not null check(minutes between 0 and 1440),
 effort integer not null check(effort between 0 and 10),
 session_load integer generated always as (minutes*effort) stored,
 test_name text, test_result text,
 check(attendance='present' or (minutes=0 and effort=0)),
 unique(organization_id,workspace_id,athlete_id,session_id),
 foreign key(organization_id,workspace_id,athlete_id) references public.athletes(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id,session_id) references public.training_sessions(organization_id,workspace_id,id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger training_logs_identity before update on public.training_logs
 for each row execute function matech_private.guard_record();
create index training_logs_athlete_id_idx on public.training_logs(organization_id,workspace_id,athlete_id);
create index training_logs_session_id_idx on public.training_logs(organization_id,workspace_id,session_id);

create table public.scouting_prospects(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 display_name text not null, current_organization text, position text,
 rating numeric(5,2) check(rating between 0 and 100), potential text,
 stage text not null default 'watching' check(stage in ('watching','shortlisted','trial','offer','closed')),
 notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger scouting_prospects_identity before update on public.scouting_prospects
 for each row execute function matech_private.guard_record();

create table public.strategic_objectives(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 title text not null, department text not null, target_date date,
 progress integer not null default 0 check(progress between 0 and 100),
 status text not null default 'planned' check(status in ('planned','in_progress','achieved')), notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger strategic_objectives_identity before update on public.strategic_objectives
 for each row execute function matech_private.guard_record();

create table public.equipment(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 name text not null, department text, quantity integer not null check(quantity>=0),
 condition text not null check(condition in ('good','service_required','retired')), notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger equipment_identity before update on public.equipment
 for each row execute function matech_private.guard_record();

create table public.partnerships(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 partner_name text not null, deliverable text not null, due_date date,
 status text not null default 'planned' check(status in ('planned','in_progress','delivered')),
 audience_reach bigint check(audience_reach>=0), notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger partnerships_identity before update on public.partnerships
 for each row execute function matech_private.guard_record();

create table public.lineups(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 squad_id uuid not null, fixture_id uuid, name text not null, formation text not null,
 foreign key(organization_id,workspace_id,squad_id) references public.squads(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id,fixture_id) references public.fixtures(organization_id,workspace_id,id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger lineups_identity before update on public.lineups
 for each row execute function matech_private.guard_record();
create index lineups_squad_id_idx on public.lineups(organization_id,workspace_id,squad_id);
create index lineups_fixture_id_idx on public.lineups(organization_id,workspace_id,fixture_id);

create table public.lineup_positions(
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null,
 workspace_id uuid not null,
 lineup_id uuid not null, athlete_id uuid not null, x numeric(6,3) not null check(x between 0 and 100),
 y numeric(6,3) not null check(y between 0 and 100),
 unique(organization_id,workspace_id,lineup_id,athlete_id),
 foreign key(organization_id,workspace_id,lineup_id) references public.lineups(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id,athlete_id) references public.athletes(organization_id,workspace_id,id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(organization_id,workspace_id,id),
 foreign key(organization_id,workspace_id) references public.workspaces(organization_id,id)
);
create trigger lineup_positions_identity before update on public.lineup_positions
 for each row execute function matech_private.guard_record();
create index lineup_positions_lineup_id_idx on public.lineup_positions(organization_id,workspace_id,lineup_id);
create index lineup_positions_athlete_id_idx on public.lineup_positions(organization_id,workspace_id,athlete_id);

-- All exposed tables are deny-by-default, including for anonymous API users.
alter table public.organizations enable row level security;
revoke all on table public.organizations from public, anon, authenticated;
grant select, insert, update, delete on table public.organizations to service_role;
alter table public.organization_members enable row level security;
revoke all on table public.organization_members from public, anon, authenticated;
grant select, insert, update, delete on table public.organization_members to service_role;
alter table public.workspaces enable row level security;
revoke all on table public.workspaces from public, anon, authenticated;
grant select, insert, update, delete on table public.workspaces to service_role;
alter table public.audit_events enable row level security;
revoke all on table public.audit_events from public, anon, authenticated;
grant select, insert, update, delete on table public.audit_events to service_role;
alter table public.squads enable row level security;
revoke all on table public.squads from public, anon, authenticated;
grant select, insert, update, delete on table public.squads to service_role;
alter table public.athletes enable row level security;
revoke all on table public.athletes from public, anon, authenticated;
grant select, insert, update, delete on table public.athletes to service_role;
alter table public.training_sessions enable row level security;
revoke all on table public.training_sessions from public, anon, authenticated;
grant select, insert, update, delete on table public.training_sessions to service_role;
alter table public.fixtures enable row level security;
revoke all on table public.fixtures from public, anon, authenticated;
grant select, insert, update, delete on table public.fixtures to service_role;
alter table public.match_reports enable row level security;
revoke all on table public.match_reports from public, anon, authenticated;
grant select, insert, update, delete on table public.match_reports to service_role;
alter table public.development_plans enable row level security;
revoke all on table public.development_plans from public, anon, authenticated;
grant select, insert, update, delete on table public.development_plans to service_role;
alter table public.training_logs enable row level security;
revoke all on table public.training_logs from public, anon, authenticated;
grant select, insert, update, delete on table public.training_logs to service_role;
alter table public.scouting_prospects enable row level security;
revoke all on table public.scouting_prospects from public, anon, authenticated;
grant select, insert, update, delete on table public.scouting_prospects to service_role;
alter table public.strategic_objectives enable row level security;
revoke all on table public.strategic_objectives from public, anon, authenticated;
grant select, insert, update, delete on table public.strategic_objectives to service_role;
alter table public.equipment enable row level security;
revoke all on table public.equipment from public, anon, authenticated;
grant select, insert, update, delete on table public.equipment to service_role;
alter table public.partnerships enable row level security;
revoke all on table public.partnerships from public, anon, authenticated;
grant select, insert, update, delete on table public.partnerships to service_role;
alter table public.lineups enable row level security;
revoke all on table public.lineups from public, anon, authenticated;
grant select, insert, update, delete on table public.lineups to service_role;
alter table public.lineup_positions enable row level security;
revoke all on table public.lineup_positions from public, anon, authenticated;
grant select, insert, update, delete on table public.lineup_positions to service_role;
grant usage,select on sequence public.audit_events_id_seq to service_role;
grant select on public.organizations,public.organization_members,public.workspaces,public.audit_events to authenticated;
grant insert,update on public.workspaces to authenticated;
create policy organizations_read on public.organizations for select to authenticated
 using (matech_private.has_role(id,array['owner','admin','coach','analyst','scout','operations','finance','commercial','athlete']::text[]));
create policy membership_read on public.organization_members for select to authenticated
 using ((user_id=(select auth.uid()) and active) or matech_private.has_role(organization_id,array['owner','admin']::text[]));
-- No client INSERT/UPDATE/DELETE on organizations or memberships.
-- Provisioning must use a trusted admin process; no self-assigned roles.
create policy workspace_read on public.workspaces for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst','scout','operations','finance','commercial']::text[]));
create policy workspace_insert on public.workspaces for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin']::text[]));
create policy workspace_update on public.workspaces for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin']::text[]));
create policy audit_read on public.audit_events for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin']::text[]));

grant select,insert,update,delete on public.squads to authenticated;
create policy squads_read on public.squads for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst','scout','operations']::text[]));
create policy squads_insert on public.squads for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));
create policy squads_update on public.squads for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));
create policy squads_delete on public.squads for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));

grant select,insert,update,delete on public.athletes to authenticated;
create policy athletes_read on public.athletes for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst','scout','operations']::text[]));
create policy athletes_insert on public.athletes for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));
create policy athletes_update on public.athletes for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));
create policy athletes_delete on public.athletes for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));

grant select,insert,update,delete on public.training_sessions to authenticated;
create policy training_sessions_read on public.training_sessions for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst','operations']::text[]));
create policy training_sessions_insert on public.training_sessions for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));
create policy training_sessions_update on public.training_sessions for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));
create policy training_sessions_delete on public.training_sessions for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));

grant select,insert,update,delete on public.fixtures to authenticated;
create policy fixtures_read on public.fixtures for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst','scout','operations']::text[]));
create policy fixtures_insert on public.fixtures for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));
create policy fixtures_update on public.fixtures for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));
create policy fixtures_delete on public.fixtures for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','operations']::text[]));

grant select,insert,update,delete on public.match_reports to authenticated;
create policy match_reports_read on public.match_reports for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst','scout']::text[]));
create policy match_reports_insert on public.match_reports for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));
create policy match_reports_update on public.match_reports for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));
create policy match_reports_delete on public.match_reports for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));

grant select,insert,update,delete on public.development_plans to authenticated;
create policy development_plans_read on public.development_plans for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));
create policy development_plans_insert on public.development_plans for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]));
create policy development_plans_update on public.development_plans for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]));
create policy development_plans_delete on public.development_plans for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]));

grant select,insert,update,delete on public.training_logs to authenticated;
create policy training_logs_read on public.training_logs for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));
create policy training_logs_insert on public.training_logs for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));
create policy training_logs_update on public.training_logs for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));
create policy training_logs_delete on public.training_logs for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));

grant select,insert,update,delete on public.scouting_prospects to authenticated;
create policy scouting_prospects_read on public.scouting_prospects for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','scout','coach']::text[]));
create policy scouting_prospects_insert on public.scouting_prospects for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','scout']::text[]));
create policy scouting_prospects_update on public.scouting_prospects for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','scout']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','scout']::text[]));
create policy scouting_prospects_delete on public.scouting_prospects for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','scout']::text[]));

grant select,insert,update,delete on public.strategic_objectives to authenticated;
create policy strategic_objectives_read on public.strategic_objectives for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','operations','coach','analyst','finance','commercial','scout']::text[]));
create policy strategic_objectives_insert on public.strategic_objectives for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','operations']::text[]));
create policy strategic_objectives_update on public.strategic_objectives for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','operations']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','operations']::text[]));
create policy strategic_objectives_delete on public.strategic_objectives for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','operations']::text[]));

grant select,insert,update,delete on public.equipment to authenticated;
create policy equipment_read on public.equipment for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','operations','coach']::text[]));
create policy equipment_insert on public.equipment for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','operations']::text[]));
create policy equipment_update on public.equipment for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','operations']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','operations']::text[]));
create policy equipment_delete on public.equipment for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','operations']::text[]));

grant select,insert,update,delete on public.partnerships to authenticated;
create policy partnerships_read on public.partnerships for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','commercial','finance']::text[]));
create policy partnerships_insert on public.partnerships for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','commercial']::text[]));
create policy partnerships_update on public.partnerships for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','commercial']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','commercial']::text[]));
create policy partnerships_delete on public.partnerships for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','commercial']::text[]));

grant select,insert,update,delete on public.lineups to authenticated;
create policy lineups_read on public.lineups for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));
create policy lineups_insert on public.lineups for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]));
create policy lineups_update on public.lineups for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]));
create policy lineups_delete on public.lineups for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]));

grant select,insert,update,delete on public.lineup_positions to authenticated;
create policy lineup_positions_read on public.lineup_positions for select to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach','analyst']::text[]));
create policy lineup_positions_insert on public.lineup_positions for insert to authenticated
 with check (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]));
create policy lineup_positions_update on public.lineup_positions for update to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]))
 with check (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]));
create policy lineup_positions_delete on public.lineup_positions for delete to authenticated
 using (matech_private.has_role(organization_id,array['owner','admin','coach']::text[]));
create trigger organization_members_audit after insert or update or delete on public.organization_members
 for each row execute function matech_private.audit_record();
create trigger workspaces_audit after insert or update or delete on public.workspaces
 for each row execute function matech_private.audit_record();
create trigger squads_audit after insert or update or delete on public.squads
 for each row execute function matech_private.audit_record();
create trigger athletes_audit after insert or update or delete on public.athletes
 for each row execute function matech_private.audit_record();
create trigger training_sessions_audit after insert or update or delete on public.training_sessions
 for each row execute function matech_private.audit_record();
create trigger fixtures_audit after insert or update or delete on public.fixtures
 for each row execute function matech_private.audit_record();
create trigger match_reports_audit after insert or update or delete on public.match_reports
 for each row execute function matech_private.audit_record();
create trigger development_plans_audit after insert or update or delete on public.development_plans
 for each row execute function matech_private.audit_record();
create trigger training_logs_audit after insert or update or delete on public.training_logs
 for each row execute function matech_private.audit_record();
create trigger scouting_prospects_audit after insert or update or delete on public.scouting_prospects
 for each row execute function matech_private.audit_record();
create trigger strategic_objectives_audit after insert or update or delete on public.strategic_objectives
 for each row execute function matech_private.audit_record();
create trigger equipment_audit after insert or update or delete on public.equipment
 for each row execute function matech_private.audit_record();
create trigger partnerships_audit after insert or update or delete on public.partnerships
 for each row execute function matech_private.audit_record();
create trigger lineups_audit after insert or update or delete on public.lineups
 for each row execute function matech_private.audit_record();
create trigger lineup_positions_audit after insert or update or delete on public.lineup_positions
 for each row execute function matech_private.audit_record();
commit;
