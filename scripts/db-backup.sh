#!/bin/sh
# Dump the database to $BACKUP_DIR and drop dumps older than $BACKUP_KEEP_DAYS days.
set -eu
: "${DATABASE_URL:?DATABASE_URL is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
mkdir -p "$BACKUP_DIR"
file="$BACKUP_DIR/oriachad2-$(date +%Y%m%d-%H%M%S).dump"
pg_dump -Fc "$DATABASE_URL" -f "$file"
# Retention: only files matching our own dump name pattern inside BACKUP_DIR.
find "$BACKUP_DIR" -maxdepth 1 -name 'oriachad2-*.dump' -type f -mtime +"$KEEP_DAYS" -exec rm -f {} \;
echo "Backup written: $file"
