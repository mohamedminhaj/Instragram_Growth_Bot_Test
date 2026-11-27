#!/usr/bin/env bash
# Run on YOUR computer to keep an off-server copy of the database backups.
#   ./deploy/pull-backups.sh ubuntu@<server-ip> ~/igbot-backups
set -euo pipefail
HOST="${1:?usage: pull-backups.sh user@server [local-dir]}"
DEST="${2:-$HOME/igbot-backups}"
mkdir -p "$DEST"
rsync -av --ignore-existing "$HOST:instagram-growth-bot/backups/" "$DEST/"
echo "Backups copied to $DEST"
