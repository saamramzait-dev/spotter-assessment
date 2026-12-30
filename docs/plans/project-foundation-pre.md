# Project foundation: plan

**Goal:** prove on the live site that React and Django deploy together, and that real truck routes and forecasts can be fetched.

**Scope**
- Django API with one client per third-party service and consistent errors.
- React page with a button that runs a sample Denver to Cheyenne check.
- Tests with mocked services, and a deployment preview.

**Out of scope:** route options, checkpoints, risk rules, map and heatmap.

**Risks**
| Risk | Fallback |
|---|---|
| Combined deployment does not work | Two Vercel projects from the same repository |
| Open-Meteo limits the host's shared addresses | The browser fetches weather; the API scores it |
