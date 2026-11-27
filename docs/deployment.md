# Deployment — Oracle Cloud Always Free

This guide puts the whole app on one free Oracle Cloud server:

```
Internet ──HTTPS──► Caddy (React app + automatic Let's Encrypt certificate)
                      └─ /api ─► FastAPI + scheduler (1 process, runs 24/7)
                                   └─► PostgreSQL 16 ◄── backup container (daily dumps)
```

Only ports 80 and 443 are open to the internet. The database and API are reachable only inside Docker.
Everything restarts automatically after a crash or reboot.

Total time: about 45 minutes. You need a laptop with a terminal (Ubuntu is fine) and an email address.

---

## Step 1 — Create the Oracle Cloud account

1. Go to **https://www.oracle.com/cloud/free/** → *Start for free*.
2. Pick your **Home Region** carefully. It cannot be changed later, and free ARM servers are sometimes
   out of capacity in busy regions. Pick one near you.
3. A card is required for identity verification. Always Free resources are not charged.
   Stay on the free tier: don't upgrade to "Pay As You Go" unless you understand the billing.

## Step 2 — Create an SSH key (on your laptop)

```bash
ssh-keygen -t ed25519 -f ~/.ssh/oracle_igbot -C "igbot-server"
cat ~/.ssh/oracle_igbot.pub      # you will paste this into Oracle
```

## Step 3 — Create the server

Oracle console → **Compute → Instances → Create instance**:

| Setting | Value |
|---|---|
| Name | `igbot` |
| Image | **Canonical Ubuntu 24.04** (or 22.04) |
| Shape | **Ampere → VM.Standard.A1.Flex**, 2 OCPU / 12 GB RAM (free covers up to 4 OCPU / 24 GB in total) |
| Fallback shape | If you see *"Out of capacity"*, try another Availability Domain, try again later, or use **AMD VM.Standard.E2.1.Micro** (1 GB RAM). The app was measured at ~140 MB, so the micro shape works too. |
| Networking | *Create new virtual cloud network* + *public subnet*, **Assign a public IPv4 address = Yes** |
| SSH keys | *Paste public key* → contents of `~/.ssh/oracle_igbot.pub` |
| Boot volume | Default (~47 GB) is fine |

Click **Create**, wait until it shows *Running*, and copy the **Public IP address**.

> Optional: under *Networking → IP Management → Reserved public IPs*, reserve an IP and attach it to the
> instance so the address never changes.

## Step 4 — Open ports 80 and 443 in Oracle's firewall

Instance page → click the **Subnet** → **Security Lists** → *Default Security List* → **Add Ingress Rules**.
Add three rules:

| Source CIDR | IP Protocol | Destination port |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |
| `0.0.0.0/0` | UDP | `443` |

(Port 22 for SSH is already open by default. Do **not** open 5432 or 8000.)

## Step 5 — Get a free domain name (needed for HTTPS)

1. Go to **https://www.duckdns.org** and sign in.
2. Create a subdomain, for example `mygrowthbot`. Your domain is then `mygrowthbot.duckdns.org`.
3. In the **current ip** box, enter your server's public IP → *update ip*.
4. Check it from your laptop (it can take a minute):
   ```bash
   getent hosts mygrowthbot.duckdns.org     # must print your server IP
   ```

## Step 6 — Copy the project to the server

From your laptop, in the folder that contains `instagram-growth-bot`:

```bash
rsync -av -e "ssh -i ~/.ssh/oracle_igbot" \
  --exclude venv --exclude node_modules --exclude dist --exclude .env --exclude .env.prod \
  --exclude backups --exclude __pycache__ --exclude .pytest_cache \
  instagram-growth-bot ubuntu@YOUR_SERVER_IP:~/
```

Your local `backend/.env` (development password) is deliberately **not** copied.

## Step 7 — Prepare the server (one time)

```bash
ssh -i ~/.ssh/oracle_igbot ubuntu@YOUR_SERVER_IP
cd ~/instagram-growth-bot
sudo ./deploy/server-setup.sh
exit                       # log out and back in so your user can run docker
```

`server-setup.sh` does the following:
- Installs updates and enables **automatic security updates**.
- Opens 80/443 in the server's own firewall (Oracle's Ubuntu images block everything except SSH by default).
- Disables SSH password and root login, and enables **fail2ban** against brute-force attempts.
- Adds 2 GB swap.
- Installs Docker from Docker's official repository and limits log file sizes.

## Step 8 — Generate secrets

```bash
ssh -i ~/.ssh/oracle_igbot ubuntu@YOUR_SERVER_IP
cd ~/instagram-growth-bot
./deploy/generate-env.sh mygrowthbot.duckdns.org you@example.com
```

This creates `.env.prod` (permissions 600) with:
- a 64-character random `SECRET_KEY`
- a random 24-character **admin password**, printed once. **Save it in a password manager now.**
- a random database password
- `CORS_ORIGINS` set automatically to `https://mygrowthbot.duckdns.org` only

It also creates the private `backups/` folder. The script refuses to overwrite an existing `.env.prod`.

## Step 9 — Start the app

```bash
alias dc='docker compose -f docker-compose.prod.yml --env-file .env.prod'
echo "alias dc='docker compose -f docker-compose.prod.yml --env-file .env.prod'" >> ~/.bashrc

dc up -d --build          # first build: ~3–6 min on ARM, longer on the 1 GB micro
dc ps                     # all four services should be "running" / "healthy"
dc logs -f web            # wait for "certificate obtained successfully", then Ctrl+C
```

Database migrations run automatically every time the backend starts.

