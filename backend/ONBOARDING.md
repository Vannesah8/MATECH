# Institution onboarding — staged extension

This extension adds independent platform review of new institution registrations. It does NOT add cross-tenant access, billing, staff invitation, platform-wide access to athlete records, or MFA. Do not allow real confidential athlete data before the production security gates are satisfied.

## Installation
1. Confirm the dedicated MaTech project has backend/foundation.sql installed. Use a disposable staging project first.
2. Review and execute backend/institution_onboarding.sql as the migration owner. This is a one-time additive SQL script, not an applied migration. Keep matech_private outside exposed Data API schemas.
3. Run backend/tests/institution_onboarding.sql only on disposable staging. Run the original tenant isolation test separately, inspect database security/performance advisors, and test from real authenticated browser sessions.
4. Create a **separate** confirmed-email platform administrator in Supabase Auth. As a trusted SQL operator, grant the platform role using the UUID of that account (replace the placeholder; no password in SQL or GitHub):

```sql
insert into public.platform_administrators(user_id)
select id from auth.users
where id = 'REPLACE_WITH_CONFIRMED_ADMIN_UUID'::uuid
  and email_confirmed_at is not null and email is not null;
```

Do not assign the role to an account whose ownership has not been verified. Confirm one row inserted. To revoke the platform role, a trusted SQL operator sets active=false for that user. Browser clients have no role-write privileges.

## Workflow
A confirmed account signs in, opens Register institution, and submits the name, institution type and initial sport. One pending request per account. The applicant may read their own requests, not other applicants' requests.
A distinct platform administrator signs in, opens Platform review, verifies the requester's authority through a trusted external process, then approves or rejects. On approval, a private database trigger atomically creates the organization, applicant owner membership and first sport workspace. No self-approval, repeated approval or client-supplied ownership fields are allowed. The requester clicks Refresh to load their institution.
The platform admin can see the latest 100 requests, not the new organization's sporting records unless separately granted a tenant membership. Request status, reviewer and review date are recorded, and existing audit triggers record owner membership and workspace creation. The queue needs pagination and identity verification enhancements before scale.

## Limitations and production gates
The application detects missing onboarding schema and preserves the existing signed-in tenant interface. The SQL and rollback test are staged, not verified on the live project. Test actual row isolation, role revocation, concurrent reviews, repeated requests and authorization in a real database. Require MFA for privileged review before production; existing browser auth does not enroll or challenge MFA. Add a stronger requester authority verification workflow, staff invitations, role change/revocation, full platform institution directory, password recovery, session renewal, private storage and monitoring next. No service-role key belongs in the browser.
