# Galeroute

Weather-aware truck routing. Helps a truck driver choose the safest route based on forecast weather, load weight and travel time.

**Live app:** https://galeroute.vercel.app

**Stack:** React, TypeScript, Vite, Tailwind, shadcn/ui, Zustand, GSAP and MapLibre on the front; Django REST Framework on the back.
**Data:** [openrouteservice](https://openrouteservice.org) for truck routes, [Open-Meteo](https://open-meteo.com) for forecasts.

## Run locally

Needs Python 3.12, [uv](https://docs.astral.sh/uv/), Node 22 and pnpm.

```bash
# API, http://127.0.0.1:8000
cd backend
cp .env.example .env      # then fill in both keys
uv sync
uv run python manage.py runserver

# Web app, http://localhost:5173 (second terminal)
cd frontend
pnpm install
pnpm dev
```

## Checks

```bash
cd backend && uv run ruff check . && uv run pytest
cd frontend && pnpm lint && pnpm test && pnpm build
```

## How a trip is planned

1. Fetch the direct truck route, then others through interstate cities on either side, or around parts of the direct road. Keep up to three that really differ.
2. Place a checkpoint every 10, 25 or 50 miles and work out when the truck gets there.
3. Look up the forecast for each checkpoint at that time.
4. Rate wind, rain and snow against the brief's table and load rules. The worst one counts.
5. Rank routes by Severe miles, High miles, average risk, then time. Routes with No Travel are never recommended.

## Layout

| Path | Contents |
|---|---|
| `backend/routing/domain/` | Risk, ranking, checkpoints and alternatives: pure logic with no network access |
| `backend/routing/trip_planner.py` | Joins the steps into one plan |
| `backend/routing/route_finder.py` | Searches for alternative routes, with as few requests as possible |
| `backend/routing/clients/` | The only code that talks to third-party APIs |
| `frontend/src/schemas/` | Validation of every API response |
| `frontend/src/types/` | All shared types |
| `docs/DECISIONS.md` | Choices made where the brief is silent |
