#!/usr/bin/env bash
# Restore a backup into the production database.
#   ./deploy/restore.sh backups/igbot-YYYYMMDD-HHMMSS.dump
set -euo pipefail
cd "$(dirname "$0")/.."
DUMP="${1:?usage: deploy/restore.sh backups/<file>.dump}"
[ -f "$DUMP" ] || { echo "No such file: $DUMP"; exit 1; }
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env.prod"
set -a; . ./.env.prod; set +a

read -r -p "This REPLACES all data in '$POSTGRES_DB' with $DUMP. Type 'restore' to continue: " ok
[ "$ok" = "restore" ] || { echo "Aborted."; exit 1; }

$COMPOSE stop backend
$COMPOSE exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner < "$DUMP"
$COMPOSE start backend
echo "Restore complete."
