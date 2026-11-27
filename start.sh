#!/usr/bin/env bash
# Starts Postgres (Docker), applies migrations, runs FastAPI (:8000) and the React dashboard (:5173).
set -e
cd "$(dirname "$0")"
docker compose up -d db
until docker exec igbot-db pg_isready -U igbot -d igbot >/dev/null 2>&1; do sleep 1; done
(cd backend && ./venv/bin/alembic upgrade head)
(cd backend && ./venv/bin/uvicorn app.main:app --reload --port 8000) &
API_PID=$!
trap 'kill $API_PID 2>/dev/null' EXIT
cd frontend && npm run dev
