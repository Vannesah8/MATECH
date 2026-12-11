# MaTech Arena

Responsive, browser-only sports management prototype. Run by opening index.html or serving the repository with:

```sh
python3 -m http.server 8000
```

Visit http://localhost:8000. Vercel: static/Other project, no build command.

## Available workflows

- Overview, athlete records, squad management, formations, training and fixtures.
- Match/event reports with sport-specific inputs for football, rugby, athletics and basketball. Calculated passing accuracy, field-goal percentage and manually specified athletics qualification comparisons.
- Training attendance, session duration and effort, calculated session load (duration × effort), and manually recorded tests.
- Athlete development plans with review dates, coach feedback and progress.
- Scouting evaluations and recruitment stages; position-based squad depth.
- Strategic objectives, equipment inventory and commercial deliverable tracking.
- Athlete-facing portal preview with linked schedule and development plans.
- Light/dark display, accent selection, dashboard widget visibility, expanded institution types.
- CSV exports for the added record modules.

## Data and limitations

All records must be fictional. Browser local storage retains records by institution type and sport; it is not secure multi-tenancy. The athlete portal is a preview, not a permission boundary. Reports and test measurements are manually entered. No medical or payroll records, authentication, authorization, backend synchronization, real-world predictive analytics, payment integrations or wearable connections are implemented. The formation board is illustrative, not a position-validated saved lineup. Do not enter real athlete or confidential institutional information.

The application retains the previous local storage key and initializes new record collections on demand. Logic smoke checks were run in a simulated DOM, not a real browser; verify presentation and interactions on desktop and mobile before release. 
