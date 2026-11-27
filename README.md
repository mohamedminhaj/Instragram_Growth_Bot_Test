# Instagram Growth Bot (private, local)

A private growth dashboard for an Instagram account with two engines that are **kept separate**:

| Engine | What it does | Data tables |
|---|---|---|
| **Real Growth Engine** | Tracks real followers & post stats (manual entry, or the official Instagram API for Creator/Business accounts), analyses engagement, hashtags, formats, posting times, and gives recommendations. | `follower_metrics`, `content_metrics` |
| **Simulation Engine** | Generates *artificial* follower curves in the local database to test the dashboard, charts and scheduler. Never contacts Instagram. | `simulation_runs`, `simulated_metrics` |

Real and simulated numbers are never summed. Simulated values are always shown in amber with a **SIMULATED** badge.

Stack: FastAPI · SQLAlchemy 2 · Alembic · APScheduler · PostgreSQL 16 (Docker) · React 19 · TypeScript · Vite · Recharts.

## Quick start (Ubuntu)

```bash
./start.sh
```
Open http://localhost:5173 and sign in with `ADMIN_USERNAME` / `ADMIN_PASSWORD` from `backend/.env`
(the admin user is created on first start). **Change the password in Settings.**

API docs: http://localhost:8000/docs

### Manual start
```bash
docker compose up -d db                       # Postgres on localhost:5433
cd backend
python3 -m venv venv && ./venv/bin/pip install -r requirements.txt
cp .env.example .env                          # then set SECRET_KEY and ADMIN_PASSWORD
./venv/bin/alembic upgrade head
./venv/bin/uvicorn app.main:app --reload --port 8000
# new terminal
cd frontend && npm install && npm run dev
```

## Deploy (free, Oracle Cloud)
Production runs as four Docker containers: Caddy (HTTPS + React), FastAPI + scheduler, PostgreSQL, and daily backups.
Step-by-step guide: **[docs/deployment.md](docs/deployment.md)**.
```bash
sudo ./deploy/server-setup.sh                          # once, on a fresh Ubuntu server
./deploy/generate-env.sh <domain> <email>              # strong secrets -> .env.prod
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

## Tests
```bash
cd backend && ./venv/bin/python -m pytest -q      # uses a temporary SQLite DB
cd frontend && npm run build && npm run lint
```

## Connecting Instagram (Creator account)
1. Instagram app → Settings → *Account type and tools* → switch to **Creator** (followers and posts are kept).
2. developers.facebook.com → create an app → add **Instagram API with Instagram Login**.
3. Add your account as a tester/role and generate a long-lived access token.
4. Paste it on the **Accounts** page. It is stored encrypted and auto-refreshed; accounts sync every 6 h.

Personal accounts work in **manual mode**: record follower counts and post stats yourself.

## Project layout
```
backend/app/
  api/        REST routers (auth, accounts, followers, growth, simulation, analytics, tasks)
  models/     SQLAlchemy models        schemas/   Pydantic validation
  engines/    real_growth_engine, simulation_engine, scheduler_engine
  services/   instagram_service (official API client), analytics, content, growth recommendations
  workers/    scheduled job + task handlers, activity log
backend/alembic/   migrations
frontend/src/      pages/, components/, hooks/, services/api.ts, types/
```
See `docs/architecture.md` and `docs/api_documentation.md`.
