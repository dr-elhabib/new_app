# Oriachad 2 — P1 Foundations Implementation Plan

> **Update 2026-11-13 (decision 0.14).** Phase 1 is complete. Its run store (Task 11: `runs` table, `AnalysisRegistry`, `RunsService`, `run.execute` worker) was later removed by phase 2 Task 0: analyses are plain feature modules (pure calculation in `packages/shared` + service + page) computed on request, with saved results instead of runs. Task 11 below is kept as history only; do not build on it. The job queue (Task 10) stays.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the current skeleton into the Release 1 foundation (backlog tasks 1.1–1.15). That means a running, tested monorepo with auth, ownership scope, storage, app shell, print layout, jobs, run store, import pipeline, telemetry and a golden fixture school, which every later unit builds on.

**Architecture:** NestJS API (`apps/api`) with one Nest module per concern. Every route is guarded by default: it must declare `@Public`, `@Roles` or `@AdviserScoped`, and a test fails the build if one does not. Pure logic (normalisation, parsing, year resolution, menus, import checking) lives in `packages/shared`, where the web and the API both use it. The web (`apps/web`) is a Next.js App Router client shell. It talks to the API through the existing `/api` rewrite, using httpOnly cookies.

**Tech Stack:** TypeScript strict, pnpm 10 + Turborepo, Next.js 15 / React 19 / Tailwind 3, NestJS 10, Drizzle ORM 0.38 + PostgreSQL 17, pg-boss 10, Zod 3, ExcelJS 4, Vitest 2 (+ unplugin-swc for Nest), Playwright, supertest.

**Spec:** `docs/planning/Oriachad2-proposal.md` (Module 1.2 security, Design principles, Technical foundation), `docs/planning/Oriachad2-subtasks.md` Phase 1, `docs/planning/Oriachad2-phase0-decisions.md`. Roadmap: `docs/superpowers/plans/2026-11-11-oriachad2-roadmap.md`.

## Global Constraints

- Keep the pinned versions already in the `package.json` files. New dependencies use these exact versions: `@eslint/js@9.17.0`, `@types/express@4.17.21` (replaces 5.0.0; Nest 10 runs Express 4), `@nestjs/throttler@6.3.0`, `cookie-parser@1.4.7`, `@types/cookie-parser@1.4.8`, `@types/multer@1.4.12`, `supertest@7.0.0`, `@types/supertest@6.0.2`, `unplugin-swc@1.5.1`, `@swc/core@1.10.4`, `exceljs@4.4.0`, `@playwright/test@1.49.1`. Do not upgrade majors in this unit (see roadmap §4).
- TypeScript `strict` + `noUncheckedIndexedAccess`. No `any` in product code.
- No secret or password in source code. All secrets come from the environment and are validated in `apps/api/src/config/env.ts`.
- The API never sends user-facing text. Errors are `{ code, field?, details? }` using `ErrorCode`, and the web maps each code to Arabic through `errorMessagesAr`. Every new `ErrorCode` gets an Arabic message in the same commit (the `Record<ErrorCode,string>` type enforces this).
- Every database change goes through a Drizzle migration: `pnpm db:generate`, and the generated SQL is committed under `apps/api/src/db/migrations`.
- Records with history are archived, never deleted. (No such records exist in P1; listed so nobody adds hard deletes to later tables.)
- Arabic RTL first: `<html lang="ar" dir="rtl">`. Use Tailwind logical utilities (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), never `ml-`/`mr-`/`left-`/`right-`.
- Ownership: an adviser only ever reads or writes rows where `adviserId = principal.userId` (and `schoolYearId = scope.yearId` for year-scoped tables). An id outside the scope answers **404 `NOT_FOUND`**, never 403, so ids do not reveal what exists.
- The Algerian clock: "today" is always computed in `Africa/Algiers`, never from server UTC.
- Commit after every task with a Conventional Commit message, ending with the attribution line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Arabic spelling variants.** `أحمد`/`احمد`/`إحمد`, `ى`/`ي`, `ة`/`ه`, tatweel `ـ`, diacritics and double spaces must match the same normalised key, in names and in column headers. Tests: Task 11 (`normalizeArabic`) and Task 12 (header located despite variants).
2. **Ministry sheet quirks.** Title rows above the header, comma decimals `"12,50"`, dates typed as `dd/mm/yyyy` text or as Excel dates, formula cells and trailing empty rows must parse correctly, not shift columns or read as 0. Test: Task 12.
3. **Arabic upload filenames.** Multer decodes multipart filenames as latin1, so `شهادة.pdf` arrives garbled. The stored `originalName` must equal the real UTF-8 name. Test: Task 6.
4. **School-year boundaries.** With no published year, scoped calls answer `NO_SCHOOL_YEAR`. A new year that is published but starts tomorrow is not current. At 23:30 UTC on 31 Aug it is already 1 Sep in Algiers. A past year is read-only. Tests: Task 5.
5. **Session refresh races.** Two tabs refresh with the same token at once: the second must not be treated as token theft and log the user out (30-second grace). Expired access + valid refresh = silent retry. Expired refresh = `/login?expired=1` showing "انتهت الجلسة". Tests: Task 4 (grace) and Task 7 (e2e redirect).

---

## File structure

```
apps/api/
  vitest.config.ts                      (new) swc plugin, test DB global setup, serial files
  test/support/{global-setup.ts, app.ts, db.ts, users.ts, isolation.ts}   (new) test harness
  src/config/env.ts                     (mod) production secret checks, MAIL_TRANSPORT 'memory', JOBS_ENABLED, SEED_*
  src/db/schema/{core.ts, auth.ts, files.ts, jobs.ts, imports.ts, telemetry.ts, index.ts}
  src/db/seed.ts                        (mod) no default password; seeds a published year
  src/access/   decorators.ts, auth.guard.ts, csrf.guard.ts, scope.ts, school-year.service.ts, access.module.ts
  src/auth/     auth.module.ts, auth.controller.ts, auth.service.ts, tokens.ts, cookies.ts, reset.service.ts
  src/mail/     mail.module.ts, mail.service.ts, templates.ar.ts
  src/files/    files.module.ts, files.controller.ts, files.service.ts, sniff.ts
  src/jobs/     jobs.module.ts, jobs.service.ts
  src/notifications/ notifications.module.ts, .controller.ts, .service.ts
  src/runs/     runs.module.ts, runs.controller.ts, runs.service.ts, registry.ts
  src/aliases/  aliases.module.ts, aliases.controller.ts, aliases.service.ts
  src/imports/  imports.module.ts, imports.controller.ts, imports.service.ts, registry.ts, xlsx.ts
  src/telemetry/ telemetry.module.ts, usage.service.ts, errors.service.ts, admin.controller.ts
  Dockerfile                            (new)
packages/shared/src/
  domain/enums.ts                       (mod) primary levels
  errors.ts, messages.ar.ts             (mod) new codes
  time.ts                               (new) todayInAlgiers, resolveCurrentYear
  text/normalize.ts, text/parse.ts      (new)
  menu.ts                               (new) menuFor
  print.ts                              (new) PrintHeader
  imports/types.ts, imports/check.ts    (new) ImportDefinition, locateHeader, checkRows
  telemetry.ts                          (new) UsageEvent
packages/fixtures/                      (new package) golden school
apps/web/
  playwright.config.ts, e2e/*.spec.ts   (new)
  src/middleware.ts                     (new)
  src/lib/api.ts                        (mod) refresh-and-retry, CSRF header
  src/app/login/page.tsx, src/app/pending/page.tsx
  src/app/(app)/layout.tsx, (app)/page.tsx, (app)/soon/page.tsx, (app)/print-demo/page.tsx
  src/components/shell/{AppShell,Sidebar,YearSelector,NotificationBell}.tsx
  src/components/print/{PrintLayout.tsx, print.css}
  Dockerfile                            (new)
scripts/db-backup.sh, scripts/db-restore.sh   (new)
docker-compose.prod.yml                       (new)
```

---

### Task 1: Make the skeleton install, test and commit (1.1, 1.4)

**Files:**

- Modify: `package.json` (root: add `@eslint/js`), `apps/api/package.json` (deps listed in Global Constraints, script `"test": "vitest run"`), `apps/web/package.json` (add `"test": "echo no unit tests"` so turbo passes until Task 2 adds e2e)
- Modify: `packages/shared/src/domain/enums.ts`, `apps/api/src/db/seed.ts`, `apps/api/src/config/env.ts`, `.env.example`
- Create: `apps/api/vitest.config.ts`, `apps/api/test/support/{global-setup.ts,db.ts,app.ts}`, `apps/api/test/health.e2e.test.ts`, `packages/shared/src/domain/enums.test.ts`
- Generate: `pnpm-lock.yaml`, `apps/api/src/db/migrations/0000_*.sql`