## Step 10 — Verify

Open **https://mygrowthbot.duckdns.org** and log in as `admin` with the generated password.

From your laptop:
```bash
D=https://mygrowthbot.duckdns.org
curl -s $D/api/health                         # {"status":"ok"}
curl -sI $D | grep -i strict-transport        # HSTS header present
curl -s -o /dev/null -w "%{http_code}\n" $D/api/dashboard   # 401 (login required)
```

In the dashboard:
1. **Settings**: *API & database* is healthy and *Scheduler* is running, with 3 jobs.
2. **Simulation**: start a live run. It advances every 5 seconds on its own, even with the browser closed.
3. **Accounts**: add your account and record a follower count. The real count is unaffected by simulations.

## Step 11 — Backups

**Automatic:** the `backup` container dumps the database **once a day** to `~/instagram-growth-bot/backups/`
(files `igbot-YYYYMMDD-HHMMSS.dump`, mode 600) and deletes dumps older than **14 days**. You can change this
with `BACKUP_INTERVAL_HOURS` and `BACKUP_RETENTION_DAYS` in `.env.prod`.

```bash
ls -lh ~/instagram-growth-bot/backups     # check backups exist
dc logs backup | tail                      # "backup ok: ..." lines
```

**Keep a copy off the server.** A backup on the same disk doesn't survive losing the server. On your laptop:
```bash
./instagram-growth-bot/deploy/pull-backups.sh "ubuntu@YOUR_SERVER_IP" ~/igbot-backups
# (uses your ssh config — add the key with: ssh-add ~/.ssh/oracle_igbot)
```
To automate it, run `crontab -e` on your laptop and add:
`0 9 * * * ~/path/to/instagram-growth-bot/deploy/pull-backups.sh ubuntu@YOUR_SERVER_IP ~/igbot-backups`

**Optional extra:** Oracle console → *Block Storage → Boot Volumes → your volume → Backups*.
The free tier includes 5 volume backups.

**Restore** (replaces all current data):
```bash
./deploy/restore.sh backups/igbot-20261201-030000.dump
```

## Step 12 — Updating the app later

From your laptop, rerun the `rsync` command from step 6. Then on the server:
```bash
cd ~/instagram-growth-bot && dc up -d --build
```
Data, certificates and backups are kept in Docker volumes and `backups/`. They are not affected by rebuilds.

## Step 13 — Connect Instagram (when ready)

1. Switch your Instagram account to **Creator** in the Instagram app.
2. At developers.facebook.com, create an app → add **Instagram API with Instagram Login** → add your
   account under *App roles* → generate a long-lived token.
3. Dashboard → **Accounts → Connect via official Instagram API** → paste the token.
   It is stored encrypted and synced every 6 hours by the scheduler.

---

## Security summary

| Area | What's in place |
|---|---|
| Transport | HTTPS only (Let's Encrypt via Caddy, auto-renewing), HSTS, HTTP → HTTPS redirect |
| Headers | Strict Content-Security-Policy, X-Frame-Options DENY, nosniff, Referrer-Policy; `Server` header removed |
| Auth | bcrypt password hashes, signed JWT (HS256, 12 h expiry); **5 failed logins per IP → 15-minute lockout** |
| Secrets | Generated randomly. The backend **refuses to start in production** with a short `SECRET_KEY`, a default/short admin password, the dev DB password, or a non-https CORS origin |
| API surface | Swagger `/docs` disabled in production. CORS allows only your domain. Only Caddy is exposed |
| Data | Instagram tokens encrypted at rest; DB not reachable from the internet; backups mode 600 |
| Server | SSH keys only, no root login, fail2ban, automatic security updates |

**Important:** don't change `SECRET_KEY` after going live. It also encrypts the stored Instagram tokens.
Changing it logs everyone out, and every Instagram account must be reconnected.

## Engine separation in production

Nothing about deployment changes this. Real data lives only in `follower_metrics` / `content_metrics`
and simulated data only in `simulation_runs` / `simulated_metrics`. The API and dashboard keep them in
separate sections, and automated tests check this before every deployment (`pytest`).

## Troubleshooting

| Problem | Fix |
|---|---|
| Certificate not issued (`dc logs web` shows ACME errors) | DuckDNS must point to the server IP (step 5); ports 80/443 open in the Security List (step 4); `server-setup.sh` has been run (step 7). Then run `dc restart web`. |
| Site doesn't load at all | `dc ps`; `sudo iptables -L INPUT -n \| grep -E '80\|443'` should show ACCEPT rules |
| "Too many failed logins" | Wait 15 minutes, or `dc restart backend` |
| Forgot the admin password | Look it up with `grep ADMIN_PASSWORD .env.prod`. If you changed it in Settings and forgot it, reset it to the `.env.prod` value with the command below |
| Backend keeps restarting | `dc logs backend`. An *"Unsafe production configuration"* message says exactly which setting to fix |
| Out of disk | `df -h`; `docker system prune` (removes unused images only); lower `BACKUP_RETENTION_DAYS` |

Reset the admin password to the value in `.env.prod`:
```bash
dc exec backend python -c "import os; from app.database import SessionLocal; from app.models import User; \
from app.utils.security import hash_password; db=SessionLocal(); u=db.query(User).first(); \
u.password_hash=hash_password(os.environ['ADMIN_PASSWORD']); db.commit(); print('reset', u.username)"
```

Useful commands:
```bash
dc ps                 # status
dc logs -f backend    # API + scheduler logs
dc restart backend    # restart API
dc down               # stop everything (data is kept)
```
