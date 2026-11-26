#!/bin/sh
set -eu

POSTGRES_USER="${POSTGRES_USER:-oriachad}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-oriachad_allinone}"
POSTGRES_DB="${POSTGRES_DB:-oriachad2}"
PGDATA="${PGDATA:-/data/pgdata}"

# In single-container mode, always point DATABASE_URL at the local PostgreSQL instance
# unless the caller explicitly provided a localhost/127.0.0.1 URL.
export DATABASE_URL="postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@127.0.0.1:5432/${POSTGRES_DB}"

mkdir -p "$PGDATA" /data/storage /data/logs /run/postgresql
chown -R postgres:postgres "$PGDATA" /data/logs /run/postgresql

FIRST_INIT=0
if [ ! -s "$PGDATA/PG_VERSION" ]; then
  FIRST_INIT=1
  su-exec postgres initdb -D "$PGDATA" --auth-local=trust --auth-host=scram-sha-256
fi

su-exec postgres pg_ctl -D "$PGDATA" -l /data/logs/postgres.log -o "-k /run/postgresql -p 5432" start

until pg_isready -h 127.0.0.1 -p 5432 >/dev/null 2>&1; do
  sleep 0.5
done

if [ "$FIRST_INIT" -eq 1 ]; then
  su-exec postgres psql -v ON_ERROR_STOP=1 --username postgres <<-EOSQL
    CREATE USER "${POSTGRES_USER}" WITH SUPERUSER PASSWORD '${POSTGRES_PASSWORD}';
    CREATE DATABASE "${POSTGRES_DB}" OWNER "${POSTGRES_USER}";
EOSQL
fi

echo "Running API database migrations..."
(cd /app/api && node dist/db/migrate.js)

echo "Starting API on :${API_PORT:-4000}..."
(cd /app/api && exec node dist/main.js) &
API_PID=$!

echo "Starting Web on :${PORT:-3000}..."
(cd /app/web && exec node apps/web/server.js) &
WEB_PID=$!

cleanup() {
  echo "Shutting down..."
  kill -TERM "$WEB_PID" "$API_PID" 2>/dev/null || true
  wait "$WEB_PID" "$API_PID" 2>/dev/null || true
  su-exec postgres pg_ctl -D "$PGDATA" -m fast stop || true
  exit 0
}

trap cleanup INT TERM

while kill -0 "$API_PID" 2>/dev/null && kill -0 "$WEB_PID" 2>/dev/null; do
  sleep 1
done

cleanup