**Interfaces:**

- Produces: `createTestApp(): Promise<TestApp>` where `TestApp = { app: INestApplication; http: () => supertest.Agent; db: Database; close(): Promise<void> }` (applies the same global prefix, filters, cookie parser and guards as `main.ts` through a shared `configureApp(app: INestApplication, env: Env): void` exported from `apps/api/src/main.ts`'s new sibling `apps/api/src/app.setup.ts`); `resetDb(db: Database): Promise<void>` truncates every table in `public` except `__drizzle_migrations` with `RESTART IDENTITY CASCADE`.
- Produces: `Level.AP1..AP5 = '1AP'..'5AP'`, `LEVELS_BY_SCHOOL_TYPE.PRIMARY = [AP1..AP5]`.

- [ ] **Step 1: Write failing tests**
  - `enums.test.ts`: `expect(LEVELS_BY_SCHOOL_TYPE.PRIMARY).toEqual(['1AP','2AP','3AP','4AP','5AP'])`.
  - `health.e2e.test.ts`: `GET /api/health` → 200 and body `{ status: 'ok', db: true }` (use `toMatchObject`).
- [ ] **Step 2: Install and configure.** Add the dependencies. `vitest.config.ts` uses `unplugin-swc` (`swc.vite({ module: { type: 'es6' } })`, so decorator metadata is emitted), `globalSetup: './test/support/global-setup.ts'`, `fileParallelism: false`, and `include: ['test/**/*.test.ts','src/**/*.test.ts']`. `global-setup.ts` derives the test database URL from `DATABASE_URL` by replacing the database name with `oriachad2_test` (CI already uses that name), creates the database if it is missing, and runs the Drizzle migrator once. Run `pnpm install`.
- [ ] **Step 3: Implement.** Add the primary levels. Move the bootstrap wiring (`setGlobalPrefix('api')`, `AppErrorFilter`, CORS) from `main.ts` into `configureApp`, and have `main.ts` call it. Env adds `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (both optional in the schema). The seed **exits with an error** when `SEED_ADMIN_PASSWORD` is unset (delete the `'admin1234'` fallback). Besides the admin and the establishment, the seed creates a published school year `2026/2027` (2026-09-01 → 2027-07-05) with T1 2026-09-21 → 2026-12-03, T2 2026-12-04 → 2027-03-11, T3 2027-03-12 → 2027-06-05; these dates are dev data only. `.env.example` documents both `SEED_*` variables with placeholder values.
- [ ] **Step 4: Generate the first migration:** `pnpm db:up && pnpm db:generate && pnpm db:migrate`. Expected: `0000_*.sql` creates the 7 existing tables.
- [ ] **Step 5: Verify:** `pnpm lint && pnpm typecheck && pnpm build && pnpm test`. Expected: all pass, including the 2 new tests.
- [ ] **Step 6: First commit** of the whole repository, including `pnpm-lock.yaml` (CI uses `--frozen-lockfile`): `git add -A && git commit -m "chore: foundation skeleton runs, first migration, test harness"`.

---

### Task 2: CI with end-to-end tests (1.2)

**Files:**

- Create: `apps/web/playwright.config.ts`, `apps/web/e2e/smoke.spec.ts`
- Modify: `apps/web/package.json` (`"test:e2e": "playwright test"`, remove the placeholder `test` script), `turbo.json` (task `test:e2e`, `cache: false`, `dependsOn: ["^build"]`), root `package.json` (`"test:e2e": "turbo run test:e2e"`), `.github/workflows/ci.yml`

**Interfaces:**

- Produces: Playwright `webServer` starts the built API (`node ../api/dist/main.js`, port 4000) and `next start` (port 3000); `baseURL: 'http://localhost:3000'`. Projects: `desktop` (1280×800) and `mobile` (`devices['Pixel 7']`). Later tasks add specs under `apps/web/e2e/`.

- [ ] **Step 1: Write the failing smoke test.** `/` responds, the `html` element has `dir="rtl"` and `lang="ar"`, and an `h1` is visible. (After Task 7, `/` redirects to `/login`; Task 7 updates this spec.)
- [ ] **Step 2: Run** `pnpm --filter @oriachad/web test:e2e`. Expected: FAIL (no config yet), then PASS once the config exists.
- [ ] **Step 3: CI.** After `pnpm build`, add the steps `pnpm db:migrate`, `SEED_ADMIN_EMAIL=admin@test.local SEED_ADMIN_PASSWORD=Test1234pass pnpm db:seed`, `pnpm --filter @oriachad/web exec playwright install --with-deps chromium`, `pnpm test:e2e`. Set the CI env: `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` as 32-character CI-only literals, `NODE_ENV=test`. Upload `apps/web/playwright-report` when a step fails.
- [ ] **Step 4: Verify locally** by running the CI command sequence. Expected: green.
- [ ] **Step 5: Commit** `ci: add playwright e2e and seed to pipeline`. In the hand-off, tell the user to turn on branch protection on `main` requiring the `check` job, because that is a GitHub setting this plan cannot change.

---

### Task 3: Environments, deploy images, backups with a tested restore (1.3)

**Files:**

- Create: `apps/api/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.prod.yml`, `scripts/db-backup.sh`, `scripts/db-restore.sh`, `apps/api/src/config/env.test.ts`
- Modify: `apps/api/src/config/env.ts`, `apps/web/next.config.mjs` (`output: 'standalone'`), `.github/workflows/ci.yml` (job `backup-restore`), `README.md` (Deploy and Backups sections)

**Interfaces:**

- Produces: `parseEnv(source: Record<string,string|undefined>): Env`. It is the pure core of `loadEnv` and throws with the list of issues.

- [ ] **Step 1: Write failing tests** in `env.test.ts`:
  - `parseEnv({...valid, NODE_ENV:'production', JWT_ACCESS_SECRET:'change-me-access-xxxxxxxxxxxx'})` throws a message containing `JWT_ACCESS_SECRET`.
  - In production, a secret shorter than 32 characters throws.
  - In production, the access and refresh secrets must differ, otherwise it throws.
  - In development, `.env.example`'s values parse.
- [ ] **Step 2: Implement** the checks with `superRefine` in `env.ts` (production only: length ≥ 32, does not start with `change-me`, access ≠ refresh). Run the tests: PASS.
- [ ] **Step 3: Images.** The API image is multi-stage on `node:22-alpine`: `pnpm deploy --filter @oriachad/api --prod /out`, CMD `node dist/db/migrate.js && node dist/main.js`. The web image runs Next standalone output on port 3000. `docker-compose.prod.yml` runs `db` (with volume), `api`, `web`, and `backup` (a cron-less loop: `scripts/db-backup.sh` every 24 h). Env comes from `.env.production`, which is git-ignored.
- [ ] **Step 4: Backup scripts.** `db-backup.sh` runs `pg_dump -Fc "$DATABASE_URL"` into `$BACKUP_DIR/oriachad2-YYYYmmdd-HHMMSS.dump` and deletes dumps older than `${BACKUP_KEEP_DAYS:-14}` days. `db-restore.sh <file> <target-url>` runs `pg_restore --clean --if-exists --no-owner -d <target-url> <file>`. Both use `set -euo pipefail`.
- [ ] **Step 5: CI restore test.** Job `backup-restore` (same Postgres service): migrate and seed, back up, `createdb oriachad2_restore`, restore into it, then `psql -tAc "select count(*) from users"` must print `1`.
- [ ] **Step 6: Verify** `docker compose -f docker-compose.prod.yml build` succeeds and the CI job is green. Commit `feat(ops): deploy images, prod env checks, tested backup/restore`.

Choosing a host for staging and production is an open decision (roadmap §4). This task stops at runnable images.

---

### Task 4: Sign-in, rotating refresh tokens, sign-out (1.6, proposal 1.2)

**Files:**

- Create: `apps/api/src/auth/{auth.module.ts,auth.controller.ts,auth.service.ts,tokens.ts,cookies.ts}`, `apps/api/test/support/users.ts`, `apps/api/test/auth.e2e.test.ts`, `apps/api/src/auth/tokens.test.ts`
- Modify: `apps/api/src/db/schema/core.ts` (`refreshTokens` adds `persistent boolean not null default false` and `replacedAt timestamptz null`), `apps/api/src/app.setup.ts` (`cookie-parser`), `packages/shared/src/types.ts` (`PublicUser` unchanged; add `SessionInfo = { user: PublicUser }`; Task 5 extends it with `currentYearId: number | null`)

**Interfaces:**

- Produces (`tokens.ts`): `signAccessToken(userId: number, role: UserRole, env: Env): Promise<string>` (HS256 through `jose`, `exp = ACCESS_TOKEN_TTL`); `verifyAccessToken(token: string, env: Env): Promise<{ userId: number; role: UserRole }>`, which throws `AppError(SESSION_EXPIRED)` when expired and `UNAUTHENTICATED` when invalid; `newRefreshToken(): { token: string; hash: string }` (32 random bytes base64url, SHA-256 hex hash).
- Produces (`cookies.ts`): cookie names `ACCESS_COOKIE = 'oa_at'` (path `/`, httpOnly, SameSite Lax), `REFRESH_COOKIE = 'oa_rt'` (path `/api/auth`, httpOnly, SameSite Strict), `SESSION_COOKIE = 'oa_s'` (value `1`, path `/`, httpOnly, SameSite Lax; it only lets the Next middleware see that a session exists). All three are `Secure` when `NODE_ENV === 'production'`. Refresh and session cookies get `maxAge = REFRESH_TOKEN_TTL` when persistent, otherwise they are browser-session cookies. `setSessionCookies(res, { access, refresh, persistent }, env)` and `clearSessionCookies(res)`.
- Produces (endpoints, all `@Public` except `me`):
  - `POST /api/auth/login` (body `loginSchema`) → 200 `SessionInfo`, sets cookies.
  - `POST /api/auth/refresh` → 204, rotates.
  - `POST /api/auth/logout` → 204, revokes the whole family and clears cookies.
  - `GET /api/auth/me` → `SessionInfo`.
- Produces (test support): `createUser(db, overrides?: Partial<{ role; status; schoolType; email; password }>): Promise<{ user: PublicUser; password: string }>` and `loginAgent(t: TestApp, email, password): Promise<supertest.Agent>`. The agent always sends `x-oriachad: 1` (see Task 5).

Rules the tests pin:

- Wrong email or wrong password → 401 `INVALID_CREDENTIALS`. Same timing path: run argon2 verify against a dummy hash when the user is unknown.
- Status `SUSPENDED` → 403 `ACCOUNT_NOT_ACTIVE` at login. `PENDING` and `REJECTED` **can** sign in (the "under review" page needs it); Task 5 limits what they can reach.
- Refresh: the token hash must exist, not be revoked and not be expired. Otherwise:
  - **reuse grace**: the token was revoked by rotation (`replacedAt` set) less than 30 s ago → 204 with **no** new cookies and **no** family revocation (another tab already rotated it);
  - **reuse after grace** → revoke every token in the family, 401 `SESSION_EXPIRED`.
- Rotation sets `revokedAt` and `replacedAt` on the old row and inserts a new row with the same `familyId` and `persistent`.
- No response body ever contains `passwordHash`.

- [ ] **Step 1: Write failing unit tests** (`tokens.test.ts`): a token round-trips; an expired token (sign with TTL −1 s) throws `SESSION_EXPIRED`; a tampered signature throws `UNAUTHENTICATED`; `newRefreshToken().hash` equals the SHA-256 of `.token`.
- [ ] **Step 2: Write failing e2e tests** (`auth.e2e.test.ts`):
  - `login sets oa_at, oa_rt, oa_s and returns user without passwordHash`
  - `login with wrong password → 401 INVALID_CREDENTIALS`
  - `suspended user → 403 ACCOUNT_NOT_ACTIVE`
  - `refresh rotates: old token row revoked, new row same familyId`
  - `second refresh with the same old token within 30s → 204, family still valid`
  - `refresh with a token rotated 31s ago → 401 SESSION_EXPIRED and every family row revoked` (backdate `replacedAt` directly in the DB)
  - `logout revokes family and clears cookies; refresh afterwards → 401`
  - `rememberMe=false → oa_rt has no Max-Age`
- [ ] **Step 3: Run:** `pnpm --filter @oriachad/api test`. Expected: FAIL.
- [ ] **Step 4: Implement** tokens, cookies, `AuthService.login/refresh/logout/me` and the controller, then generate the migration.
- [ ] **Step 5: Run the tests:** PASS. Commit `feat(auth): sign-in with rotating refresh tokens and reuse detection`.

---

### Task 5: Default-deny guards, roles, ownership scope, school year (1.7)

**Files:**

- Create: `apps/api/src/access/{decorators.ts,auth.guard.ts,csrf.guard.ts,scope.ts,school-year.service.ts,access.module.ts}`, `packages/shared/src/time.ts`, `packages/shared/src/time.test.ts`, `apps/api/test/support/isolation.ts`, `apps/api/test/access.e2e.test.ts`, `apps/api/test/route-audit.test.ts`
- Modify: `packages/shared/src/errors.ts`, `messages.ar.ts`, `types.ts`, `index.ts`; `apps/api/src/app.module.ts` (register the guards globally with `APP_GUARD`, in the order CSRF → Auth)

**Interfaces:**

- Produces (shared `time.ts`):
  - `todayInAlgiers(now?: Date): string` returns `YYYY-MM-DD` through `Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' })`.
  - `resolveCurrentYear(years: ReadonlyArray<{ id: number; startsOn: string; published: boolean }>, today: string): number | null` returns the published year with the greatest `startsOn <= today`, or `null`.
- Produces (`decorators.ts`): `@Public()`, `@Roles(...roles: UserRole[])`, `@AdviserScoped()` (= role `ADVISER` + needs a year scope), `@AllowInactive()` (reachable by `PENDING`/`REJECTED`), `@CurrentUser()` param → `AuthPrincipal`, `@Scope()` param → `OwnerScope`.
- Produces (`scope.ts`): `interface OwnerScope { adviserId: number; yearId: number; readOnly: boolean }` and `ownedBy(table: { adviserId: AnyPgColumn; schoolYearId?: AnyPgColumn }, scope: OwnerScope): SQL`, which returns `and(eq(adviserId), eq(schoolYearId))`; when the table has no year column it uses `adviserId` only.
- Modifies `GET /auth/me` so `SessionInfo` also carries `currentYearId` (from `SchoolYearService.currentYearId()`).
- Produces (`SchoolYearService`): `currentYearId(): Promise<number | null>` (cached 60 s) and `resolveRequestedYear(header: string | undefined): Promise<{ yearId: number; readOnly: boolean }>`. The header `x-school-year` holds a year id. A missing header means the current year. An unknown or unpublished id → `NOT_FOUND`. With no current year → `NO_SCHOOL_YEAR`. `readOnly` is true when the requested year ≠ the current year.
- Produces (test support `isolation.ts`): `expectOwnerIsolation(t: TestApp, spec: { create(agent): Promise<number | string>; read(agent, id): supertest.Test; }): Promise<void>`. It creates adviser A and adviser B **at the same establishment**, A creates a resource, B reads it and must get 404 `NOT_FOUND`, and A must get 200. Every later task that adds an owned resource calls it.
- New `ErrorCode`s with their Arabic text (the user should review the wording):
  - `NO_SCHOOL_YEAR`: `'لم تُنشر أي سنة دراسية بعد. تواصل مع الإدارة.'`
  - `YEAR_READ_ONLY`: `'هذه سنة دراسية سابقة، وهي متاحة للقراءة فقط.'`
  - Remove `NOT_OWNER` and its message (an id outside the scope answers `NOT_FOUND`).

Guard behaviour the tests pin:

1. **CSRF guard:** every non-GET/HEAD request must carry the header `x-oriachad: 1`, otherwise 403 `FORBIDDEN`. Login is included (no exemption).
2. **Auth guard:** reads `oa_at` and verifies it, then **loads the user row on every request** (so a suspension takes effect immediately) and builds `AuthPrincipal` (`adviserId = userId` for advisers, `null` for admins).
   - A route without `@Public` and without a valid token → 401.
   - A user who is not `ACTIVE` gets 403 `ACCOUNT_NOT_ACTIVE`, except on `@AllowInactive` routes. `GET /auth/me` and `POST /auth/logout` are `@AllowInactive`.
   - `@Roles` mismatch → 403 `FORBIDDEN`.
   - `@AdviserScoped` resolves the year. A non-GET request on a read-only year → 403 `YEAR_READ_ONLY`.
3. **Route audit:** every controller handler carries exactly one of `@Public`, `@Roles`, `@AdviserScoped`. The test walks `DiscoveryService` + `MetadataScanner` over the built `AppModule` and lists the offenders, and fails if there are any.

- [ ] **Step 1: Write failing tests**
  - `time.test.ts`:
    - `todayInAlgiers(new Date('2026-08-31T23:30:00Z')) === '2026-09-01'`.
    - `resolveCurrentYear` is `null` for `[]`.
    - With `[{id:1,startsOn:'2025-09-01',published:true},{id:2,startsOn:'2026-09-01',published:true}]` it returns 1 on `'2026-08-31'` and 2 on `'2026-09-01'`.
    - With year 2 unpublished it returns 1 on `'2026-10-01'`.
  - `access.e2e.test.ts`:
    - POST without `x-oriachad` → 403.
    - `GET /auth/me` with no cookie → 401.
    - A PENDING adviser: `/auth/me` → 200 and `/api/test/scoped` → 403 `ACCOUNT_NOT_ACTIVE`.
    - An admin on `@AdviserScoped` → 403.
    - A user suspended after login → the next request gets 403.
    - With no published year → `NO_SCHOOL_YEAR`.
    - With header `x-school-year` set to a past year: POST → 403 `YEAR_READ_ONLY`, GET → 200.
    - Use a `TestAccessController` that is registered only in `createTestApp` when `NODE_ENV==='test'`, with one handler per decorator.
  - `route-audit.test.ts` as described above. It must also fail when the test controller has an undecorated handler: add one temporarily, see it fail, then remove it.
- [ ] **Step 2: Run** and see FAIL. **Step 3: Implement.** **Step 4: Run** and see PASS.
- [ ] **Step 5: Commit** `feat(access): default-deny guards, roles, adviser+year scope, csrf header`.

---

### Task 6: Password reset by code, mail, rate limits (1.6)

**Files:**

- Create: `apps/api/src/db/schema/auth.ts` (`authCodes`), `apps/api/src/mail/{mail.module.ts,mail.service.ts,templates.ar.ts}`, `apps/api/src/auth/reset.service.ts`, `apps/api/test/reset.e2e.test.ts`
- Modify: `apps/api/src/auth/auth.controller.ts`, `apps/api/src/config/env.ts` (`MAIL_TRANSPORT: 'console'|'smtp'|'memory'`; `smtp` throws `not configured` until P2a), `apps/api/src/app.module.ts` (`ThrottlerModule`, global `ThrottlerGuard` placed before the CSRF guard), `packages/shared/src/errors.ts`, `messages.ar.ts`

**Interfaces:**

- Produces (table `auth_codes`): `id serial`, `userId → users (cascade)`, `purpose varchar(20)` (`'PASSWORD_RESET'`; `'EMAIL_VERIFY'` is reserved for later), `codeHash text`, `expiresAt`, `attempts int default 0`, `consumedAt null`, `createdAt`. Index on `(userId, purpose)`.
- Produces (`MailService`): `send(msg: { to: string; subject: string; text: string }): Promise<void>`. The `memory` transport keeps the messages in `MailService.outbox: MailMessage[]` for tests.
- Produces endpoints (`@Public`):
  - `POST /api/auth/password-reset/request` (`passwordResetRequestSchema`) → **always 204**, whether or not the email exists.
  - `POST /api/auth/password-reset/confirm` (`passwordResetSchema`) → 204.
- Values the spec pins:
  - a 6-digit code, valid **10 minutes**, at most **5** wrong attempts;
  - a new request within **60 s** of the previous one sends nothing (the resend timer);
  - a new code invalidates the previous one (`consumedAt` is set);
  - on success the password is replaced and **every refresh token of the user is revoked**.
- Throttling (`@nestjs/throttler`, in-memory, per IP): default 120/min; `login` 10/min; `password-reset/request` 3 per 10 min; `password-reset/confirm` 10/min. Exceeding the limit → 429 `RATE_LIMITED` (already mapped by the filter).
- New `ErrorCode`s (all 400) with their Arabic text:
  - `CODE_INVALID`: `'الرمز غير صحيح.'`
  - `CODE_EXPIRED`: `'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.'`
  - `CODE_TOO_MANY_ATTEMPTS`: `'تجاوزت عدد المحاولات المسموح بها. اطلب رمزًا جديدًا.'`
- Mail template (Arabic): subject `'رمز إعادة تعيين كلمة السر'`, with a body that contains the code and says it is valid for 10 minutes.

- [ ] **Step 1: Write failing e2e tests:**
  - `request for unknown email → 204 and outbox empty`
  - `request → outbox has 1 mail containing a 6-digit code`
  - `second request within 60s → still 1 mail`
  - `confirm with right code → 204, old password fails login, new works, old refresh token → 401`
  - `wrong code 5 times → 6th (even correct) → CODE_TOO_MANY_ATTEMPTS`
  - `code after 10 minutes → CODE_EXPIRED` (use `vi.setSystemTime`)
  - `11th login in a minute from same IP → 429 RATE_LIMITED`
- [ ] **Step 2: Run:** FAIL. **Step 3: Implement** (store a SHA-256 of the code; compare with `timingSafeEqual`), generate the migration. **Step 4: Run:** PASS.
- [ ] **Step 5: Commit** `feat(auth): password reset codes, mail service, rate limits`.

---

### Task 7: Web session handling and app shell (1.9)

**Files:**

- Create: `packages/shared/src/menu.ts` + `menu.test.ts`, `apps/web/src/middleware.ts`, `apps/web/src/app/login/page.tsx`, `apps/web/src/app/pending/page.tsx`, `apps/web/src/app/(app)/layout.tsx`, `apps/web/src/app/(app)/page.tsx`, `apps/web/src/app/(app)/soon/page.tsx`, `apps/web/src/components/shell/{AppShell.tsx,Sidebar.tsx,YearSelector.tsx}`, `apps/web/src/lib/session.ts`, `apps/web/e2e/auth-shell.spec.ts`
- Modify: `apps/web/src/lib/api.ts`; delete `apps/web/src/app/page.tsx` (its menu data moves into `menu.ts`); fix the brand spelling in `layout.tsx` only after the user confirms it (see the hand-off notes)
- Add API endpoint: `GET /api/school-years` (`@Roles('ADVISER','ADMIN')`) → `{ id, label, startsOn, endsOn }[]` (published only, newest first), in a new `apps/api/src/school-years/` module.

**Interfaces:**

- Produces (shared): `interface MenuItem { key: string; labelAr: string; href: string; available: boolean }` and `menuFor(role: UserRole, schoolType: SchoolType | null): MenuItem[]`.
  - Adviser menus keep the labels and order of today's `page.tsx` (`PRIMARY`, `MIDDLE`, `SECONDARY` lists).
  - The admin menu is `['الرئيسية','الأعضاء','البطاقات المرجعية','السنوات الدراسية','الإعدادات','الإحصائيات']`.
  - In P1 only `الرئيسية` has `available: true`. Every other item links to `/soon`, which shows `'قريبًا'`.
- Produces (web `api.ts`): `apiFetch` adds `x-oriachad: 1` on non-GET requests and sends `x-school-year` from `session.selectedYearId` when it is set. On a 401 with `SESSION_EXPIRED` or `UNAUTHENTICATED` it calls `POST /api/auth/refresh` **once** (shared in-flight promise, so parallel calls refresh once) and retries. When the refresh fails it does `window.location.assign('/login?expired=1')`.
- `middleware.ts`: when the request path is not `/login` and has no `oa_s` cookie → redirect to `/login`. Static assets and `/api` are excluded through `matcher`.
- Shell: the sidebar is fixed on the start side at ≥ `lg`; below that it is a drawer opened from a header button. The header shows the user's name, the `YearSelector` (published years; choosing one stores the id in `sessionStorage` key `oa_year` and reloads), a read-only banner `'سنة سابقة — قراءة فقط'` when the selected year ≠ the current one, and a logout button. A user whose status is not `ACTIVE` is redirected to `/pending`, which shows the status (`قيد المراجعة` / `مرفوض` with `rejectionReason`).
- `/login?expired=1` shows `errorMessagesAr.SESSION_EXPIRED` above the form.

- [ ] **Step 1: Write failing tests.**
  - `menu.test.ts`:
    - `menuFor('ADVISER','PRIMARY')` labels equal the 5-item primary list.
    - The admin menu has `الأعضاء`.
    - Exactly one item is available in each menu.
    - `menuFor('ADVISER', null)` → `[]`.
  - `auth-shell.spec.ts` (Playwright, both projects):
    - `/` redirects to `/login`.
    - The seeded admin logs in and sees `الأعضاء`.
    - Logout → `/login`.
    - On mobile the sidebar is hidden until the menu button is clicked.
    - With an expired session (clear `oa_at`, then delete the refresh row through the API test hook or by revoking it), navigating triggers `/login?expired=1` and shows `انتهت الجلسة`.
  - Update `smoke.spec.ts` to expect the redirect to `/login`.
- [ ] **Step 2: Run:** FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm test && pnpm test:e2e`: PASS.
- [ ] **Step 5: Commit** `feat(web): session handling, login, RTL responsive shell with school-type menus`.

---

### Task 8: File storage with type and size limits (1.8)

**Files:**

- Create: `apps/api/src/db/schema/files.ts`, `apps/api/src/files/{files.module.ts,files.controller.ts,files.service.ts,sniff.ts}`, `apps/api/src/files/sniff.test.ts`, `apps/api/test/files.e2e.test.ts`, fixtures `apps/api/test/fixtures/{tiny.pdf,tiny.png,tiny.jpg,tiny.xlsx,fake.pdf}` (`fake.pdf` is a text file renamed to .pdf)

**Interfaces:**

- Table `files`: `id serial`, `ownerUserId → users`, `kind varchar(20)`, `mime varchar(100)`, `sizeBytes int`, `sha256 char(64)`, `storagePath text` (relative to `STORAGE_DIR`), `originalName varchar(255)`, `createdAt`.
- Shared: `FileKind = { ATTESTATION, IMAGE, SPREADSHEET, ATTACHMENT }`, with allowed MIME types `ATTESTATION: pdf, png, jpeg`, `IMAGE: png, jpeg`, `SPREADSHEET: xlsx`, `ATTACHMENT: pdf, png, jpeg, xlsx`.
- `sniffMime(head: Buffer): 'application/pdf' | 'image/png' | 'image/jpeg' | 'application/zip' | null`. The checks are: PDF starts with `%PDF-`; PNG with `89 50 4E 47 0D 0A 1A 0A`; JPEG with `FF D8 FF`; ZIP with `50 4B 03 04`. A ZIP is accepted as xlsx only when the name ends in `.xlsx`, and its MIME is stored as `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`. **The client's declared type is ignored.**
- `FilesService.save(owner: AuthPrincipal, kind: FileKind, upload: { buffer: Buffer; originalName: string }): Promise<StoredFile>` writes to `STORAGE_DIR/YYYY/MM/<uuid>`; the original name is never part of the path. `FilesService.open(principal, id): Promise<{ meta: StoredFile; stream: Readable }>`: the owner can open their files, an admin only `ATTESTATION` files, anyone else gets `NOT_FOUND`.
- Endpoints: `POST /api/files?kind=…` (multipart field `file`, `@Roles('ADVISER','ADMIN')` + `@AllowInactive` because the attestation is uploaded before activation) → `StoredFile`; `GET /api/files/:id` → the stream with `Content-Disposition: attachment; filename*=UTF-8''<encoded>`.
- Size: multer `limits.fileSize = MAX_UPLOAD_BYTES + 1`. A file larger than `MAX_UPLOAD_BYTES` → 400 `UPLOAD_TOO_LARGE`. A sniffed type outside the kind's list → 400 `UPLOAD_TYPE_NOT_ALLOWED`.
- **Filename fix:** `originalName = Buffer.from(multerName, 'latin1').toString('utf8')`.

- [ ] **Step 1: Write failing tests.**
  - `sniff.test.ts`: each fixture maps to the right type, and `fake.pdf` → `null`.
  - `files.e2e.test.ts`:
    - `upload tiny.pdf as ATTESTATION → 201, sha256 matches`
    - `fake.pdf → UPLOAD_TYPE_NOT_ALLOWED`
    - `xlsx as IMAGE → UPLOAD_TYPE_NOT_ALLOWED`
    - `MAX_UPLOAD_BYTES+1 bytes → UPLOAD_TOO_LARGE` (set the env to 1024 in this test file)
    - `file named شهادة.pdf → originalName === 'شهادة.pdf'`
    - `PENDING user can upload`
    - `expectOwnerIsolation` (adviser B → 404)
    - `admin can read an ATTESTATION but not an IMAGE of an adviser`
- [ ] **Step 2: Run:** FAIL. **Step 3: Implement** and generate the migration. **Step 4: Run:** PASS.
- [ ] **Step 5: Commit** `feat(files): typed, size-limited, owner-scoped file storage`.

---

### Task 9: Shared print layout (1.10)

**Files:**

- Create: `packages/shared/src/print.ts`, `apps/web/src/components/print/{PrintLayout.tsx,print.css}`, `apps/web/src/app/(app)/print-demo/page.tsx`, `apps/web/e2e/print.spec.ts`

**Interfaces:**

- Produces (shared): `interface PrintHeader { wilaya: string; establishmentName: string; schoolYearLabel: string; documentTitle: string; logoUrl?: string }`. P2a fills it from the school profile; in P1 the demo page passes literal values.
- Produces (web): `<PrintLayout header={PrintHeader}>{children}</PrintLayout>` renders a fixed header block in this order:
  - `الجمهورية الجزائرية الديمقراطية الشعبية`
  - `وزارة التربية الوطنية`
  - `مديرية التربية لولاية {wilaya}`
  - `{establishmentName}` on the start side, `السنة الدراسية: {schoolYearLabel}` on the end side
  - centred `documentTitle`
  - the children
- It also renders a "طباعة" button (`window.print()`) that is hidden in print.
- `print.css`: `@page { size: A4; margin: 15mm 12mm; }`. In `@media print`, hide `[data-shell]` (sidebar, header) and `.no-print`, use `thead { display: table-header-group }` so table headers repeat on every page, and `tr { break-inside: avoid }`.

- [ ] **Step 1: Write a failing Playwright test.** On `/print-demo`, after `page.emulateMedia({ media: 'print' })`:
  - the text `وزارة التربية الوطنية` is visible;
  - `[data-shell]` is hidden and the print button is hidden;
  - `page.pdf({ format: 'A4' })` (chromium only) returns a buffer whose page count (count the `/Type /Page` entries) is ≥ 1.
  - The demo page holds a 60-row table, so it runs past one page; assert the PDF has ≥ 2 pages.
- [ ] **Step 2: Run:** FAIL. **Step 3: Implement.** **Step 4: Run:** PASS.
- [ ] **Step 5: Commit** `feat(web): shared A4 RTL print layout with Ministry header`.

---

### Task 10: Background jobs and in-app notifications (1.11)

**Files:**

- Create: `apps/api/src/db/schema/jobs.ts` (`notifications`; `runs` is added in Task 11), `apps/api/src/jobs/{jobs.module.ts,jobs.service.ts}`, `apps/api/src/notifications/{notifications.module.ts,notifications.controller.ts,notifications.service.ts}`, `apps/api/test/jobs.e2e.test.ts`, `apps/api/test/notifications.e2e.test.ts`, `apps/web/src/components/shell/NotificationBell.tsx`
- Modify: `env.ts` (`JOBS_ENABLED: boolean default true`)

**Interfaces:**

- `JobsService` (wraps pg-boss 10, `schema: 'pgboss'`, started on `onModuleInit`, stopped gracefully on destroy):
  - `register<T>(queue: string, handler: (data: T) => Promise<void>, opts?: { teamSize?: number }): Promise<void>` calls `boss.createQueue(queue)` then `boss.work(queue, { batchSize: 1 }, async ([job]) => handler(job.data))`. In pg-boss 10 the handler receives an **array**.
  - `enqueue<T>(queue: string, data: T, opts?: { singletonKey?: string }): Promise<string>`.
- Table `notifications`: `id serial`, `userId → users (cascade)`, `kind varchar(40)`, `payload jsonb not null default '{}'`, `readAt null`, `createdAt`. Index on `(userId, readAt)`.
- `NotificationsService.notify(userId: number, kind: string, payload?: Record<string, unknown>, tx?: Database): Promise<void>`.
- Endpoints (`@Roles('ADVISER','ADMIN')`; owner = `userId`):
  - `GET /api/notifications?unread=1&limit=20` → `{ id, kind, payload, readAt, createdAt }[]`
  - `GET /api/notifications/unread-count` → `{ count }`
  - `POST /api/notifications/:id/read` → 204 (someone else's id → 404)
  - `POST /api/notifications/read-all` → 204
- Web `NotificationBell`: polls `unread-count` every 30 s while the tab is visible and shows a badge; clicking opens a list. The Arabic text per `kind` comes from a `notificationTextAr: Record<string, (payload) => string>` map in shared. P1 has the kinds `RUN_SUCCEEDED` → `'اكتمل التحليل'` and `RUN_FAILED` → `'فشل التحليل'`.

- [ ] **Step 1: Write failing tests.**
  - `jobs.e2e.test.ts`:
    - A job enqueued **before** its handler is registered still runs once the handler registers. This stands in for surviving a restart: the job is persisted in Postgres.
    - A handler that throws is retried according to `retryLimit: 1`, then the job state is `failed`.
  - `notifications.e2e.test.ts`:
    - notify → unread-count 1 → read → 0;
    - read-all works;
    - `expectOwnerIsolation` on `POST /:id/read`.
- [ ] **Step 2: Run:** FAIL. **Step 3: Implement** and generate the migration. **Step 4: Run:** PASS. **Step 5: Commit** `feat(jobs): pg-boss queue and in-app notifications`.

---

### Task 11: Run store (1.12) — superseded

> Removed in phase 2 Task 0 (decision 0.14). Kept for history.

**Files:**

- Modify: `apps/api/src/db/schema/jobs.ts` (`runs`)
- Create: `apps/api/src/runs/{runs.module.ts,runs.controller.ts,runs.service.ts,registry.ts}`, `apps/api/test/runs.e2e.test.ts`, `apps/api/test/support/test-analyses.ts`

**Interfaces:**

- Table `runs`:
  - `id serial`, `adviserId → users`, `schoolYearId → school_years`;
  - `analysisCode varchar(20)`, `term term null` (null for analyses without a term);
  - `status varchar(12)` holding `RunStatus` values, `progress smallint default 0`;
  - `inputs jsonb not null`, `warnings jsonb not null default '[]'`, `results jsonb null`, `error text null`;
  - `queuedAt`, `startedAt null`, `finishedAt null`.
  - **Partial unique index** `runs_one_active` on `(adviser_id, school_year_id, analysis_code, coalesce(term::text,'-'))` `WHERE status IN ('QUEUED','RUNNING')`. The `coalesce` makes term-less runs collide too.
- Shared: `interface RunWarning { code: string; ref?: string; params?: Record<string, string | number> }`.
- `registry.ts`:
  - `interface Analysis<I = unknown, R = unknown> { code: string; inputSchema: z.ZodType<I>; run(ctx: RunContext<I>): Promise<{ results: R; warnings: RunWarning[] }> }`
  - `interface RunContext<I> { runId: number; scope: OwnerScope; term: Term | null; inputs: I; tx: Database; reportProgress(pct: number): Promise<void> }`
  - `AnalysisRegistry.register(a: Analysis)` and `.get(code): Analysis`. An unknown code → 404 `NOT_FOUND`.
- `RunsService`:
  - `start(scope: OwnerScope, code: string, term: Term | null, inputs: unknown): Promise<{ runId: number }>` validates the inputs. It inserts `QUEUED`; a unique violation (`23505` on `runs_one_active`) → 409 `RUN_IN_PROGRESS`. Then it enqueues the queue `run.execute` with `{ runId }`.
  - Worker `execute(runId)`:
    1. set `RUNNING` and `startedAt` (outside the transaction);
    2. open `db.transaction(tx => analysis.run({ ...ctx, tx }))`;
    3. in the **same transaction**, update the run to `SUCCEEDED`, `progress=100`, results, warnings and `finishedAt`, and call `notify(adviserId,'RUN_SUCCEEDED',{runId, code})` with `tx`;
    4. on a throw the transaction rolls back; then (outside it) set `FAILED`, store the error message, and notify `RUN_FAILED`.
  - `reportProgress` writes at most once per second, outside the transaction.
  - `markStale(scope, term): Promise<number>` changes `SUCCEEDED` → `STALE` for that scope and term (used by the P2b term unlock).
  - `recoverInterrupted(): Promise<number>` runs on module init: every `RUNNING` run → `QUEUED`, and its job is re-enqueued.
- Endpoints (`@AdviserScoped`):
  - `POST /api/runs` `{ analysisCode, term?, inputs }` → 202 `{ runId }`
  - `GET /api/runs?analysisCode=&term=` → history, newest first, without `results`
  - `GET /api/runs/:id` → the full run

Test analyses, registered only in tests:

- `TEST_OK` returns `{ results: { echo: inputs }, warnings: [{ code: 'W1' }] }`.
- `TEST_SLOW` awaits a deferred promise.
- `TEST_FAIL` calls `notify(...)` with `tx` and then throws (this proves the rollback; this is old bug 22).

- [ ] **Step 1: Write failing tests:**

  - `start TEST_OK → eventually SUCCEEDED with results.echo and 1 warning, plus a RUN_SUCCEEDED notification`
  - `second start while TEST_SLOW active → 409 RUN_IN_PROGRESS`
  - `same analysis, different term → allowed`
  - `two term-less starts → second 409`
  - `TEST_FAIL → FAILED, and NO notification row written inside the analysis` (only the `RUN_FAILED` one exists)
  - `markStale flips SUCCEEDED to STALE only for that term`
  - `recoverInterrupted requeues a RUNNING run and it completes`
  - `expectOwnerIsolation on GET /runs/:id`
  - `read-only year → POST /runs 403 YEAR_READ_ONLY`

  Poll the run status in tests with a helper `waitForRun(t, agent, id, status, timeoutMs = 5000)`.

- [ ] **Step 2: Run:** FAIL. **Step 3: Implement** and generate the migration (hand-check the expression index in the generated SQL). **Step 4: Run:** PASS.
- [ ] **Step 5: Commit** `feat(runs): run store with one-active-run rule and transactional results`.

---

### Task 12: Arabic normalisation, cell parsing, label aliases (part of 1.13)

**Files:**

- Create: `packages/shared/src/text/{normalize.ts,normalize.test.ts,parse.ts,parse.test.ts}`, `apps/api/src/db/schema/imports.ts` (`labelAliases`), `apps/api/src/aliases/{aliases.module.ts,aliases.controller.ts,aliases.service.ts}`, `apps/api/test/aliases.e2e.test.ts`

**Interfaces:**

- `normalizeArabic(s: string): string` applies, in this order:
  1. Unicode NFKC;
  2. remove the diacritics `ً-ٰٟ` and the tatweel `ـ`;
  3. `أ إ آ ٱ` → `ا`, `ى` → `ي`, `ة` → `ه`, `ؤ` → `و`, `ئ` → `ي`;
  4. Arabic-Indic digits `٠-٩` → `0-9`;
  5. collapse whitespace, trim, lowercase (for Latin text).
- `normalizeName(s: string): string` = `normalizeArabic`, then remove `-`, `.` and `'`, then collapse spaces again.
- `parseDecimal(v: unknown): number | null` accepts numbers and strings with `,` or `.` as the decimal mark; `''`, `null` and `undefined` → `null`; anything else non-numeric → `NaN`, which the caller reports as an issue.
- `parseDmyDate(v: unknown): string | null` returns `YYYY-MM-DD`. It accepts `Date` objects (read as UTC) and the strings `dd/mm/yyyy`, `dd-mm-yyyy` and `yyyy-mm-dd`. An invalid calendar date (31/02) → `null`.
- `cellText(v: unknown): string` flattens ExcelJS values: rich text → the joined `.text`; formula → `.result`; `Date` → ISO date; otherwise `String(v ?? '')`, trimmed.
- Table `label_aliases`: `id`, `kind varchar(40)` (e.g. `SUBJECT`, `STREAM`, `CLASS`, `HEADER`), `rawNormalized varchar(200)`, `canonical varchar(200)`, `adviserId → users null` (null = global), `createdAt`. Unique `(kind, raw_normalized, adviser_id)` with **`NULLS NOT DISTINCT`**.
- `AliasService.resolve(adviserId: number, kind: string, raw: string): Promise<string | null>` checks the adviser's own alias first, then the global one. `resolveMany(adviserId, kind, raws: string[]): Promise<Map<string, string>>` does it in one query.
- Endpoints:

  - `GET/POST/DELETE /api/aliases` (`@AdviserScoped`; aliases are per adviser, **not** per year, so `ownedBy` uses `adviserId` only);
  - `GET /api/admin/aliases?kind=` and `POST /api/admin/aliases/:id/promote` (`@Roles('ADMIN')`). Promote copies the alias as a global one; it is idempotent.

- [ ] **Step 1: Write failing tests.**
  - `normalize.test.ts`:
    - `normalizeName('إِبْراهيم  بن-علي') === normalizeName('ابراهيم بن علي')`
    - `normalizeArabic('فاطمـــة') === normalizeArabic('فاطمه')`
    - `normalizeArabic('مصطفى') === 'مصطفي'`
    - `normalizeArabic('٢٠٢٦') === '2026'`
  - `parse.test.ts`:
    - `parseDecimal('12,50') === 12.5`, `parseDecimal(14) === 14`, `parseDecimal('') === null`, `Number.isNaN(parseDecimal('غ'))`
    - `parseDmyDate('05/03/2011') === '2011-03-05'`, `parseDmyDate('31/02/2011') === null`, `parseDmyDate(new Date(Date.UTC(2011,2,5))) === '2011-03-05'`
    - `cellText({ richText: [{ text: 'رياض' }, { text: 'يات' }] }) === 'رياضيات'`, `cellText({ formula: 'A1', result: 12 }) === '12'`
  - `aliases.e2e.test.ts`:
    - an adviser alias wins over a global one;
    - another adviser's alias is not used;
    - promote creates a global alias that another adviser's `resolve` finds;
    - creating the same alias twice → 409 `CONFLICT`;
    - `expectOwnerIsolation` on DELETE.
- [ ] **Step 2: Run:** FAIL. **Step 3: Implement** and generate the migration. **Step 4: Run:** PASS.
- [ ] **Step 5: Commit** `feat(imports): arabic normalisation, cell parsing, label aliases`.

---

### Task 13: Import pipeline — check every row, full report, all-or-nothing commit (1.13)

**Files:**

- Create: `packages/shared/src/imports/{types.ts,check.ts,check.test.ts}`, `apps/api/src/imports/{imports.module.ts,imports.controller.ts,imports.service.ts,registry.ts,xlsx.ts}`, `apps/api/test/imports.e2e.test.ts`, `apps/api/test/support/test-import.ts`, `apps/api/test/support/make-xlsx.ts`
- Modify: `apps/api/src/db/schema/imports.ts` (`importBatches`)

**Interfaces (shared):**

```ts
interface ImportColumn {
  key: string;
  headers: string[];
  required: boolean;
} // headers = accepted labels
interface ImportDefinition<Row> {
  kind: string;
  columns: ImportColumn[];
  rowSchema: z.ZodType<Row>;
}
interface RowIssue {
  row: number;
  column?: string;
  code: string;
  value?: string;
} // row = 1-based sheet row
interface HeaderMatch {
  rowIndex: number;
  columnIndex: Record<string, number>;
  missing: string[];
  unknown: string[];
}
interface ImportReport<Row> {
  kind: string;
  fileId: number;
  headerRow: number;
  totalRows: number;
  validRows: number;
  issues: RowIssue[];
  skippedRows: number[];
  unknownHeaders: string[];
  preview: Row[];
  canCommit: boolean;
}
```

- `locateHeader(grid: string[][], columns: ImportColumn[], scanRows = 15): HeaderMatch | null` scans the first `scanRows` rows. The best row is the one that matches the most columns, comparing `normalizeArabic(cell)` with `normalizeArabic(header)`; ties go to the earliest row. It returns `null` when the best row misses any `required` column.
- `checkRows<Row>(grid, match, def): { rows: Array<{ row: number; value: Row }>; issues: RowIssue[] }`. Rows where every mapped cell is empty are ignored (trailing rows). Zod issues are mapped to `RowIssue` with `code = issue.message || issue.code` and `column = path[0]`.

**Interfaces (API):**

- `ApiImportDefinition<Row> extends ImportDefinition<Row>`:
  - `resolve?(rows, ctx: ImportContext): Promise<RowIssue[]>`: alias and matching checks that need the database.
  - `commit(rows: Row[], ctx: ImportContext & { tx: Database }): Promise<{ committed: number }>`.
  - `ImportContext = { scope: OwnerScope; aliases: AliasService }`.
- `readGrid(buffer: Buffer): Promise<string[][]>` reads the first worksheet through ExcelJS. It resolves merged cells to the master cell's value and applies `cellText` to each cell.
- `ImportsService`:
  - `check(scope, kind, fileId): Promise<ImportReport<unknown>>`: the file must be a `SPREADSHEET` owned by the adviser (otherwise `NOT_FOUND`). When the header is not found → 400 `IMPORT_HEADER_MISMATCH` with `details.missing`.
  - `commit(scope, kind, fileId, skipRows: number[]): Promise<{ batchId: number; committed: number }>` re-reads and re-checks the file (it never trusts a previous report). If an issue remains on a row that is not in `skipRows` → 400 `IMPORT_HAS_ERRORS` with `details.issues`. Otherwise it runs, in **one transaction**, `def.commit` followed by an insert into `import_batches`.
- Table `import_batches`: `id`, `adviserId`, `schoolYearId`, `kind varchar(40)`, `fileId → files`, `committedRows int`, `skippedRows jsonb` (a list of `{ row, issues }`), `createdAt`.
- Endpoints (`@AdviserScoped`): `POST /api/imports/:kind/check` `{ fileId }` → `ImportReport`; `POST /api/imports/:kind/commit` `{ fileId, skipRows }` → `{ batchId, committed }`; `GET /api/imports?kind=` → batch history.
- Check runs synchronously in the request (files are ≤ 10 MB). Moving it to a job is deferred until load tests ask for it; that is my call, not the spec's.

Test definition `TEST_PEOPLE` (in `test/support/test-import.ts`):

- columns: `name` (headers `['الاسم واللقب']`, required), `birthDate` (`['تاريخ الميلاد']`, required), `average` (`['المعدل']`, optional);
- `rowSchema` uses `parseDmyDate` and `parseDecimal` through `z.preprocess`;
- `commit` inserts one notification per row (the side effect used to prove rollback) and throws when a row's name is `'FAIL'`.

`make-xlsx.ts`: `makeXlsx(rows: unknown[][], opts?: { merges?: string[] }): Promise<Buffer>`.

- [ ] **Step 1: Write failing tests.**
  - `check.test.ts`:
    - header found at row 5, below 4 title rows;
    - header found with the label written `'الإسم و اللقب'` (alef and spacing variant);
    - a missing required column → `null`;
    - trailing empty rows are ignored;
    - `'12,50'` parses to 12.5;
    - a bad date → an issue with `column: 'birthDate'` and `row` equal to the real sheet row number.
  - `imports.e2e.test.ts`:
    - check reports every issue at once (a file with 3 bad rows → 3 issues, `canCommit=false`);
    - commit with issues → `IMPORT_HAS_ERRORS`;
    - commit skipping exactly the bad rows → committed = valid count, and the batch lists the skipped rows;
    - a row named `'FAIL'` → 0 notifications and no batch row (rollback);
    - a merged title cell does not shift the columns;
    - a header mismatch → `IMPORT_HEADER_MISMATCH` with `missing` containing `birthDate`;
    - another adviser's `fileId` → 404;
    - a read-only year → commit gets 403.
- [ ] **Step 2: Run:** FAIL. **Step 3: Implement** and generate the migration. **Step 4: Run:** PASS.
- [ ] **Step 5: Commit** `feat(imports): check-all report and all-or-nothing commit pipeline`.

---

### Task 14: Usage counters and error tracking (1.14)

**Files:**

- Create: `packages/shared/src/telemetry.ts`, `apps/api/src/db/schema/telemetry.ts`, `apps/api/src/telemetry/{telemetry.module.ts,usage.service.ts,errors.service.ts,admin.controller.ts,client-errors.controller.ts}`, `apps/api/test/telemetry.e2e.test.ts`, `apps/web/src/app/error.tsx`
- Modify: `apps/api/src/common/app-error.filter.ts` (record 5xx), call sites in auth (`SIGN_IN`), files (`FILE_UPLOADED`), imports (`IMPORT_CHECKED`, `IMPORT_COMMITTED`), runs (`RUN_STARTED`, `RUN_SUCCEEDED`, `RUN_FAILED`)

**Interfaces:**

- Shared: `UsageEvent = { SIGN_IN, FILE_UPLOADED, IMPORT_CHECKED, IMPORT_COMMITTED, RUN_STARTED, RUN_SUCCEEDED, RUN_FAILED }`. P2 adds sign-up and setup-wizard events.
- Tables:
  - `usage_events`: `id bigserial`, `event varchar(60)`, `userId null`, `meta jsonb default '{}'`, `at`; index on `(event, at)`.
  - `error_events`: `id bigserial`, `at`, `source varchar(10)` (`'api'` or `'web'`), `route varchar(200)`, `method varchar(10)`, `status int`, `code varchar(40)`, `message text`, `stack text`, `userId null`, `requestId varchar(36)`.
- `UsageService.record(event: UsageEvent, userId?: number, meta?: Record<string, unknown>): void` is fire-and-forget; a failure is only logged and never breaks the request.
- `ErrorsService.record(e: Omit<ErrorEventRow, 'id' | 'at'>): void`. The filter calls it for status ≥ 500. The request id comes from the `x-request-id` header, otherwise `randomUUID()`, and is echoed back in the response header. **Request bodies, headers and cookies are never stored.** `message` is cut to 1,000 characters and `stack` to 8,000.
- Endpoints:
  - `GET /api/admin/usage?from=YYYY-MM-DD&to=YYYY-MM-DD` → `{ event, day, count }[]`
  - `GET /api/admin/errors?limit=50` (both `@Roles('ADMIN')`)
  - `POST /api/client-errors` `{ message, stack?, route }` (`@Roles('ADVISER','ADMIN')` + `@AllowInactive`, throttled to 10/min)
- Web `error.tsx` posts to `/api/client-errors` and shows `errorMessagesAr.UNKNOWN` with a retry button.

- [ ] **Step 1: Write failing tests:**
  - `login records SIGN_IN; admin usage endpoint returns count 1 for today`
  - `a route that throws a plain Error → 500 {code:'UNKNOWN'} and one error_events row with no request body` (use a `TestAccessController` route that throws; post a body containing `password` and assert no column contains it)
  - `client error is stored with source 'web'`
  - `adviser → /admin/usage 403`
- [ ] **Step 2: Run:** FAIL. **Step 3: Implement** and generate the migration. **Step 4: Run:** PASS. **Step 5: Commit** `feat(telemetry): usage counters and error tracking`.

---

### Task 15: Golden fixture school (1.15)

**Files:**

- Create: `packages/fixtures/{package.json,tsconfig.json,vitest.config.ts}`, `packages/fixtures/src/{index.ts,golden-school.ts,golden-school.test.ts}`

**Interfaces:**

- Package `@oriachad/fixtures` (private), with dependency `@oriachad/shared: workspace:*`.
- Exports `goldenSchool: GoldenSchool`:

```ts
interface GoldenSchool {
  schoolType: 'MIDDLE';
  schoolYearLabel: '2026/2027';
  referenceDate: '2026-12-31';
  subjects: { code: string; nameAr: string; coefficient: number }[];
  classes: { code: string; level: '3AM' | '4AM' }[]; // 3AM1, 3AM2, 4AM1, 4AM2
  students: {
    id: number;
    classCode: string;
    fullName: string;
    birthDate: string;
    sex: 'M' | 'F';
    repeating: boolean;
    leftOn: string | null;
    tag?: SpecialTag;
  }[];
  grades: { studentId: number; subject: string; term: 'T1' | 'T2' | 'T3'; mark: number }[]; // missing mark = absent row
  lastYearGrades: { studentId: number; subject: string; term: 'ANNUAL'; mark: number }[]; // 4AM only (their 3AM year)
  streams: { code: 'SCI' | 'LET'; nameAr: string }[]; // 'جذع مشترك علوم وتكنولوجيا', 'جذع مشترك آداب'
  wishes: { studentId: number; ranked: ('SCI' | 'LET')[] }[]; // 4AM only
}
type SpecialTag =
  | 'MISSING_MARK'
  | 'REPEATER'
  | 'LEAVER'
  | 'TWIN_A'
  | 'TWIN_B'
  | 'ALEF_VARIANT'
  | 'AGE_EDGE';
```

- Values:
  - **subjects** with these fixture coefficients (not official values; P3a replaces them with admin stream configs): `AR` Arabic 5, `MATH` 4, `FR` 3, `EN` 2, `PHY` 2, `SVT` 2, `HG` 2, `ISL` 2, `CIV` 1;
  - **4 classes × 15 students = 60**; **student ids run from 120 to 179**, so ids cross 127 (old bug 5). They are assigned in class order: 4AM1 = 120–134, 4AM2 = 135–149, 3AM1 = 150–164, 3AM2 = 165–179;
  - **marks** follow `mark(i, s, t) = ((i * 7 + s * 3 + t * 5) % 13) + 6` (range 6–18), where `i` is the 0-based student index, `s` the 0-based subject index and `t` the 0-based term index; the "known grades" are therefore reproducible.
- Special students:

  | Tag                | Who                | What makes them special                                                                     |
  | ------------------ | ------------------ | ------------------------------------------------------------------------------------------- |
  | `MISSING_MARK`     | id 120, 4AM1       | no `MATH` mark in T1                                                                        |
  | `REPEATER`         | id 121             | `repeating: true`                                                                           |
  | `LEAVER`           | id 140, 4AM2       | `leftOn: '2027-01-15'`; has T1 marks only                                                   |
  | `TWIN_A`, `TWIN_B` | ids 150, 151, 3AM1 | names that normalise the same, birth dates one day apart                                    |
  | `ALEF_VARIANT`     | id 170, 3AM2       | name `'إيمان'`; the grade sheet test data in P2b spells it `'ايمان'`                        |
  | `AGE_EDGE`         | id 175, 3AM2       | born `2011-12-31`: aged 15 on the reference date but 14 if computed from a date in Nov 2026 |

- Every 4AM student has 2 ranked wishes, except id 122, who has none (a missing-wish case).

- [ ] **Step 1: Write the failing test** `golden-school.test.ts`:
  - 60 students and 4 classes of 15;
  - ids are 120–179;
  - the only missing marks are `(120,'MATH','T1')` and every T2/T3 mark of the leaver (id 140);
  - every other student has 9 × 3 marks;
  - every mark is in 6..18;
  - the twins have the same `normalizeName` and different birth dates;
  - `wishes.length === 29`;
  - each tag appears exactly once (twins once each).
- [ ] **Step 2: Run** `pnpm --filter @oriachad/fixtures test`: FAIL. **Step 3: Implement** by generating the data from the formula, with the special cases applied. **Step 4: Run:** PASS.
- [ ] **Step 5: Commit** `feat(fixtures): golden fixture school for engine tests`.

---

### Task 16: Release 1 gate and document refresh

**Files:**

- Modify: `README.md` (scripts, env variables, test DB, e2e, deploy, backup), `docs/planning/Oriachad2-proposal.md` (rewrite the "Technical foundation" section to describe what P1 built: guards, scope, cookies, pipeline, run store; keep the switch-over section consistent with decisions 0.10–0.12), `docs/planning/Oriachad2-subtasks.md` (mark 1.1–1.15 done; add Phase 0 row 0.13 "sample Ministry files"; move the "real Ministry files" gate to 2.6, as in roadmap §3)

- [ ] **Step 1: Run the full gate:** `pnpm format:check && pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm test:e2e`. Expected: all green, and CI green on the pushed branch.
- [ ] **Step 2: Confirm the security set is complete.** `route-audit` passes, and `grep -rn "expectOwnerIsolation" apps/api/test` lists files, notifications, runs, aliases and imports.
- [ ] **Step 3: Update the docs** as listed above. Commit `docs: release 1 foundations complete; refresh technical foundation`.

---

## Notes for the hand-off (decisions taken in this plan — check them)

- Cookies instead of bearer tokens; a CSRF header `x-oriachad: 1`; a 30-second refresh-reuse grace.
- An id outside the scope → 404, and `NOT_OWNER` is removed.
- `PENDING`/`REJECTED` users can sign in and reach only `/auth/me`, `/auth/logout`, file upload and client errors.
- Aliases are per adviser across years, not per year.
- Import check runs synchronously; mail, notifications and scheduled work use jobs. (Analyses no longer use jobs: decision 0.14.)
- No Postgres row-level security in P1; ownership is enforced in the app and proved by tests. It can be added later.
- Fixture coefficients and marks are made up, not official.
- The Arabic error texts added here are drafts; they need a review by a native-speaking adviser.
- Brand spelling: `layout.tsx` and `page.tsx` read `أوريٌاشاد`, with a stray `ٌ`. Confirm the intended spelling before changing it.
- Hosting for staging and production is not chosen; Task 3 stops at images and tested backups.
- ~~"A run waits while a grade import for that term is in progress"~~ — dropped with the run store (decision 0.14). Grade imports commit in one transaction, so an analysis calculated on request never sees a half-imported file.
