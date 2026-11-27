#!/bin/sh
# Runs inside the `backup` container: dumps Postgres on an interval and prunes old dumps.
set -eu
umask 077  # dumps contain password hashes and encrypted tokens
INTERVAL_HOURS="${BACKUP_INTERVAL_HOURS:-24}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
DIR=/backups
export PGPASSWORD="$POSTGRES_PASSWORD"

until pg_isready -h db -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; do sleep 2; done

while true; do
  ts=$(date -u +%Y%m%d-%H%M%S)
  out="$DIR/igbot-$ts.dump"
  if pg_dump -h db -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f "$out.partial"; then
    mv "$out.partial" "$out"
    echo "$(date -u +%FT%TZ) backup ok: $(basename "$out") ($(du -h "$out" | cut -f1))"
  else
    rm -f "$out.partial"
    echo "$(date -u +%FT%TZ) BACKUP FAILED" >&2
  fi
  find "$DIR" -name 'igbot-*.dump' -mtime +"$RETENTION_DAYS" -delete
  sleep $((INTERVAL_HOURS * 3600))
done
