#!/usr/bin/env bash
# Creates .env.prod with strong random secrets. Usage:
#   ./deploy/generate-env.sh <your-domain> <your-email>
set -euo pipefail
cd "$(dirname "$0")/.."
DOMAIN="${1:?usage: deploy/generate-env.sh <domain> <email-for-lets-encrypt>}"
EMAIL="${2:?usage: deploy/generate-env.sh <domain> <email-for-lets-encrypt>}"
[ -e .env.prod ] && { echo ".env.prod already exists — refusing to overwrite (it holds your live secrets)."; exit 1; }

rand() { python3 -c "import secrets; print(secrets.token_urlsafe($1))"; }
SECRET_KEY=$(rand 48)
ADMIN_PASSWORD=$(rand 18)
DB_PASSWORD=$(python3 -c "import secrets; print(secrets.token_hex(24))")   # URL-safe for DATABASE_URL

umask 077
cat > .env.prod <<ENV
# Production secrets — never commit this file.
DOMAIN=$DOMAIN
ACME_EMAIL=$EMAIL

SECRET_KEY=$SECRET_KEY
ADMIN_USERNAME=admin
ADMIN_PASSWORD=$ADMIN_PASSWORD
ACCESS_TOKEN_EXPIRE_MINUTES=720

POSTGRES_USER=igbot
POSTGRES_PASSWORD=$DB_PASSWORD
POSTGRES_DB=igbot

BACKUP_INTERVAL_HOURS=24
BACKUP_RETENTION_DAYS=14
BACKUP_UID=$(id -u)
BACKUP_GID=$(id -g)
ENV
chmod 600 .env.prod
mkdir -p -m 700 backups
echo "Created .env.prod (permissions 600)."
echo
echo "  Dashboard login:  admin / $ADMIN_PASSWORD"
echo
echo "Save this password in a password manager now. It is also stored in .env.prod."
