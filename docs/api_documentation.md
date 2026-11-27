# API

Interactive docs: http://localhost:8000/docs. All endpoints except `/api/auth/login` and `/api/health`
need `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Get JWT |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/change-password` | Change password |
| GET | `/api/dashboard` | Real + simulated stats (separate sections), scheduler status, activity |
| GET | `/api/accounts` | List accounts |
| POST | `/api/accounts` | Add manual account |
| POST | `/api/accounts/connect` | Connect Creator/Business account with access token |
| POST | `/api/accounts/{id}/sync` | Sync from Instagram API |
| PATCH | `/api/accounts/{id}` | Change account type (manual accounts) |
| POST | `/api/accounts/{id}/disconnect` | Remove API token |
| DELETE | `/api/accounts/{id}` | Delete account and its data |
| GET | `/api/followers/history?account_id=&days=` | Real follower history |
| POST | `/api/followers/manual` | Record a real follower count |
| DELETE | `/api/followers/manual/{id}` | Delete a data point |
| GET/POST | `/api/followers/content` | List / upsert post stats |
| DELETE | `/api/followers/content/{id}` | Delete post stats |
| GET | `/api/analytics?account_id=` | Engagement analytics |
| GET | `/api/growth/recommendations?account_id=` | Growth recommendations |
| POST | `/api/simulation/start` | Start simulation (`instant: true` generates all steps now) |
| POST | `/api/simulation/stop` | Stop simulation |
| POST | `/api/simulation/{id}/step?steps=` | Advance manually |
| GET | `/api/simulation/history` | All runs |
| GET | `/api/simulation/{id}` | Run with all data points |
| DELETE | `/api/simulation/{id}` | Delete run |
| GET/POST | `/api/tasks` | List / create scheduled task |
| POST | `/api/tasks/{id}/run` · `/cancel` | Run now / cancel |
| DELETE | `/api/tasks/{id}` | Delete task |
| GET | `/api/logs?category=&limit=` | Activity log |
