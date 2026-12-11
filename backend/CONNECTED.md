# Connected workspace setup

The homepage (index.html) and cloud.html now present sign-in and email registration. The fictional browser-storage demo is available separately at demo.html. It uses the MaTech project URL and the intentionally public publishable API key, plus a signed-in user's access token. There are no server or service-role keys in the frontend.

1. Verify the foundation SQL ran in the dedicated project. In a disposable test environment, run backend/tests/tenant_isolation.sql and inspect security/performance advisors before real data entry.
2. In Supabase Authentication > Users, create an email/password user and confirm the email. Do not share the password.
3. Copy backend/provision_first_owner.sql into SQL Editor. Replace the UUID and institution name, and change the institution type and first sport if necessary. Run once. The script refuses the placeholders and existing active owner memberships.
4. Open the root of the Vercel deployment and sign in. The organization and workspace should load. Create a fictional squad and athlete, refresh, sign in again, and verify the records persist. Test a second unrelated user to confirm they see no records.
5. Enable an appropriate production auth strategy, MFA, secure onboarding, account recovery, role review, retention, backups and monitoring before real institutional use.

The cloud console includes role-aware reads and CRUD for 13 operational tables: squads, athletes, training, competitions, match reports, development, training logs, scouting, objectives, equipment, partnerships, lineup records and lineup coordinates. Database RLS—not the client navigation—enforces authorization. There is no automatic demo data migration. Linked record selections are limited to 5,000 records; lists paginate in pages of 50. The session is memory-only and expires without refresh; users sign in again after page reload or expiry. No athlete-specific portal, medical, payroll, financial records, file uploads, MFA enrollment or production security verification yet. The connected console does not yet replace the demo tactical pitch and athlete card interfaces; those can be migrated after verified data access.

Actual authentication and RLS behavior must be tested in the live project. The connected account did not have management permission, and this development environment could not reach the project directly.

## Email registration
Enable email/password sign-ups in Supabase Authentication settings, keep email confirmation enabled, and set Site URL and the permitted redirect URL to the exact deployed origin and its root path. The public signup flow creates an Auth account only, never an institution membership or owner role. The administrator provisions membership separately. The confirmation callback strips URL tokens and requires password sign-in. Verify email delivery and confirmation on the live deployment; configure an approved SMTP service for production delivery if needed.
