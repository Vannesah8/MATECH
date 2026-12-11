# Backend foundation

This branch of work introduces a separate Supabase PostgreSQL backend for MaTech. The current web prototype remains unchanged and uses fictional browser-only data.

## Provisioning

1. Create a dedicated MaTech Supabase project; do not reuse other client projects.
2. Confirm project owner, region, plan and data protection requirements.
3. Install the Supabase CLI. Check `supabase --version` and relevant `--help` commands.
4. Initialize local config if needed, then run `supabase migration new matech_foundation` and copy the reviewed contents of `backend/foundation.sql` into the generated migration file. The staging SQL is not an applied migration.
5. Apply first to a disposable local/test database, run `backend/tests/tenant_isolation.sql` as migration owner, inspect security/performance advisors and review the role matrix.
6. Apply the verified migration to the dedicated project only; configure email authentication, redirect URLs, MFA for privileged users and a trusted membership onboarding process.
7. Integrate the frontend with a pinned Supabase client and user-scoped JWTs. Only the project URL and publishable key belong in browser configuration. Never publish service-role or secret keys.
8. Verify real two-user access isolation and all CRUD workflows before replacing the local demo storage.

## Data model

Organizations are independent tenants, memberships link Supabase Auth users to a tenant and role, and workspaces scope sports. Domain records carry organization_id and workspace_id. Composite foreign keys prevent cross-tenant and cross-sport relationships. RLS restricts reads and writes to active memberships and explicit roles; identity triggers prevent moving records between tenants. Membership mutations and institution provisioning are deliberately not exposed to browser clients.

| Role | Scope |
|---|---|
| Owner / admin | Operational records and audit access for their organization |
| Coach | Squads, athlete records, sessions, fixtures, reports, development, training logs, lineups; limited other reads |
| Analyst | Read squads, athletes and fixtures; write reports and training logs |
| Scout | Write prospects; read selected sporting records |
| Operations | Write squads, athletes, sessions, fixtures, objectives and equipment |
| Commercial | Write partnerships; read objectives |
| Finance | Read partnerships and objectives; no financial record tables yet |
| Athlete | Own membership and organization identity only; private portal access is deferred |

## Security and next integration

No actual tenant or account has been provisioned, no production migrations applied, and no authentication connected. The private helper schema must remain outside exposed Data API schemas. SQL uses explicit grants, RLS, fixed search paths, composite foreign keys and metadata-only audit triggers. Audit metadata is not an immutable compliance archive; database administrators retain privileged access. Test SQL must run on a disposable database and is not yet executed. Confirm onboarding, role assignments, record-level access requirements and sports-specific metric validation before real data entry. Match metrics are JSONB with object shape validation only; sport-specific schema validation and derived statistics are future API work. Lineup tables store coordinates; roster/fixture matching rules and UI wiring are still pending. MFA, athlete-specific portal, private storage, backups, recovery, medical and payroll, finance, sync and integrations are not implemented. Do not import existing browser sample records automatically.
