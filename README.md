# Weather-Aware Truck Routing

Helps a truck driver choose the safest route based on forecast weather, load weight and travel time.

**Stack:** React, TypeScript, Vite and Tailwind on the front; Django REST Framework on the back.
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
cd frontend && pnpm lint && pnpm build
```
