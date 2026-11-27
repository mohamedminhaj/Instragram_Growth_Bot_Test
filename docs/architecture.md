# Architecture

```
React dashboard (Vite, :5173)  ──/api proxy──►  FastAPI (:8000)
                                                 ├─ auth (JWT, bcrypt)
                                                 ├─ Real Growth Engine ──► Instagram Graph API (official, token)
                                                 ├─ Simulation Engine (local only)
                                                 ├─ Analytics / content / recommendations
                                                 └─ APScheduler (in-process)
                                                       ├─ simulation_tick          every 5 s
                                                       ├─ process_due_tasks        every 30 s
                                                       └─ sync_connected_accounts  every 6 h
                                                 ▼
                                      PostgreSQL 16 (Docker, :5433)
```

## Data separation rule
- `follower_metrics`, `content_metrics` — real statistics only (source = `manual` or `api`).
- `simulation_runs`, `simulated_metrics` — artificial data only.
- `/api/dashboard` returns them in separate `real` and `simulation` objects; nothing sums them.
  `test_dashboard_keeps_real_and_simulated_separate` enforces that simulations never write real history.

## Simulation model
For step *k* of *N*, the curve gives an ideal count (linear, exponential, logistic S-curve, or random walk).
Each step: `net = ideal(k) − current + noise`; churn removes `current × churn_rate × U(0.5,1.5)` and gains
are raised to compensate. The final step lands exactly on the target. Each step is seeded by `(seed, step)`,
so live ticking and instant generation produce identical series.

## Scheduled tasks
`automation_tasks` (`sync_account`, `run_analytics`, `run_simulation_step`, `publish_reminder`) run when
`scheduled_at` is due; `repeat_minutes` reschedules them. Every run writes to `activity_logs`.

## Security
- Single admin user seeded from `.env`; JWT bearer auth on all endpoints except login/health.
- Instagram tokens encrypted at rest (Fernet, key derived from `SECRET_KEY`).
- All resources scoped by `owner_id`.
