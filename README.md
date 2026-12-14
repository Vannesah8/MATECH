# MaTech Intelligente

Sports management platform with two distinct experiences:
- `index.html` and `cloud.html`: public homepage and connected Supabase institutional workspace. Supports email registration, sign-in, role-aware CRUD for 13 operational tables, athlete profiles, saved tactical positioning, sport-specific reports and dashboard summaries.
- `demo.html`: fictional browser-local product demo, including additional prototype features such as standings, depth charts, athlete portal preview, visual settings and CSV exports.

Serve locally with `python3 -m http.server 8000`; deploy on Vercel as a static project. Do not enter real confidential records before production security testing.

Backend setup: [foundation](backend/README.md), [connected workspace](backend/CONNECTED.md), [institution onboarding](backend/ONBOARDING.md). The onboarding extension adds registration and independent platform approval once its SQL is installed. Its source and tests are staged; live application is not verified. The new approval role is separate from institutional membership. No clinical records, payroll, subscriptions, real athlete portal, staff invitations, MFA enrollment, token renewal, or production backup/recovery verification yet.

The application uses only a public Supabase publishable key and the signed-in user's access token. RLS is the authorization boundary. Current session is memory-only; a reload requires sign-in. The demo is not secure tenant storage. Run actual browser, database and role-isolation tests before production; simulated tests do not certify deployment.
