#!/bin/sh
# Restore a dump made by db-backup.sh into the database at <target-url>.
# Usage: scripts/db-restore.sh <dump-file> <target-url>
set -eu
file="${1:?usage: db-restore.sh <dump-file> <target-url>}"
target="${2:?usage: db-restore.sh <dump-file> <target-url>}"
pg_restore --clean --if-exists --no-owner -d "$target" "$file"
echo "Restored $file into target database"
