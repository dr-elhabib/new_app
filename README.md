# Oriachad 2

A new app for Algerian guidance-and-orientation advisers (مستشار التوجيه), rebuilt from
scratch. It keeps the features and fixes of today's Oriachad but reuses none of its code.
See [`docs/planning`](docs/planning) for the proposal, the ordered subtasks and the Phase 0
decisions.

## Stack

TypeScript end-to-end in a pnpm + Turborepo monorepo.

| Part     | Package             | Tech                                                                             |
| -------- | ------------------- | -------------------------------------------------------------------------------- |
| Web      | `apps/web`          | Next.js (App Router), React, Tailwind (RTL)                                      |
| API      | `apps/api`          | NestJS, Drizzle ORM, pg-boss                                                     |
| Shared   | `packages/shared`   | Zod schemas, error codes, Arabic messages, domain enums, print layout            |
| Fixtures | `packages/fixtures` | Golden fixture school (60 students, 4 classes, deterministic marks & edge cases) |
| Database | —                   | PostgreSQL                                                                       |

The import checks and validation rules live once in `packages/shared` and run on both the
web form and the API.

## Getting started

```bash
pnpm install
cp .env.example .env            # fill in secrets
pnpm db:up                      # start PostgreSQL (Docker)
pnpm db:generate                # generate SQL from the Drizzle schema
pnpm db:migrate                 # apply migrations
pnpm db:seed                    # one admin + demo establishment
pnpm dev                        # web on :3000, api on :4000
```

### Run without Docker (embedded database)

Set `DATABASE_MODE=embedded` in `.env` (and optionally `EMBEDDED_PG_DATA_DIR`).
Then run:

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

This uses a local embedded database in `.pglite/` and does not require `pnpm db:up`.

## Environment variables

Configured in `.env` (copy from `.env.example`):

| Variable               | Default / Example                                           | Purpose                                                                |
| ---------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------- |
| `DATABASE_MODE`        | `postgres`                                                  | `postgres` for PostgreSQL (Docker or host); `embedded` for PGlite      |
| `DATABASE_URL`         | `postgres://oriachad:oriachad_dev@localhost:5432/oriachad2` | PostgreSQL connection string                                           |
| `EMBEDDED_PG_DATA_DIR` | `./.pglite`                                                 | Data directory for embedded PGlite mode                                |
| `API_PORT`             | `4000`                                                      | Port for the NestJS API server                                         |
| `CORS_ORIGINS`         | `http://localhost:3000`                                     | Comma-separated list of allowed origins                                |
| `NEXT_PUBLIC_API_URL`  | `http://localhost:4000`                                     | Base URL used by the web application                                   |
| `JWT_ACCESS_SECRET`    | _(32+ chars)_                                               | Access token secret (checked on boot)                                  |
| `JWT_REFRESH_SECRET`   | _(32+ chars)_                                               | Refresh token secret (checked on boot, must differ from access)        |
| `ACCESS_TOKEN_TTL`     | `900`                                                       | Access token lifespan in seconds (15 min)                              |
| `REFRESH_TOKEN_TTL`    | `2592000`                                                   | Refresh token lifespan in seconds (30 days)                            |
| `STORAGE_DIR`          | `./storage`                                                 | Directory where uploaded files (spreadsheets, attestations) are stored |
| `MAX_UPLOAD_BYTES`     | `10485760`                                                  | Max file upload size in bytes (default 10 MB)                          |
| `JOBS_ENABLED`         | `true`                                                      | Set to `false` to disable pg-boss background workers                   |
| `MAIL_FROM`            | `no-reply@oriachad.dz`                                      | Sender address for system emails                                       |
| `MAIL_TRANSPORT`       | `console`                                                   | Email delivery transport                                               |
| `SEED_ADMIN_EMAIL`     | `admin@oriachad.dz`                                         | Initial admin account created by `pnpm db:seed`                        |
| `SEED_ADMIN_PASSWORD`  | _(dev password)_                                            | Initial admin password (required by seed script)                       |

## Common scripts

| Command             | What it does                                               |
| ------------------- | ---------------------------------------------------------- |
| `pnpm dev`          | Run web and API in watch mode                              |
| `pnpm build`        | Build every package and application                        |
| `pnpm typecheck`    | Type-check every package and test suite (`tsc --noEmit`)   |
| `pnpm lint`         | Lint every package with ESLint                             |
| `pnpm test`         | Run fast unit tests across packages                        |
| `pnpm test:e2e`     | Run end-to-end integration test suites against the test DB |
| `pnpm format`       | Format repository files with Prettier                      |
| `pnpm format:check` | Verify formatting without modifying files                  |
| `pnpm db:up`        | Start local development PostgreSQL via Docker Compose      |
| `pnpm db:down`      | Stop local development PostgreSQL container                |
| `pnpm db:generate`  | Generate migration SQL from Drizzle schemas                |
| `pnpm db:migrate`   | Apply pending migrations                                   |
| `pnpm db:seed`      | Seed database with initial admin and sample establishment  |

## Testing

- **Unit tests:** Run via `pnpm test`. Covers Zod parsing, file sniffer, Arabic normalisation, cell parsing, check-all report logic, and golden fixture school invariants.
- **E2E & Integration tests:** Run via `pnpm test:e2e`. These tests use `global-setup.ts` to automatically spin up a dedicated `oriachad2_test` database and apply all migrations before executing.
- **Access control & Isolation:**
  - Route audit (`apps/api/test/route-audit.test.ts`) verifies that every single endpoint carries an explicit decorator (`@Public()`, `@Roles()`, or `@AdviserScoped()`).
  - Owner isolation tests (`expectOwnerIsolation`) verify that resources belonging to Adviser A return 404 (never 403) to Adviser B across files, notifications, runs, aliases, and imports.

## Release plan

Releases follow the school calendar (see `docs/planning/Oriachad2-subtasks.md`):
Foundations → September launch → term analysis (December) → orientation (February) →
councils & post-school (May) → outputs. This repository is at **Release 1 — Foundations**.

## Deploy

Images build from the repository root:

```bash
docker compose -f docker-compose.prod.yml build
```

`docker-compose.prod.yml` runs PostgreSQL, the API (it applies pending migrations on start), the web
app and a daily backup job. Put the production values in `.env.production` (git-ignored). In
production the API refuses to start when a JWT secret is shorter than 32 characters, still starts with
`change-me`, or when both secrets are equal. The hosting provider is not chosen yet.

## Backups

- `scripts/db-backup.sh` writes `oriachad2-YYYYmmdd-HHMMSS.dump` (custom format) to `$BACKUP_DIR` and
  removes dumps older than `$BACKUP_KEEP_DAYS` days (default 14).
- `scripts/db-restore.sh <dump> <target-url>` restores a dump into another database.
- CI job `backup-restore` proves a restore works on every push.
