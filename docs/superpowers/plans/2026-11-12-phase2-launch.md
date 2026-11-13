# Phase 2 — Launch Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Phase 2 launch scope (backlog 2.1–2.29): accounts and subscriptions, school profile and staff, students/classes/professors, grade imports with completeness and term lock, activity cards and year/week programs with tasks and journal, casework (catalogue, interviews, offline notes, follow-ups, groups), past schooling analysis (TCE002), help, and the launch gate.

**Architecture:** NestJS API (`apps/api`) with one module per domain; every route carries `@Public()`, `@Roles(...)` or `@AdviserScoped()` and every owned query goes through `ownedBy(table, scope)`. Shared Zod schemas, parsers and pure domain logic live in `packages/shared` so the web form and the API validate identically. Analyses follow decision 0.14: a pure calculation + `readiness()` in `packages/shared/src/domain/<analysis>/`, a plain Nest module that loads data and calls it on request, and a page with readiness → summary → details. No registry, no run queue, no stale status; past years show saved history only. Next.js (`apps/web`) renders Arabic RTL pages; print pages reuse `PrintLayout`.

**Tech Stack:** TypeScript strict, Next.js 15 / React 19 / Tailwind 3, NestJS 10, Drizzle ORM 0.38 + PostgreSQL 17, pg-boss 10, Zod 3, ExcelJS 4, Vitest 2, Playwright.

**Spec:** `docs/planning/Oriachad2-proposal.md` (Modules 1–5, 11, 12), `docs/planning/Oriachad2-subtasks.md` (tasks 2.1–2.29 and "Acceptance tests carried over"), `docs/planning/Oriachad2-phase0-decisions.md` (decisions, bugs 1–3). Roadmap: `docs/superpowers/plans/2026-11-11-oriachad2-roadmap.md`.

---

## Global Constraints

- TypeScript `strict` + `noUncheckedIndexedAccess`. No `any` in product code.
- No secret in source. Secrets come from env vars validated in `apps/api/src/config/env.ts`.
- The API never sends user-facing text. Errors are `AppError(ErrorCode.X)` → `{ code, field?, details? }`. Every new `ErrorCode` is added to `packages/shared/src/errors.ts` (with its HTTP status in the status switch) **and** to `packages/shared/src/messages.ar.ts` in the same commit; the `Record<ErrorCode, string>` type fails the build otherwise.
- Every schema change: edit `apps/api/src/db/schema/*.ts`, export it from `schema/index.ts`, run `pnpm --filter @oriachad/api db:generate`, commit the generated SQL in `apps/api/src/db/migrations`. Every task that touches a schema has this as an explicit step.
- Common columns: spread the `timestamps` helper from `schema/core.ts` (move it to `schema/columns.ts` in Task 1 so other schema files can import it).
- Records with history (students, enrollments, classes, cards, tasks, interviews, follow-ups, groups) are archived (`archivedAt`), never hard-deleted. No `DELETE` route on them; use `POST /:id/archive`.
- Sensitive data (`students.healthNotes`, `specialNeeds`, `isOrphan`, `interviews.confidentialNotes`) is purged one school year after the student **leaves** (Decision 0.6). "Leaves" = `students.leftOn` (set by remove/transfer).
- Arabic RTL: logical Tailwind utilities only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`).
- Ownership: an adviser reads/writes only rows where `adviserId = scope.adviserId` (and `schoolYearId = scope.yearId` on year-scoped tables), via `ownedBy()`. Out-of-scope ids answer **404 `NOT_FOUND`**. Every new owned resource gets an `expectOwnerIsolation()` test (`apps/api/test/support/isolation.ts`).
- Past years: the existing `AuthGuard` already rejects writes to a non-current year with **403 `YEAR_READ_ONLY`** (header `x-school-year`). Do not add another guard. The only exception is `@AllowPreviousYear()` (Task 4).
- Lapsed subscription: adviser writes answer **403 `SUBSCRIPTION_EXPIRED`** (existing code). Reads stay open.
- "Today" is `todayInAlgiers()` from `packages/shared/src/time.ts`; never `new Date()` date math in UTC.
- Weekdays everywhere use the shared `SchoolDay` type (Task 7): `0 = Sunday … 4 = Thursday`; periods `1..8`. Weeks are **school weeks** numbered from the week containing `schoolYears.startsOn` (Task 7 `schoolWeekOf()`).
- New routes are covered automatically by `apps/api/test/route-audit.test.ts`; run it in every task's verify step.
- Commit after every task with a Conventional Commit message whose body ends with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

### Commands

- API tests: `pnpm --filter @oriachad/api test <path>`
- Shared tests: `pnpm --filter @oriachad/shared test <path>`
- Web unit tests (added in Task 22): `pnpm --filter @oriachad/web test <path>`
- Migration: `pnpm --filter @oriachad/api db:generate`
- Full check before each commit: `pnpm --filter @oriachad/api test test/route-audit.test.ts && pnpm typecheck && pnpm lint`

### Release 1 pieces this plan builds on (exact names)

| Piece             | Where                                                    | Signature                                                                                                                                                                                                                       |
| ----------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----------------------------------------- | -------------------------------------- | --- | ----------------------------------------- | ----------- | ------ | ---- | --------- | ---------------------------------------- |
| Owner scope       | `apps/api/src/access/scope.ts`                           | `OwnerScope { adviserId; yearId; readOnly }`, `ownedBy(table, scope)`                                                                                                                                                           |
| Access decorators | `apps/api/src/access/decorators.ts`                      | `@Public()`, `@Roles(...)`, `@AdviserScoped()`, `@AllowInactive()`, `@CurrentUser()`, `@Scope()`                                                                                                                                |
| Year resolution   | `apps/api/src/access/school-year.service.ts`             | `currentYearId()`, `resolveRequestedYear(header)`, `invalidate()`                                                                                                                                                               |
| Files             | `apps/api/src/files/files.service.ts`                    | `save(owner: AuthPrincipal, kind: FileKind, upload: { buffer; originalName }): Promise<StoredFile>`; route `POST /api/files?kind=ATTESTATION                                                                                    | IMAGE  | SPREADSHEET                               | ATTACHMENT` (allows inactive accounts) |
| Imports           | `apps/api/src/imports/registry.ts`, `imports.service.ts` | `ImportRegistry.register(def: ApiImportDefinition)`, `ApiImportDefinition { kind, columns, rowSchema, resolve?, commit }`; routes `POST /api/imports/:kind/check {fileId}`, `POST /api/imports/:kind/commit {fileId, skipRows}` |
| Header detection  | `packages/shared/src/imports/check.ts`                   | `locateHeader(grid, columns, scanRows = 15)`, `checkRows()`                                                                                                                                                                     |
| Parsing           | `packages/shared/src/text/`                              | `normalizeArabic(s)`, `normalizeName(s)`, `parseDecimal(v)` (accepts `"14,75"`), `parseDmyDate(v)`, `cellText(v)`                                                                                                               |
| Aliases           | `apps/api/src/aliases/aliases.service.ts`                | `resolve(adviserId, kind, raw)`, `resolveMany(adviserId, kind, raws)`                                                                                                                                                           |
| Runs (removed)    | `apps/api/src/runs/`                                     | **Removed in Task 0 (backlog 2.0, decision 0.14).** Do not build on `AnalysisRegistry`, `RunContext` or `markStale`; analyses are plain modules (see Task 24). |
| Jobs              | `apps/api/src/jobs/jobs.service.ts`                      | `register<T>(queue, handler)`, `enqueue<T>(queue, data, opts)`                                                                                                                                                                  |
| Notifications     | `apps/api/src/notifications/notifications.service.ts`    | `notify(userId, kind, payload?, tx?)`                                                                                                                                                                                           |
| Mail              | `apps/api/src/mail/`                                     | `MailService.send(msg: MailMessage)`; templates are functions in `templates.ar.ts` returning `MailMessage`                                                                                                                      |
| Audit             | `apps/api/src/db/schema/core.ts`                         | `auditLog { actorUserId, action, targetType, targetId, meta, at }`                                                                                                                                                              |
| Domain enums      | `packages/shared/src/domain/enums.ts`                    | `SchoolType` (`PRIMARY                                                                                                                                                                                                          | MIDDLE | SECONDARY`), `AccountStatus`, `Term` (`T1 | T2                                     | T3  | ANNUAL`), `Level`, `TaskStatus` (`PLANNED | IN_PROGRESS | PAUSED | DONE | CANCELLED | NOT_COMPLETED`), `FileKind` |
| Test helpers      | `apps/api/test/support/`                                 | `createTestApp()`, `createUser(db, overrides)`, `createEstablishment(db)`, `createCurrentYear(t) → { currentId, pastId }`, `loginAgent(t, email, password)`, `expectOwnerIsolation(t, spec)`, `makeXlsx(rows, opts)`            |
| Golden school     | `packages/fixtures/src/golden-school.ts`                 | `goldenSchool` (MIDDLE, 4 classes, 60 students incl. `TWIN_A`/`TWIN_B`/`ALEF_VARIANT`/`LEAVER`, `grades`, `lastYearGrades`)                                                                                                     |

---

## Review Focus

1. **Ministry file variance.** Title rows above the header, blank rows, comma decimals (`"14,75"` → `14.75`), dates as `dd/mm/yyyy` strings or Excel serials, columns in any order. Header detection must use `locateHeader()`, never a fixed row. _Tests:_ Task 6 (`students import tolerates title rows and serial dates`), Task 9 (`grade import keeps 14,75 exactly`).
2. **Twins and near-duplicate names.** Same normalized name, different birth dates → two students; twins (same birth date, spelling variant) → never auto-merged, adviser confirms, choice remembered for that year only. _Tests:_ Task 9 (`TWIN_A and TWIN_B are matched separately`, `confirmed match is reused in the same year and not the next`).
3. **Offline resend.** A note saved offline and sent twice (retry, double click, two tabs) creates one interview. _Test:_ Task 22 (`replaying clientSubmissionId returns the first interview with 200`).
4. **Term unlock.** Unlocking a term changes nothing outside the lock itself (other terms, other advisers untouched). Saved results and drafts compare their date with the grades' last change instead of being marked stale (decision 0.14). _Test:_ Task 10 (`locking T1 blocks grid edits and imports`).
5. **Card update vs. work in progress.** A new reference version notifies advisers whose copy differs; reset-to-reference refuses when any task from that card has started and never touches adviser-created cards. _Tests:_ Task 14 (`publishing v2 updates unmodified copies and notifies modified ones`, `own cards untouched by reset`), Task 15 (`reset-to-reference refused when a task is IN_PROGRESS`).

---

## File Structure

```
apps/api/src/
  access/
    decorators.ts               (mod: @AllowPreviousYear, @AllowWhenExpired)
    auth.guard.ts               (mod: previous-year exception, subscription check)
    school-year.service.ts      (mod: previousYearId())
  db/schema/
    columns.ts                  (new: timestamps helper, moved from core.ts)
    core.ts                     (mod: users.attestationFileId)
    subscriptions.ts            (new: subscriptions)
    profile.ts                  (new: school_profiles, staff_members)
    students.ts                 (new: classes, students, enrollments)
    professors.ts               (new: professors, professor_years, professor_assignments)
    grades.ts                   (new: subjects, grades, grade_matches, term_locks)
    cards.ts                    (new: reference_cards, reference_card_steps, technical_cards, technical_card_steps)
    programs.ts                 (new: program_items, task_step_snapshots, week_slots)
    journal.ts                  (new: journal_entries)
    casework.ts                 (new: diagnoses, adviser_supports, interviews, follow_ups, guidance_groups, guidance_group_members)
    help.ts                     (new: help_articles)
  auth/                         (mod: sign-up, attestation, status, establishments lookup)
  admin/                        (new: members, reference cards, school years, diagnoses, help admin)
  subscriptions/                (new: service, expiry job)
  profile/                      (new)
  students/                     (new: students + classes + student import + purge job)
  professors/                   (new: professors + import)
  grades/                       (new: grades + import + matches + lock)
  cards/                        (new: adviser technical cards)
  programs/                     (new: year program, tasks, week program)
  journal/                      (new)
  dashboard/                    (new)
  casework/                     (new: diagnoses, interviews, follow-ups, groups)
  analyses/past-schooling/      (new: plain module, calculated on request)
  help/                         (new)

packages/shared/src/
  schemas/      auth.ts (mod), subscriptions.ts, profile.ts, students.ts, classes.ts, professors.ts,
                grades.ts, cards.ts, programs.ts, journal.ts, casework.ts, help.ts, school-years.ts
  domain/       calendar.ts (SchoolDay, schoolWeekOf, addSchoolDays), grades.ts (completeness),
                cards.ts (step dependency check), casework.ts (interview numbering), past-schooling/ (pure calculation + readiness)
  imports/      students.ts, professors.ts, grades.ts (column definitions + row schemas)
  calendar/     ics.ts
  errors.ts, messages.ar.ts (mod)

apps/web/src/
  app/signup/page.tsx, app/pending/page.tsx (mod)
  app/(app)/profile, classes, students, professors, grades, cards, program/year, program/week,
           journal, casework/{interviews,follow-ups,groups}, help        (pages)
  app/(app)/admin/{members,cards,school-years,diagnoses,help}           (admin pages)
  components/help/HelpButton.tsx, components/shell/AboutDialog.tsx
  lib/offline-casework.ts
```

### Task order and dependencies

The order below fixes the original plan's forward references (purge, journal and dashboard used to come before the casework tables they read):

| #   | Task                                         | Backlog    | Needs               |
| --- | -------------------------------------------- | ---------- | ------------------- |
| 0   | Remove the run store (decision 0.14)         | 2.0        | —                   |
| 1   | Sign-up, attestation, status page            | 2.1        | —                   |
| 2   | Admin members queue                          | 2.2        | 1                   |
| 3   | Subscriptions and lapse rule                 | 2.3        | 2                   |
| 4   | School years admin + previous-year exception | 2.4        | —                   |
| 5   | School profile and staff                     | 2.5        | —                   |
| 6   | Classes, students, student import            | 2.6        | 4                   |
| 7   | Class page, break slots, calendar helpers    | 2.7        | 6                   |
| 8   | Professors                                   | 2.8        | 6                   |
| 9   | Grade import and grid                        | 2.9        | 6, 8                |
| 10  | Completeness board and term lock             | 2.10       | 9                   |
| 11  | Reference cards (admin)                      | 2.12       | —                   |
| 12  | Diagnosis catalogue and supports             | 2.21       | —                   |
| 13  | Interviews                                   | 2.22       | 6, 12               |
| 14  | Adviser cards, version notice, reset         | 2.13, 2.14 | 2, 11               |
| 15  | Year program                                 | 2.15       | 4, 14               |
| 16  | Tasks                                        | 2.16       | 15                  |
| 17  | Week program and ICS                         | 2.17       | 7, 15               |
| 18  | Follow-ups                                   | 2.24       | 13                  |
| 19  | Guidance groups                              | 2.25       | 13                  |
| 20  | Journal and official reports                 | 2.18       | 13, 16              |
| 21  | Sensitive-data purge                         | 2.11       | 6, 13               |
| 22  | Offline interview notes                      | 2.23       | 13                  |
| 23  | Today home and setup wizard                  | 2.19, 2.20 | 5–9, 13, 15, 16, 18 |
| 24  | Past schooling, conditions → diagnoses       | 2.26       | 4, 8, 9, 12, 13, 19 |
| 25  | Help, contextual "?", About                  | 2.28       | all screens         |
| 26  | Pilot dry-run test and launch checklist      | 2.27, 2.29 | all                 |

---

## Tasks

### Task 0: Remove the Run Store (2.0, decision 0.14)

Added 2026-11-13. Analyses become plain feature modules (pure calculation in `shared` + service + page), so the phase-1 run engine goes before anything builds on it. The job queue stays.

**Files:**

- Delete: `apps/api/src/runs/` (registry, controller, module, service), `apps/api/test/runs.e2e.test.ts`, `apps/api/test/support/test-analyses.ts`
- Modify: `apps/api/src/app.module.ts` (drop `RunsModule`), `apps/api/src/grades/grades.module.ts` and `lock.service.ts` (drop `markStale`; `POST /api/grades/unlock` returns `204`), `apps/api/test/grades-lock.e2e.test.ts` (drop the stale test), `apps/api/test/support/app.ts` if it registers test analyses
- Modify: `packages/shared` — remove `RunStatus`, `RunWarning` and run schemas if unused elsewhere; in `StepType` rename `RUN_ANALYSIS` → `OPEN_ANALYSIS` and add `CHECK`; replace the step's free-text `target` with a typed target list (`stepTargetSchema`) used by the card editor
- Schema: drop the `runs` table, `db:generate`; migrate any `reference_card_steps.kind = 'RUN_ANALYSIS'` rows to `OPEN_ANALYSIS`

- [x] **Step 1:** Delete and modify the files above; fix the compile errors they reveal.
- [x] **Step 2:** `db:generate`; check the SQL drops only `runs` and renames the step kind.
- [ ] **Step 3: Verify** — full typecheck, unit and e2e tests, `route-audit.test.ts` → PASS. _(Step-target unit tests pass; full suite not yet confirmed.)_
- [x] **Step 4: Commit** — `refactor(analyses): remove the run store; analyses become plain modules` (`f33259a`). Note: the step kinds are `MANUAL`, `SCREEN_LINK`, `DOWNLOAD`, `OPEN_ANALYSIS`, `CHECK`, `LESSON_PLAN`; check targets come from `StepCheck` (`grades.complete`). The `runs` drop landed in migration `0016_mean_skin.sql`, committed with `fa8f982`.

---

### Task 1: Sign-up, Attestation Upload & Status Page (2.1)

**Files:**

- Create: `apps/api/src/db/schema/columns.ts`, `apps/api/src/auth/signup.service.ts`, `apps/api/src/auth/establishments.controller.ts`, `apps/api/test/signup.e2e.test.ts`, `apps/web/src/app/signup/page.tsx`
- Modify: `apps/api/src/db/schema/core.ts` (move `timestamps` to `columns.ts`; replace `attestationPath` with `attestationFileId`), `apps/api/src/auth/auth.controller.ts`, `apps/api/src/auth/auth.module.ts`, `apps/api/src/mail/templates.ar.ts`, `apps/api/src/db/seed.ts`
- Modify: `packages/shared/src/schemas/auth.ts`, `packages/shared/src/errors.ts`, `packages/shared/src/messages.ar.ts`, `apps/web/src/app/pending/page.tsx`

**Interfaces:**

- Consumes: existing `signupSchema` (`fullName, phone, email, password, establishmentId, schoolType`), `FilesService.save`, `POST /api/files?kind=ATTESTATION` (already `@AllowInactive`), login (already lets `PENDING`/`REJECTED` sign in).
- Produces:

  - `GET /api/establishments/wilayas` → `string[]`; `GET /api/establishments/communes?wilaya=` → `string[]`; `GET /api/establishments?wilaya=&commune=&schoolType=` → `{ id, name, schoolType }[]`. All `@Public()`, sorted with `localeCompare(…, 'ar')`.
  - `POST /api/auth/sign-up` (`@Public`, rate-limited like login) body `signupSchema` → 201 `SessionInfo`, sets the same cookies as login; user `status = PENDING`, `schoolType` must equal the establishment's (`VALIDATION`, field `schoolType` otherwise); duplicate email → 409 `EMAIL_TAKEN`.
  - `PUT /api/auth/attestation` (`@Roles(ADVISER)`, `@AllowInactive`) body `{ fileId }` → 204; file must be the caller's own `ATTESTATION` file (404 otherwise); allowed while `PENDING` or `REJECTED`; a `REJECTED` user who uploads goes back to `PENDING` and `rejectionReason` is cleared.
  - `GET /api/auth/status` (`@Roles(ADVISER)`, `@AllowInactive`) → `AccountStatusView { status: AccountStatus; rejectionReason: string | null; establishmentName: string; hasAttestation: boolean }`.
  - Mail templates `signupReceivedMail(to, fullName)` (subject `تم استلام طلب التسجيل`), `accountActivatedMail(to)` (subject `تم تفعيل حسابك`), `accountRejectedMail(to, reason)` (subject `تعذّر قبول طلب التسجيل`). Task 2 uses the last two.
  - New `ErrorCode.EMAIL_TAKEN` (409).

- [ ] **Step 1: Write the failing tests** in `apps/api/test/signup.e2e.test.ts`

  - `sign-up creates a PENDING adviser and mails تم استلام طلب التسجيل` — POST valid body → 201, `body.user.status === 'PENDING'`, outbox has one message with that subject.
  - `sign-up rejects a school type that differs from the establishment` → 400 `VALIDATION`, `field === 'schoolType'`.
  - `sign-up with an existing email answers 409 EMAIL_TAKEN`.
  - `pending adviser uploads attestation and status shows it` — upload `test/fixtures/tiny.pdf` with `kind=ATTESTATION`, `PUT /api/auth/attestation` → 204, `GET /api/auth/status` → `{ status: 'PENDING', hasAttestation: true, establishmentName: 'ثانوية الاختبار' }`.
  - `rejected adviser who re-uploads goes back to PENDING with reason cleared`.
  - `attestation of another user answers 404`.
  - `pending adviser gets ACCOUNT_NOT_ACTIVE on adviser routes` — `GET /api/imports` → 403 `ACCOUNT_NOT_ACTIVE`.
  - `establishment cascade lists wilaya → commune → establishments`.

- [ ] **Step 2: Run to verify they fail**
      Run: `pnpm --filter @oriachad/api test test/signup.e2e.test.ts` — Expected: FAIL (404 on `/api/auth/sign-up`).

- [ ] **Step 3: Schema change** — move `timestamps` to `schema/columns.ts` (re-import in `core.ts`); in `users` replace `attestationPath: text` with `attestationFileId: integer('attestation_file_id').references(() => files.id)`. Run `pnpm --filter @oriachad/api db:generate`; check the SQL drops `attestation_path` and adds `attestation_file_id`.

- [ ] **Step 4: Implement** `SignupService.signUp(input: SignupInput): Promise<SessionInfo>` (argon2 hash as in `createUser`, mail after insert, then reuse `AuthService`'s session issuing), `SignupService.attachAttestation(principal, fileId): Promise<void>`, `SignupService.status(userId): Promise<AccountStatusView>`, and `EstablishmentsController`. Add `AccountStatusView` to `packages/shared/src/schemas/auth.ts`. Add three seeded wilayas with communes and establishments to `seed.ts`.

- [ ] **Step 5: Web** — `app/signup/page.tsx`: three chained `<select>` (wilaya → commune → establishment), the identity fields validated client-side with `signupSchema`, then an attestation upload step after the account is created. `app/pending/page.tsx`: fetch `/api/auth/status`, show establishment name, `rejectionReason` when `REJECTED`, and the upload control when `!hasAttestation || status === 'REJECTED'`.

- [ ] **Step 6: Verify** — `pnpm --filter @oriachad/api test test/signup.e2e.test.ts test/auth.e2e.test.ts` and the full check. Expected: PASS.

- [ ] **Step 7: Commit** — `feat(auth): sign-up cascade, attestation upload and account status page`.

---

### Task 2: Admin Members Queue (2.2)

**Files:**

- Create: `apps/api/src/admin/admin.module.ts`, `apps/api/src/admin/members.controller.ts`, `apps/api/src/admin/members.service.ts`, `apps/api/test/admin-members.e2e.test.ts`, `apps/web/src/app/(app)/admin/members/page.tsx`
- Modify: `apps/api/src/app.module.ts`, `packages/shared/src/schemas/admin.ts` (new file), `packages/shared/src/index.ts`, `packages/shared/src/menu.ts` (admin entry)

**Interfaces:**

- Consumes: Task 1 mail templates; `auditLog`; `NotificationsService.notify`.
- Produces:

  - `GET /api/admin/members?status=PENDING&wilaya=&schoolType=&page=&pageSize=` (`@Roles(ADMIN)`) → `{ items: MemberRow[]; total }`, `MemberRow { id, fullName, email, phone, schoolType, establishmentName, wilaya, status, createdAt, attestationFileId: number | null }`. Admin can already download any file through `GET /api/files/:id` (check `FilesService` allows ADMIN; add it if not, with a test).
  - `POST /api/admin/members/activate` body `{ userIds: number[] }` (1..100) → `{ activated: number }`. Only `PENDING` users change; each gets an `auditLog` row `action = 'MEMBER_ACTIVATED'`, `targetType = 'user'`, the activation mail, and the `MemberActivated` event that Task 14 listens to (`EventEmitter2` event `'member.activated'` with `{ userId }`, emitted after the transaction commits).
  - `POST /api/admin/members/:id/reject` body `{ reason: string (3..500) }` → 204; `status = REJECTED`, `rejectionReason` saved, audit `MEMBER_REJECTED`, rejection mail.
  - `POST /api/admin/members/:id/suspend` and `/reinstate` → 204, audit `MEMBER_SUSPENDED` / `MEMBER_REINSTATED`.

- [ ] **Step 1: Write the failing tests** in `admin-members.e2e.test.ts`
  - `adviser gets 403 FORBIDDEN on the members queue`.
  - `admin lists pending members filtered by wilaya`.
  - `bulk activation activates only PENDING users and writes one audit row each` — 2 pending + 1 rejected in `userIds` → `{ activated: 2 }`, 2 `MEMBER_ACTIVATED` rows, 2 mails `تم تفعيل حسابك`.
  - `reject saves the reason, audits and mails`.
  - `activated user can call adviser routes` (was 403 `ACCOUNT_NOT_ACTIVE`).
  - `suspended user cannot sign in` (existing login rule).
- [ ] **Step 2: Run to verify they fail** — `pnpm --filter @oriachad/api test test/admin-members.e2e.test.ts` → FAIL (404).
- [ ] **Step 3: Implement** `MembersService.list(filter)`, `activate(actor, userIds)`, `reject(actor, id, reason)`, `suspend/reinstate(actor, id)`. Add `@nestjs/event-emitter` (`EventEmitterModule.forRoot()` in `AppModule`) if it is not already a dependency.
- [ ] **Step 4: Web** — `admin/members/page.tsx`: table with status filter tabs, row checkboxes + "تفعيل المحدد", attestation preview in a dialog (`<iframe>` for PDF, `<img>` for images, from `/api/files/:id`), reject dialog with required reason.
- [ ] **Step 5: Verify** — run the test file + full check → PASS.
- [ ] **Step 6: Commit** — `feat(admin): members queue with bulk activation, rejection and audit log`.

---

### Task 3: Subscriptions, 15-Day Reminder & Lapse Rule (2.3)

**Files:**

- Create: `apps/api/src/db/schema/subscriptions.ts`, `apps/api/src/subscriptions/subscriptions.module.ts`, `subscriptions.service.ts`, `subscriptions.controller.ts`, `expiry.job.ts`, `apps/api/test/subscriptions.e2e.test.ts`
- Modify: `apps/api/src/access/auth.guard.ts`, `apps/api/src/access/decorators.ts`, `apps/api/src/jobs/jobs.service.ts`, `apps/api/src/auth/auth.service.ts` (`me()` returns subscription), `apps/api/src/app.module.ts`, `packages/shared/src/schemas/subscriptions.ts`, `apps/web/src/components/shell/AppShell.tsx`

**Interfaces:**

- Consumes: Task 2 `'member.activated'` event.
- Produces:

  - Table `subscriptions { id, userId → users, plan: 'TRIAL' | 'ANNUAL', startsOn: date, endsOn: date, reminderSentAt: timestamptz null, timestamps }`. One row per period; the user's subscription is the row with the latest `endsOn`.
  - On `'member.activated'`: insert a `TRIAL` row ending on the current school year's `endsOn` (decision: the first year is free until the year ends; change here if the business decides otherwise).
  - `SubscriptionsService.statusOf(userId, today = todayInAlgiers()): Promise<SubscriptionView>` where `SubscriptionView { plan; endsOn; state: 'ACTIVE' | 'EXPIRING' | 'EXPIRED'; daysLeft: number }`. `EXPIRING` when `0 ≤ daysLeft ≤ 15`; `EXPIRED` when `today > endsOn` or no row.
  - `SessionInfo.subscription: SubscriptionView | null` (null for admins), so the web shows it on the profile and as a banner.
  - `POST /api/admin/subscriptions` (`@Roles(ADMIN)`) body `{ userId, plan, startsOn, endsOn }` → 201; audit `SUBSCRIPTION_GRANTED`.
  - **Lapse rule in `AuthGuard`** (not a separate global guard, so it runs after the principal is known): on `@AdviserScoped` routes with a non-read method, if `statusOf(user).state === 'EXPIRED'` and the handler lacks `@AllowWhenExpired()`, throw `SUBSCRIPTION_EXPIRED` (403). Auth, files, notifications and telemetry routes are `@Roles`/`@Public`, so they are never blocked. Cache the state per user for 60 s.
  - `JobsService.schedule(queue: string, cron: string, data?: object): Promise<void>` — wraps `boss.createQueue` + `boss.schedule(queue, cron, data, { tz: 'Africa/Algiers' })`; no-op when `boss` is null (tests).
  - Job `subscriptions.remind` scheduled `'0 7 * * *'`: for each subscription with `EXPIRING` state and `reminderSentAt is null`, notify (`kind: 'SUBSCRIPTION_EXPIRING'`, payload `{ endsOn, daysLeft }`), mail `subscriptionExpiringMail(to, endsOn)`, set `reminderSentAt`. Exposed as `ExpiryJob.runOnce(today: string): Promise<number>` so tests call it directly.

- [ ] **Step 1: Write the failing tests** in `subscriptions.e2e.test.ts`
  - `activation grants a trial ending with the school year` (call activate through the admin route).
  - `expired adviser gets 403 SUBSCRIPTION_EXPIRED on writes and 200 on reads` — set `endsOn` to yesterday; `POST /api/imports/X/check` → 403 `SUBSCRIPTION_EXPIRED`; `GET /api/imports` → 200.
  - `expired adviser can still sign out, refresh and mark notifications read` — `POST /api/auth/logout` → 204, etc.
  - `reminder runs once, 15 days before` — `ExpiryJob.runOnce(endsOn − 15 days)` → 1, again → 0; `runOnce(endsOn − 16 days)` → 0.
  - `me() exposes subscription state and daysLeft`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — add `subscriptions.ts`, export, `db:generate`.
- [ ] **Step 4: Implement** the service, job, guard check, decorator `AllowWhenExpired()`, and `JobsService.schedule`.
- [ ] **Step 5: Web** — `AppShell`: amber banner when `EXPIRING` (`ينتهي اشتراكك بعد {daysLeft} يومًا`), red read-only banner when `EXPIRED`; the web maps `SUBSCRIPTION_EXPIRED` already.
- [ ] **Step 6: Verify** — test file + `test/access.e2e.test.ts` + full check → PASS.
- [ ] **Step 7: Commit** — `feat(subscriptions): trial on activation, 15-day reminder and read-only on lapse`.

---

### Task 4: School Years Admin & Previous-Year Exception (2.4)

Past-year read-only and the automatic switch of the current year **already exist** (`AuthGuard` + `SchoolYearService.resolveRequestedYear`). This task adds only the admin screens and the one exception TCE002 needs.

**Files:**

- Create: `apps/api/src/admin/school-years.controller.ts`, `apps/api/src/admin/school-years.service.ts`, `apps/api/test/school-years-admin.e2e.test.ts`, `packages/shared/src/schemas/school-years.ts`, `apps/web/src/app/(app)/admin/school-years/page.tsx`
- Modify: `apps/api/src/access/decorators.ts`, `apps/api/src/access/auth.guard.ts`, `apps/api/src/access/scope.ts`, `apps/api/src/access/school-year.service.ts`, `apps/api/src/imports/imports.controller.ts`, `apps/api/src/imports/imports.service.ts`, `apps/api/src/imports/registry.ts`

**Interfaces:**

- Consumes: `schoolYears`, `terms`, `holidays` (already in `core.ts`).
- Produces:

  - `schoolYearInputSchema` = `{ label: /^\d{4}\/\d{4}$/, startsOn, endsOn, terms: [{ term: 'T1'|'T2'|'T3', startsOn, endsOn, examStartsOn?, examEndsOn? }] (exactly 3), holidays: [{ label, startsOn, endsOn }] }`. Refinements: terms ordered and inside the year, exams inside their term, holidays inside the year → `VALIDATION` with `field`.
  - `POST /api/admin/school-years` → 201 `{ id }` (unpublished); `PUT /api/admin/school-years/:id` (replaces terms/holidays in one transaction); `POST /api/admin/school-years/:id/publish` → 204 and calls `SchoolYearService.invalidate()`. All `@Roles(ADMIN)`, audited `SCHOOL_YEAR_*`.
  - `GET /api/school-years/:id/calendar` (`@Roles(ADVISER, ADMIN)`) → `{ terms, holidays }` (used by Tasks 7, 15, 17).
  - `SchoolYearService.previousYearId(): Promise<number | null>` — the published year with the greatest `endsOn` before the current year's `startsOn`.
  - `OwnerScope.isPreviousYear: boolean`.
  - `@AllowPreviousYear()` decorator. In `AuthGuard`, a write to a read-only year is allowed only when the handler has this decorator **and** the requested year is `previousYearId()`; `scope.readOnly` stays `true`, `scope.isPreviousYear` becomes `true`.
  - `ApiImportDefinition.allowPreviousYear?: boolean`. `ImportsController.check/commit` get `@AllowPreviousYear()`; `ImportsService` throws `YEAR_READ_ONLY` when `scope.readOnly && !(scope.isPreviousYear && def.allowPreviousYear)`. Only the grade import (Task 9) sets it.

- [ ] **Step 1: Write the failing tests** in `school-years-admin.e2e.test.ts`
  - `admin creates, edits and publishes a year with 3 terms and holidays`.
  - `term outside the year is rejected with field terms.1.endsOn`.
  - `adviser cannot reach admin school-year routes` → 403.
  - `writes to the previous year are refused except on @AllowPreviousYear routes` — register a test import def with `allowPreviousYear: true` (pattern of `test/support/test-import.ts`): commit with `x-school-year: pastId` → 200; the existing `TEST_PEOPLE` def → 403 `YEAR_READ_ONLY`.
  - `a year two years back stays read-only even on @AllowPreviousYear routes`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement** service, controller, decorator, guard branch, `previousYearId()`, import flag.
- [ ] **Step 4: Web** — `admin/school-years/page.tsx`: list of years, form with the three terms (dates + exam dates) and a holidays table, publish button with confirm.
- [ ] **Step 5: Verify** — test file + `test/access.e2e.test.ts test/imports.e2e.test.ts` + full check → PASS.
- [ ] **Step 6: Commit** — `feat(school-years): admin publishing of terms, exams and holidays; previous-year import exception`.

---

### Task 5: School Profile & Staff per Year (2.5)

**Files:**

- Create: `apps/api/src/db/schema/profile.ts`, `apps/api/src/profile/profile.module.ts`, `profile.controller.ts`, `profile.service.ts`, `apps/api/test/profile.e2e.test.ts`, `packages/shared/src/schemas/profile.ts`, `apps/web/src/app/(app)/profile/page.tsx`
- Modify: `apps/api/src/app.module.ts`, `apps/web/src/components/print/PrintLayout.tsx`, `packages/shared/src/print.ts`

**Interfaces:**

- Produces:

  - `school_profiles { id, adviserId (unique), regime: 'EXTERNAT' | 'DEMI_PENSION' | 'INTERNAT', phone, email, address, logoFileId → files null, stampFileId → files null, timestamps }` — not year-scoped.
  - `staff_members { id, adviserId, schoolYearId, role: 'DIRECTOR' | 'DEPUTY_DIRECTOR' | 'SUPERVISOR_GENERAL' | 'SUPERVISOR' | 'OTHER', fullName, phone null, email null, archivedAt null, timestamps }` — year-scoped.
  - `GET /api/profile` → `ProfileView` (incl. establishment name/wilaya from `users`), `PUT /api/profile` body `profileInputSchema`; logo/stamp ids must be the adviser's own `IMAGE` files (404 otherwise).
  - `GET /api/staff`, `POST /api/staff`, `PATCH /api/staff/:id`, `POST /api/staff/:id/archive`; `POST /api/staff/copy-from-previous` copies last year's non-archived staff into the current year (skips if any staff already exists → 409 `CONFLICT`).
  - `GET /api/profile/print-header` → `PrintHeader` (existing type in `packages/shared/src/print.ts`, extended with `logoUrl`, `stampUrl`, `directorName`); `PrintLayout` fetches it instead of placeholders.

- [ ] **Step 1: Write the failing tests** in `profile.e2e.test.ts`
  - `adviser saves profile with logo and stamp`; `logo belonging to another adviser answers 404`.
  - `staff is per year` — add director in current year; `GET /api/staff` with `x-school-year: pastId` → `[]`.
  - `copy-from-previous copies last year's staff once` (second call → 409).
  - `print header carries director name and logo url`.
  - `expectOwnerIsolation` on `PATCH /api/staff/:id`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `profile.ts`, export, `db:generate`.
- [ ] **Step 4: Implement** service + controller.
- [ ] **Step 5: Web** — `profile/page.tsx`: contact form, regime select, logo/stamp upload with preview, staff table with add/edit/archive and "نسخ من السنة الماضية"; subscription card from `SessionInfo.subscription`.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(profile): school profile, logo and stamp, staff per year, print header`.

---

### Task 6: Classes, Students & Student Import (2.6)

Students are adviser-owned identities that live across years; the class a student is in is a **per-year enrollment**. This replaces the earlier `students.currentClassId` / `student_history` idea.

**Files:**

- Create: `apps/api/src/db/schema/students.ts`, `apps/api/src/students/students.module.ts`, `students.controller.ts`, `students.service.ts`, `classes.service.ts`, `student-import.def.ts`, `apps/api/test/students.e2e.test.ts`
- Create: `packages/shared/src/imports/students.ts`, `packages/shared/src/imports/students.test.ts`, `packages/shared/src/schemas/students.ts`, `packages/shared/src/domain/classes.ts`, `packages/shared/src/domain/classes.test.ts`
- Create: `apps/web/src/app/(app)/students/page.tsx`, `apps/web/src/app/(app)/students/[id]/page.tsx`
- Modify: `apps/api/src/app.module.ts`, `packages/shared/src/errors.ts`, `packages/shared/src/messages.ar.ts`

**Interfaces:**

- Produces (schema):
  - `classes { id, adviserId, schoolYearId, code varchar(20) /* "1AS3", "4AM2" */, level (Level), stream varchar(20) null, headTeacherProfessorId int null, breakSlots jsonb SchoolSlot[] default [], archivedAt null, timestamps }`, unique `(adviserId, schoolYearId, code)`.
  - `students { id, adviserId, matricule varchar(30) null, fullName, normalizedName, birthDate date, sex 'M'|'F', specialNeeds text null, healthNotes text null, isOrphan boolean null, status 'ACTIVE'|'TRANSFERRED'|'REMOVED', leftOn date null, sensitivePurgedAt timestamptz null, timestamps }`, unique `(adviserId, matricule)` where matricule not null; index `(adviserId, normalizedName, birthDate)`.
  - `enrollments { id, studentId, schoolYearId, classId, repeating boolean, timestamps }`, unique `(studentId, schoolYearId)`.
- Produces (shared):
  - `parseClassCode(raw: string): { code: string; level: Level; stream: string | null } | null` in `domain/classes.ts` — accepts Ministry labels (`"1 ج م ع ت 3"`, `"أولى ثانوي جذع مشترك علوم 3"`, `"4 م 2"`, `"1AS3"`); unknown labels go through aliases kind `CLASS_LABEL` before failing with issue `CLASS_UNKNOWN`.
  - `studentImportColumns: ImportColumn[]` with keys `matricule`, `fullName` (or `lastName` + `firstName`), `birthDate`, `sex`, `classLabel`, `repeating`; `studentRowSchema` parsing `birthDate` from `dd/mm/yyyy` strings **and** Excel serials (add `parseExcelDate(v): string | null` to `text/parse.ts`, delegating to `parseDmyDate` for strings), `sex` from `ذكر|أنثى|M|F`, `repeating` from `نعم|لا|1|0|x`.
- Produces (API):

  - Import kind `STUDENTS` (`allowPreviousYear` false). `resolve()` returns issue `CLASS_MISSING` (with `value = code`) on the **first** row of each missing class, so the check report lists missing classes before anything is created. Commit param `createMissingClasses` is implied: commit creates them in the same transaction. Matching existing students: `matricule` first, then `(normalizedName, birthDate)`; matched students get or update their enrollment for the year; nothing is ever deleted.
  - `ClassesService.ensureClasses(tx, scope, codes: string[]): Promise<Map<string, number>>` — reused by Task 9.
  - `GET /api/students?classId=&q=&status=&page=` → `{ items: StudentRow[]; total }`, `StudentRow { id, fullName, birthDate, sex, classId, classCode, repeating, status }` (current-year enrollment).
  - `GET /api/students/:id` → `StudentDetail` (adds sensitive fields + enrollments history).
  - `PATCH /api/students/:id` (sensitive fields, contacts); `POST /api/students/:id/change-class` `{ classId }`; `POST /api/students/:id/remove` `{ kind: 'TRANSFERRED' | 'REMOVED', leftOn }` (شطب / تحويل; sets `status`, `leftOn`); `POST /api/students/:id/restore` (back to `ACTIVE`, `leftOn = null`).
  - `GET /api/classes` → `ClassRow[] { id, code, level, stream, headcount, repeaters, girls, boys }` (headcount counts ACTIVE students enrolled this year).
  - New error code `STUDENT_ALREADY_ACTIVE` (409) for restoring an active student.

- [ ] **Step 1: Write the failing shared tests** (`students.test.ts`, `classes.test.ts`)
  - `parseClassCode reads "1 ج م ع ت 3" as 1AS3 stream ST`, `"4 م 2" as 4AM2`, returns null for `"قسم مجهول"`.
  - `students import tolerates title rows and serial dates` — grid with 3 title rows, header on row 4, a blank row, birth date as `39500` and as `"14/02/2008"` → both parse to ISO dates.
- [ ] **Step 2: Write the failing API tests** (`students.e2e.test.ts`)
  - `check lists missing classes 1AS7 and 2AS5 before anything is created` → issues `CLASS_MISSING` with those values; `classes` table still empty.
  - `commit creates students, classes and enrollments in one transaction`; re-import of the same file creates no duplicates.
  - `removing a student keeps the row and sets leftOn`; `restore brings them back`; `restore of an active student answers 409 STUDENT_ALREADY_ACTIVE`.
  - `change-class moves the current-year enrollment only` — last year's enrollment unchanged.
  - `class headcount counts only active students`.
  - `expectOwnerIsolation` on `GET /api/students/:id`.
- [ ] **Step 3: Run to verify they fail** — `pnpm --filter @oriachad/shared test src/imports/students.test.ts src/domain/classes.test.ts` and `pnpm --filter @oriachad/api test test/students.e2e.test.ts` → FAIL.
- [ ] **Step 4: Schema** — `students.ts`, export, `db:generate`.
- [ ] **Step 5: Implement** shared parsers, import def (registered in `StudentsModule.onModuleInit` via `ImportRegistry.register`), services, controller.
- [ ] **Step 6: Web** — students list (class filter, search, status chips), student page (identity, enrollments, sensitive fields behind a "بيانات حساسة" section, remove/restore dialogs); import screen reuses the Release 1 import report component with the "missing classes" list on top.
- [ ] **Step 7: Verify** → PASS. **Step 8: Commit** — `feat(students): ministry student import, per-year enrollments, remove/restore`.

---

### Task 7: Class Page, Break Slots & Calendar Helpers (2.7)

**Files:**

- Create: `packages/shared/src/domain/calendar.ts`, `packages/shared/src/domain/calendar.test.ts`, `packages/shared/src/schemas/classes.ts`, `apps/api/test/classes.e2e.test.ts`, `apps/web/src/app/(app)/classes/page.tsx`, `apps/web/src/app/(app)/classes/[id]/page.tsx`, `apps/web/src/components/SlotGrid.tsx`
- Modify: `apps/api/src/students/classes.service.ts`, `apps/api/src/students/students.controller.ts` (or a `classes.controller.ts` in the same module)

**Interfaces:**

- Produces (shared, used by Tasks 8, 15, 17):
  - `type SchoolDay = 0 | 1 | 2 | 3 | 4` (Sunday…Thursday); `type Period = 1|2|3|4|5|6|7|8`; `interface SchoolSlot { day: SchoolDay; period: Period }`; `schoolSlotSchema`.
  - `PERIOD_TIMES: Record<Period, { start: 'HH:MM'; end: 'HH:MM' }>` — 08:00–09:00, 09:00–10:00, 10:00–11:00, 11:00–12:00, 13:00–14:00, 14:00–15:00, 15:00–16:00, 16:00–17:00.
  - `schoolWeekOf(date: string, yearStartsOn: string): number` — week 1 is the Sunday-starting week containing `yearStartsOn`.
  - `weekDates(week: number, yearStartsOn: string): string[]` — the 5 ISO dates Sunday…Thursday.
  - `isHoliday(date: string, holidays: { startsOn; endsOn }[]): boolean`.
  - `addSchoolDays(date: string, n: number, holidays): string` — skips Friday, Saturday and holidays.
- Produces (API):

  - `GET /api/classes/:id` → `ClassDetail { …ClassRow, headTeacher: { id, fullName } | null, breakSlots: SchoolSlot[], professors: { id, fullName, subjectCode }[] }` (professors appear once Task 8 lands; return `[]` until then).
  - `PATCH /api/classes/:id` body `{ headTeacherProfessorId?: number | null; breakSlots?: SchoolSlot[] }` — duplicates in `breakSlots` → `VALIDATION`.
  - `POST /api/classes/:id/archive` — refused with 409 `CLASS_HAS_STUDENTS` when ACTIVE students are enrolled; `{ moveStudentsTo: classId }` in the body moves them first. No `DELETE` route.
  - New error code `CLASS_HAS_STUDENTS` (409).

- [ ] **Step 1: Write the failing tests**
  - `calendar.test.ts`: `schoolWeekOf('2026-09-06', '2026-09-06') === 1`, `schoolWeekOf('2026-09-13', '2026-09-06') === 2`; `weekDates(1, '2026-09-06')` → `['2026-09-06', …, '2026-09-10']`; `addSchoolDays('2026-10-29', 1, [])` (Thursday) → `'2026-11-01'`; holiday skipping.
  - `classes.e2e.test.ts`: `break slots are saved and returned`, `duplicate slot rejected`, `archiving a class with students answers 409 CLASS_HAS_STUDENTS`, `archive with moveStudentsTo moves then archives`, owner isolation on `PATCH /api/classes/:id`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement** helpers and routes.
- [ ] **Step 4: Web** — `SlotGrid` (5 days × 8 periods toggles, RTL, keyboard accessible), used here and in Task 8; class list with headcount/repeaters/girls/boys and quick links (students of the class, grades of the class, print class list); class page with head teacher select and break grid.
- [ ] **Step 5: Verify** → PASS. **Step 6: Commit** — `feat(classes): class page, head teacher, break slots, school calendar helpers`.

---

### Task 8: Professors, Yearly Assignments & Free Slots (2.8)

**Files:**

- Create: `apps/api/src/db/schema/professors.ts`, `apps/api/src/professors/professors.module.ts`, `professors.controller.ts`, `professors.service.ts`, `professor-import.def.ts`, `apps/api/test/professors.e2e.test.ts`, `packages/shared/src/imports/professors.ts`, `packages/shared/src/imports/professors.test.ts`, `packages/shared/src/schemas/professors.ts`, `apps/web/src/app/(app)/professors/page.tsx`
- Create: `apps/api/src/db/schema/subjects.ts` (subjects are needed by professors here and by grades in Task 9)
- Modify: `apps/api/src/db/seed.ts` (subject rows), `apps/api/src/app.module.ts`

**Interfaces:**

- Produces (schema):
  - `subjects { code varchar(10) PK, nameAr, schoolTypes SchoolType[] }` — seeded reference data (migration seed SQL or `seed.ts`), admin-editable later. Unknown subject headers resolve through aliases kind `SUBJECT`.
  - `professors { id, adviserId, fullName, normalizedName, subjectCode → subjects, phone null, email null, timestamps }` — identity across years.
  - `professor_years { id, professorId, schoolYearId, isActive, isCoordinator, freeSlots jsonb SchoolSlot[] default [] }`, unique `(professorId, schoolYearId)`. "Active per year" and "coordinator per year" live here.
  - `professor_assignments { id, professorId, classId, subjectCode, schoolYearId }`, unique `(classId, subjectCode, schoolYearId)` — one professor per subject per class per year.
- Produces (API):

  - Import kind `PROFESSORS` (columns `fullName`, `subject`, `phone?`, `email?`, `classes?` — comma/`-`-separated class codes). Commit upserts by `(normalizedName, subjectCode)`, creates `professor_years` for the year, and assignments when classes are given. Unknown class codes → issue `CLASS_MISSING` (classes are created only by the student import).
  - `GET /api/professors?subject=&active=` → `ProfessorRow { id, fullName, subjectCode, isActive, isCoordinator, classCodes: string[] }` (this year).
  - `PATCH /api/professors/:id` `{ fullName?, phone?, email?, isActive?, isCoordinator?, freeSlots? }` (year fields go to `professor_years`).
  - `PUT /api/professors/:id/assignments` `{ classIds: number[] }` → replaces this year's assignments for the professor's subject; a class already taken by another professor of the same subject → 409 `CONFLICT` with `details.classId`.
  - `ProfessorsService.assignmentsFor(scope, yearId): Promise<{ professorId; classId; subjectCode }[]>` — used by Task 24.

- [ ] **Step 1: Write the failing tests**
  - `professors.test.ts`: `classes column splits "1AS1 - 1AS2,1AS3"`, `subject header via alias`.
  - `professors.e2e.test.ts`: `import creates professors, years and assignments`; `re-import updates instead of duplicating`; `coordinator flag is per year` (set in current year, absent with `x-school-year: pastId`); `second professor of same subject on the same class → 409`; `free slots saved on Sunday period 1-2`; owner isolation.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `subjects.ts` (+ seed rows for middle and secondary subjects: at least the 9 codes used by the golden school plus secondary subjects `PHIL`, `TECH`, `ECO`, `GEST`, `TAM`, `ART`, `SPORT`), `professors.ts`, export, `db:generate`.
- [ ] **Step 4: Implement** import def, service, controller; fill `ClassDetail.professors` from Task 7.
- [ ] **Step 5: Web** — professors list grouped by subject, coordinator star, active toggle, class assignment multi-select, free slots `SlotGrid`.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(professors): import, yearly status and coordinator, class assignments, free slots`.

---

### Task 9: Grade Import, Identity Matching & Grid (2.9)

**Files:**

- Create: `apps/api/src/db/schema/grades.ts`, `apps/api/src/grades/grades.module.ts`, `grades.controller.ts`, `grades.service.ts`, `matching.service.ts`, `grade-import.def.ts`, `apps/api/test/grades-import.e2e.test.ts`
- Create: `packages/shared/src/imports/grades.ts`, `packages/shared/src/imports/grades.test.ts`, `packages/shared/src/schemas/grades.ts`, `apps/web/src/app/(app)/grades/import/page.tsx`, `apps/web/src/app/(app)/grades/grid/page.tsx`
- Modify: `apps/api/src/imports/registry.ts`, `apps/api/src/imports/imports.service.ts`, `apps/api/src/imports/imports.controller.ts` (import options), `packages/shared/src/errors.ts`, `packages/shared/src/messages.ar.ts`

**Interfaces:**

- Consumes: `ClassesService.ensureClasses` (Task 6), `subjects` (Task 8), `AliasesService.resolveMany(adviserId, 'SUBJECT', raws)`, `@AllowPreviousYear` (Task 4).
- Produces (import pipeline extension):
  - `ApiImportDefinition.optionsSchema?: z.ZodType<O>`; `ImportContext.options: O`. Check/commit bodies accept `options`; `ImportsService` parses it with `optionsSchema` (`VALIDATION` on failure). Existing defs are unaffected.
  - Import kind `GRADES`, `allowPreviousYear: true`, options `{ term: 'T1' | 'T2' | 'T3' | 'ANNUAL'; classCode: string }`. Columns: `matricule?`, `fullName`, `birthDate`, `repeating?` (`الإعادة`), then **dynamic subject columns**: every header cell not matching a fixed column is a subject candidate, resolved by exact `subjects.nameAr` (normalized) or alias `SUBJECT`; unresolved → issue `SUBJECT_UNKNOWN` (value = header text) so the adviser maps it with the existing alias UI and re-checks. Marks parse with `parseDecimal`; `غ`/`غائب`/empty-with-absent-marker → `isAbsent = true`; outside `0..20` → issue `MARK_OUT_OF_RANGE`.
- Produces (schema):
  - `grades { id, adviserId, schoolYearId, term (termEnum), studentId, classId, subjectCode, mark numeric(5,2) null, isAbsent boolean, importBatchId null, updatedByUserId, timestamps }`, unique `(studentId, schoolYearId, term, subjectCode)`.
  - `grade_matches { id, adviserId, schoolYearId, rawNormalizedName, birthDate, studentId null /* null = skip this row */ }`, unique `(adviserId, schoolYearId, rawNormalizedName, birthDate)`.
- Produces (matching rule, `MatchingService.match(scope, rows): Promise<Map<rowNo, MatchResult>>`, `MatchResult = { kind: 'EXACT' | 'REMEMBERED'; studentId } | { kind: 'SKIP' } | { kind: 'UNMATCHED'; candidates: { studentId; fullName; birthDate; classCode }[] }`):
  1. `matricule` equal → EXACT.
  2. exactly one student with `normalizedName` and `birthDate` equal → EXACT.
  3. a `grade_matches` row for this year → REMEMBERED or SKIP.
  4. otherwise UNMATCHED with up to 5 candidates (same birth date, or same normalized name, or same class) → issue `STUDENT_UNMATCHED` on that row. Two students with the same normalized name **and** birth date are never auto-picked.
- Produces (API):

  - `POST /api/grades/matches` body `{ items: { rawName; birthDate; studentId: number | null }[] }` → 204; saves `grade_matches` for the scope year (`@AllowPreviousYear`).
  - Commit (one transaction): ensures the class (`ensureClasses`), upserts enrollment for the year with `repeating` from `الإعادة` when the student has none in that year (this is how last year's grades land in last year's classes), upserts grades. Refused with 409 `TERM_LOCKED` when the term is locked (Task 10 adds the lock table; until then the check is a no-op behind `GradesService.assertUnlocked`).
  - `GET /api/grades?classId=&term=` → `GradeGrid { subjects: { code; nameAr }[]; rows: { studentId; fullName; marks: Record<subjectCode, number | 'ABS' | null> }[] }`.
  - `PUT /api/grades/batch` body `{ term; changes: { studentId; subjectCode; mark: number | null; isAbsent: boolean }[] }` (≤ 500) → `{ updated }`; same lock rule.
  - No new error code for unmatched rows: their issues already set `canCommit = false`, and the adviser either confirms a match or lists the row in `skipRows`.

- [ ] **Step 1: Write the failing shared tests** (`grades.test.ts`)
  - `grade import keeps 14,75 exactly` → `14.75`; `"غ"` → absent; `21` → `MARK_OUT_OF_RANGE`.
  - `subject headers are detected after the fixed columns, in any order`.
- [ ] **Step 2: Write the failing API tests** (`grades-import.e2e.test.ts`) — seed the golden school students (helper `seedGoldenStudents(t, agent)` in `test/support/golden.ts`, importing `goldenSchool` via the student import so names go through the real pipeline).
  - `exact match by normalized name and birth date` (incl. `ALEF_VARIANT` spelled `احمد` vs `أحمد`).
  - `TWIN_A and TWIN_B are matched separately` — different birth dates in fixture → two EXACT matches.
  - `same name and birth date twice is never auto-matched` → `STUDENT_UNMATCHED` with 2 candidates.
  - `confirmed match is reused in the same year and not the next` — confirm, re-check → no issue; same file with `x-school-year: pastId` → issue again.
  - `unknown subject header blocks commit until an alias maps it`.
  - `commit is all-or-nothing` — force a failure on the last row (spy) → zero grades written.
  - `last year's grades import into the previous year and create last year's class and enrollment`.
  - `grid batch update changes marks`; owner isolation on `GET /api/grades?classId=`.
- [ ] **Step 3: Run to verify they fail** → FAIL.
- [ ] **Step 4: Schema** — `grades.ts`, export, `db:generate`.
- [ ] **Step 5: Implement** options plumbing, def, matching service, grade service, controller.
- [ ] **Step 6: Web** — import page (choose year, term, class; then report with an "unmatched students" panel: per row pick a candidate or "تجاهل", saved via `/api/grades/matches`); grid page (class × subjects table, keyboard navigation, comma decimals accepted, dirty cells highlighted, save batch).
- [ ] **Step 7: Verify** — test files + `test/imports.e2e.test.ts` + full check → PASS.
- [ ] **Step 8: Commit** — `feat(grades): ministry grade import with identity matching, subject aliases and correction grid`.

---

### Task 10: Grade Completeness Board & Term Lock (2.10)

**Files:**

- Create: `packages/shared/src/domain/grades.ts`, `packages/shared/src/domain/grades.test.ts`, `apps/api/src/grades/lock.service.ts`, `apps/api/test/grades-lock.e2e.test.ts`, `apps/web/src/app/(app)/grades/page.tsx`
- Modify: `apps/api/src/db/schema/grades.ts`, `apps/api/src/grades/grades.controller.ts`, `apps/api/src/grades/grades.service.ts`

**Interfaces:**

- Consumes: ~~`RunsService.markStale(scope, term)`~~ — removed by Task 0; unlock no longer marks anything stale.
- Produces:

  - `term_locks { id, adviserId, schoolYearId, term, lockedAt, lockedByUserId }`, unique `(adviserId, schoolYearId, term)`; unlock deletes the row and writes `auditLog` `TERM_UNLOCKED` (the lock row itself is not history).
  - `completeness(expected: { classId; subjects: string[]; students: number }[], present: { classId; subjectCode; count }[]): ClassCompleteness[]` in `domain/grades.ts`, `ClassCompleteness { classId; subjectsComplete: number; subjectsTotal: number; percent: number; missingSubjects: string[] }`. A subject is complete for a class when every ACTIVE enrolled student has a mark or `isAbsent`. Expected subjects per class = subjects with a professor assignment for that class, or all subjects of that level seen in any grade row of the class when no assignment exists.
  - `GET /api/grades/completeness?term=` → `{ locked: boolean; classes: (ClassCompleteness & { classCode })[] }`.
  - `POST /api/grades/lock` `{ term }` → 204 (409 `TERM_LOCKED` if already locked).
  - `POST /api/grades/unlock` `{ term }` → `{ staleRuns: number }` — calls `markStale(scope, term)` in the same request. _(Superseded by Task 0: returns `204`, nothing marked stale.)_
  - `GradesService.assertUnlocked(scope, term)` now real: import commit and batch edit → 409 `TERM_LOCKED`.

- [ ] **Step 1: Write the failing tests**
  - `grades.test.ts`: `class with one subject missing for one student is 8/9`, `absent counts as present`.
  - `grades-lock.e2e.test.ts`: `locking T1 blocks grid edits and imports with 409 TERM_LOCKED`; _(stale test removed by Task 0)_ `unlock T1 stales only T1 runs of this adviser` — seed `runs` rows: this adviser T1 `SUCCEEDED` (→ `STALE`), T2 `SUCCEEDED` (unchanged), other adviser T1 (unchanged); `{ staleRuns: 1 }`; `completeness board lists each class with percent`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `term_locks`, `db:generate`.
- [ ] **Step 4: Implement** lock service, completeness query, endpoints.
- [ ] **Step 5: Web** — `grades/page.tsx`: term tabs, class cards with progress bars and missing subjects, "اعتماد الفصل" / "إلغاء الاعتماد" with a confirm (unlocking marks nothing stale: saved results and drafts compare their date with the grades' last change, decision 0.14).
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(grades): completeness board and term lock that marks dependent runs stale`.

---

### Task 11: Reference Cards Editor & Publishing (2.12)

**Files:**

- Create: `apps/api/src/db/schema/cards.ts`, `apps/api/src/admin/reference-cards.controller.ts`, `apps/api/src/admin/reference-cards.service.ts`, `apps/api/test/reference-cards.e2e.test.ts`, `packages/shared/src/domain/cards.ts`, `packages/shared/src/domain/cards.test.ts`, `packages/shared/src/schemas/cards.ts`, `apps/web/src/app/(app)/admin/cards/page.tsx`, `apps/web/src/app/(app)/admin/cards/[id]/page.tsx`
- Modify: `apps/api/src/admin/admin.module.ts`, `packages/shared/src/errors.ts`, `packages/shared/src/messages.ar.ts`

**Interfaces:**

- Produces (schema):
  - `reference_cards { id, code varchar(30) unique, titleAr, category varchar(40), audience: SchoolType | 'ALL', isPermanent boolean /* re-implemented each year, used by 5.2 */, defaultStartOffsetDays int, defaultDurationDays int, version int default 1, publishedVersion int null, changelog jsonb { version; noteAr; at }[] default [], archivedAt null, timestamps }`.
  - `reference_card_steps { id, referenceCardId, position int, titleAr, kind: 'MANUAL' | 'SCREEN_LINK' | 'DOWNLOAD' | 'RUN_ANALYSIS' | 'LESSON_PLAN' /* Task 0: RUN_ANALYSIS → OPEN_ANALYSIS, + CHECK */, target varchar(200) null /* route, file id, analysis code; Task 0: typed target list */, dependsOnPositions int[] default [] }`.
  - `card_publications { id, referenceCardId, version, target: { kind: 'ALL' } | { kind: 'SCHOOL_TYPE'; schoolType } | { kind: 'ADVISERS'; userIds: number[] }, publishedAt, publishedByUserId, report jsonb { copied: number; notified: number; skipped: number } }`.
- Produces (shared): `checkStepDependencies(steps: { position; dependsOnPositions }[]): { ok: true } | { ok: false; code: 'STEP_CYCLE' | 'STEP_UNKNOWN_DEPENDENCY'; position }`; `nextAvailableSteps(steps, done: Set<number>): number[]` (used by Task 16).
- Produces (API, all `@Roles(ADMIN)`, audited `REFERENCE_CARD_*`):

  - CRUD `GET/POST /api/admin/cards`, `GET/PUT /api/admin/cards/:id` (PUT replaces steps; any edit after a publish bumps `version` to `publishedVersion + 1` once), `POST /api/admin/cards/:id/archive`.
  - `POST /api/admin/cards/:id/publish` body `{ noteAr: string; target }` → `PublishReport { copied; notified; skipped }`; sets `publishedVersion = version`, appends changelog, records `card_publications`, emits `'reference-card.published'` `{ referenceCardId, version, target }`. The counts come from an injected `CardDistributor` (token `CARD_DISTRIBUTOR`, interface `{ distribute(referenceCardId: number, version: number, target: PublicationTarget): Promise<PublishReport> }`). Task 11 binds a no-op provider returning zeros; Task 14 binds `TechnicalCardsService`.
  - New error codes `STEP_CYCLE` (400), `STEP_UNKNOWN_DEPENDENCY` (400).

- [ ] **Step 1: Write the failing tests**
  - `cards.test.ts`: `cycle 1→2→3→1 is STEP_CYCLE`, `dependency on missing position`, `nextAvailableSteps after 1 done returns steps whose deps are done`.
  - `reference-cards.e2e.test.ts`: `admin creates a card with 3 dependent steps`; `cyclic steps rejected with 400 STEP_CYCLE`; `edit after publish bumps version to 2 once`; `publish to SECONDARY records the publication and changelog`; `adviser gets 403`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `cards.ts` (reference tables only), `db:generate`.
- [ ] **Step 4: Implement** shared helpers, service, controller.
- [ ] **Step 5: Web** — admin list (filters audience/category, version badge, "unpublished changes" chip), editor (steps with drag reorder, kind select, target field per kind, dependency multi-select), publish dialog (target radio: all / school type / pick advisers) and the report after publishing.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(cards): reference card editor, typed dependent steps, versioned publishing`.

---

### Task 12: Diagnosis Catalogue & Private Supports (2.21)

**Files:**

- Create: `apps/api/src/db/schema/casework.ts`, `apps/api/src/casework/casework.module.ts`, `diagnoses.controller.ts`, `diagnoses.service.ts`, `apps/api/src/admin/diagnoses.controller.ts`, `apps/api/test/diagnoses.e2e.test.ts`, `packages/shared/src/schemas/casework.ts`, `apps/api/src/db/seeds/diagnoses.ts`, `apps/web/src/app/(app)/casework/catalogue/page.tsx`, `apps/web/src/app/(app)/admin/diagnoses/page.tsx`
- Modify: `apps/api/src/app.module.ts`, `apps/api/src/db/seed.ts`

**Interfaces:**

- Produces (schema):
  - `diagnoses { id, categoryAr, titleAr, descriptionAr, supports jsonb DiagnosisSupport[], legalProcedures jsonb string[], directions jsonb string[], version int, archivedAt null, timestamps }`, `DiagnosisSupport { key: string; titleAr; bodyAr }` (`key` stable so ticked supports survive edits).
  - `adviser_supports { id, adviserId, diagnosisId null, titleAr, bodyAr, suggestedAt null, suggestionStatus: 'PENDING' | 'ACCEPTED' | 'DECLINED' | null, timestamps }`.
- Produces (API):

  - `GET /api/diagnoses?q=&category=` (`@AdviserScoped`) → `DiagnosisView[]` = official catalogue + the adviser's private supports merged under each diagnosis (`origin: 'OFFICIAL' | 'MINE'`).
  - `GET /api/diagnoses/:id` (inline preview payload).
  - `POST/PATCH /api/supports`, `POST /api/supports/:id/archive`, `POST /api/supports/:id/suggest` → sets `suggestedAt`, `suggestionStatus = PENDING`.
  - Admin (`@Roles(ADMIN)`): CRUD `/api/admin/diagnoses` (edits bump `version`), `GET /api/admin/supports/suggestions`, `POST /api/admin/supports/:id/accept` (copies into the diagnosis' `supports` with a new key, notifies the adviser) and `/decline`.
  - `DiagnosesService.snapshot(diagnosisId): Promise<DiagnosisSnapshot>` = `{ id, version, titleAr, categoryAr, supports }` — used by Task 13.
  - Seed: the official catalogue from the proposal's Module 5 tables (`apps/api/src/db/seeds/diagnoses.ts`); at least the categories listed there, each with its supports.

- [ ] **Step 1: Write the failing tests** — `adviser sees official diagnoses with own supports merged`; `private support invisible to another adviser` (isolation on `PATCH /api/supports/:id`); `suggest → admin sees it → accept copies it and notifies`; `admin edit bumps version`; `adviser cannot reach admin catalogue routes`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `casework.ts` (these two tables), `db:generate`; seed.
- [ ] **Step 4: Implement** services and controllers.
- [ ] **Step 5: Web** — catalogue page with search, category accordion, preview drawer, "دعم خاص بي" form and "اقتراح على الإدارة"; admin catalogue editor and suggestions queue.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(casework): diagnosis catalogue, private supports and admin suggestions`.

---

### Task 13: Interviews (2.22)

**Files:**

- Create: `apps/api/src/casework/interviews.controller.ts`, `interviews.service.ts`, `apps/api/test/interviews.e2e.test.ts`, `packages/shared/src/domain/casework.ts`, `packages/shared/src/domain/casework.test.ts`, `apps/web/src/app/(app)/casework/interviews/page.tsx`, `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`
- Modify: `apps/api/src/db/schema/casework.ts`, `packages/shared/src/schemas/casework.ts`

**Interfaces:**

- Consumes: `students`, `enrollments` (Task 6), `DiagnosesService.snapshot` (Task 12).
- Produces (schema):
  - `interviews { id, adviserId, schoolYearId, number int, kind: 'INDIVIDUAL' | 'GROUP', studentId null, groupId int null /* FK added in Task 19 */, scheduledAt timestamptz null, conductedAt timestamptz null, status: 'SCHEDULED' | 'DONE' | 'CANCELLED', diagnosisSnapshot jsonb null, tickedSupportKeys jsonb string[] default [], notes text null, confidentialNotes text null, outcome: 'RESOLVED' | 'CONTINUE' | 'REFERRED' | null, nextStep text null, followUpId int null /* FK added in Task 18 */, clientSubmissionId uuid null, archivedAt null, timestamps }`, unique `(adviserId, schoolYearId, number)`, unique `(adviserId, clientSubmissionId)`.
  - `interview_attendance { interviewId, studentId, present boolean }` PK `(interviewId, studentId)` — group interviews.
- Produces (shared): `formatInterviewNumber(yearLabel: string, n: number): string` → `"2026/2027-007"` (the year label, not a calendar year, so numbers are unambiguous across January).
- Produces (API):

  - `InterviewsService.create(scope, input: InterviewCreateInput): Promise<InterviewView>` (used by Tasks 18, 19, 22) behind `POST /api/interviews` body `interviewCreateSchema` (`kind`, `studentId` or `groupId` or `studentIds`, `scheduledAt?`, `diagnosisId?`, …) → 201 `InterviewView`. Number = `max(number)+1` for `(adviser, year)` computed inside the insert transaction with `SELECT … FOR UPDATE` on the adviser's row in `users` (serialises concurrent creations).
  - `PATCH /api/interviews/:id` (diagnosis change re-snapshots), `POST /api/interviews/:id/conduct` body `{ conductedAt, tickedSupportKeys, notes, confidentialNotes?, outcome, nextStep?, attendance? }` → status `DONE`; emits `'interview.done'` `{ interviewId, adviserId, schoolYearId }` (Task 20 listens). `POST /api/interviews/:id/cancel`.
  - `GET /api/interviews?from=&to=&studentId=&status=` and `GET /api/interviews/:id` (includes `confidentialNotes` — owner only).
  - `InterviewsService.exportView(interview): InterviewExport` — the **only** shape used by exports, prints and shared reports; it has no `confidentialNotes` field (type-level guarantee). `GET /api/interviews/:id/print` returns it.

- [ ] **Step 1: Write the failing tests**
  - `casework.test.ts`: `formatInterviewNumber('2026/2027', 7) === '2026/2027-007'`.
  - `interviews.e2e.test.ts`: `numbers are sequential per adviser and year` (two advisers each get 1); `ten parallel creations get ten distinct numbers` (`Promise.all`); `snapshot keeps the diagnosis as it was` (admin edits catalogue after conduct → interview shows old titles); `conduct records outcome and attendance for a group interview`; `print view never contains confidential notes` (assert `JSON.stringify(body)` lacks the secret text); owner isolation on `GET /api/interviews/:id`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — add tables, `db:generate`.
- [ ] **Step 4: Implement** service, controller, event emit.
- [ ] **Step 5: Web** — list (calendar-ish by day + table), editor in four steps: student/group → diagnosis picker (catalogue preview) → supports checklist → notes (confidential notes in a separate, clearly marked box) → outcome + next step.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(casework): interviews with yearly numbering, catalogue snapshot and confidential notes`.

---

### Task 14: Adviser Technical Cards, Version Notice & Reset (2.13, 2.14)

**Files:**

- Create: `apps/api/src/cards/cards.module.ts`, `cards.controller.ts`, `technical-cards.service.ts`, `apps/api/test/technical-cards.e2e.test.ts`, `apps/web/src/app/(app)/cards/page.tsx`, `apps/web/src/app/(app)/cards/[id]/page.tsx`
- Modify: `apps/api/src/db/schema/cards.ts`, `apps/api/src/admin/admin.module.ts` (bind `CARD_DISTRIBUTOR` to `TechnicalCardsService`), `apps/api/src/app.module.ts`, `packages/shared/src/errors.ts`, `packages/shared/src/messages.ar.ts`

**Interfaces:**

- Consumes: Task 2 `'member.activated'`, Task 11 reference tables and `checkStepDependencies`.
- Produces (schema):
  - `technical_cards { id, adviserId, sourceCardId → reference_cards null, sourceVersion int null, isModified boolean default false, origin: 'REFERENCE' | 'CLONE' | 'OWN', titleAr, category, isPermanent, plannedStart date null, plannedEnd date null, archivedAt null, timestamps }`.
  - `technical_card_steps { id, technicalCardId, position, titleAr, kind, target, dependsOnPositions int[], origin: 'REFERENCE' | 'OWN' }`.
- Produces:

  - `TechnicalCardsService.distribute(referenceCardId, version, target): Promise<PublishReport>` — for each ACTIVE adviser in the target: no copy → copy (`copied++`); copy with `isModified = false` and no started task → replace steps, bump `sourceVersion` (`copied++`); otherwise leave it and notify `kind: 'CARD_UPDATE_AVAILABLE'` (`notified++`).
  - On `'member.activated'`: copy every published reference card whose `audience` is the adviser's `schoolType` **or** `'ALL'`.
  - Any edit by the adviser to a `REFERENCE` card sets `isModified = true`.
  - `GET /api/cards` → `TechnicalCardRow[] { id, titleAr, category, origin, isModified, updateAvailable: boolean /* source publishedVersion > sourceVersion */, stepsCount }`.
  - `GET /api/cards/:id`; `POST /api/cards` (own card, `origin = OWN`); `PUT /api/cards/:id` (title, dates, steps; validates dependencies); `POST /api/cards/:id/clone` (`origin = CLONE`, `sourceCardId` kept for reference, never auto-updated); `POST /api/cards/:id/archive`.
  - `POST /api/cards/:id/reset-to-reference` → 204; only for `origin = REFERENCE`; refused with 409 `CARD_TASK_STARTED` when any `program_items` row for this card is not `PLANNED` (through `TechnicalCardsService.hasStarted(cardId): Promise<boolean>`, which returns `false` until Task 15 creates `program_items` and implements it; Task 15's test pins this rule); other cards untouched.
  - New error code `CARD_TASK_STARTED` (409).

- [ ] **Step 1: Write the failing tests** — `activation copies SECONDARY and ALL cards, not MIDDLE`; `editing a step marks the copy modified and adds an origin badge`; `publishing v2 updates unmodified copies and notifies modified ones` (report `{ copied: 1, notified: 1 }`); `updateAvailable flag on the modified copy`; `reset restores reference steps`; `own cards untouched by reset`; `clone keeps the source and is never auto-updated`; owner isolation on `GET /api/cards/:id`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — technical tables, `db:generate`.
- [ ] **Step 4: Implement** service, listener, controller; swap Task 11's no-op `CARD_DISTRIBUTOR`.
- [ ] **Step 5: Web** — cards grid with origin badge (مرجعية / معدّلة / خاصة / منسوخة) and "تحديث متوفر" chip; card page with steps editor (adviser steps marked), dates, reset button with confirm and the version changelog.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(cards): adviser technical cards, distribution on publish, version notice and reset`.

---

### Task 15: Year Program (2.15)

**Files:**

- Create: `apps/api/src/db/schema/programs.ts`, `apps/api/src/programs/programs.module.ts`, `year-program.controller.ts`, `year-program.service.ts`, `apps/api/test/year-program.e2e.test.ts`, `packages/shared/src/schemas/programs.ts`, `apps/web/src/app/(app)/program/year/page.tsx`
- Modify: `apps/api/src/cards/technical-cards.service.ts` (real `hasStarted`), `apps/api/src/app.module.ts`

**Interfaces:**

- Consumes: `technical_cards` (Task 14), `GET /api/school-years/:id/calendar` data and `addSchoolDays` (Tasks 4, 7), shared `TaskStatus`.
- Produces:

  - `program_items { id, adviserId, schoolYearId, technicalCardId null /* null = custom item */, titleAr, classIds int[] default [] /* classes the activity targets; used by Tasks 17 and 20 */, plannedStart date, plannedEnd date, status TaskStatus default 'PLANNED', statusReason text null, startedAt null, doneAt null, feedback text null, archivedAt null, timestamps }`, unique `(adviserId, schoolYearId, technicalCardId)` where `technicalCardId is not null`.
  - `POST /api/program/year/build` → `{ created; skipped }`: one item per non-archived technical card without an item this year; dates = card's own `plannedStart/End` if set, else `yearStart + defaultStartOffsetDays` for `defaultDurationDays` school days via `addSchoolDays`. Idempotent.
  - `GET /api/program/year?view=timeline|list&status=` → `ProgramItemView[] { …item, overdue: boolean, progress: { done; total } }`; `overdue` = `plannedEnd < todayInAlgiers()` and status in `PLANNED | IN_PROGRESS | PAUSED`.
  - `PATCH /api/program/year/items/:id` `{ plannedStart?, plannedEnd?, status?, statusReason? }` — `plannedEnd ≥ plannedStart`; `CANCELLED` and `NOT_COMPLETED` require `statusReason`; `DONE` only through Task 16.
  - `POST /api/program/year/items` (custom item).
  - `TechnicalCardsService.hasStarted(cardId)` = any item for that card with status ≠ `PLANNED`.

- [ ] **Step 1: Write the failing tests** — `build creates one item per card and is idempotent`; `default dates skip holidays and weekends`; `overdue uses the Algiers date` (item ends `2026-11-12`; `vi.setSystemTime('2026-11-12T23:30:00Z')` = 00:30 on 13 Nov in Algiers (UTC+1) → `overdue: true`; at `2026-11-12T22:30:00Z` → `false`); `cancel without reason → 400 VALIDATION field statusReason`; `reset-to-reference refused when a task is IN_PROGRESS` (the Task 14 rule, now real); owner isolation.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `programs.ts` (`program_items`), `db:generate`.
- [ ] **Step 4: Implement** service and controller.
- [ ] **Step 5: Web** — timeline (months × school weeks, bars coloured by status, drag to move / resize with pointer events, holidays shaded), list view with filters and progress bars, "بناء من البطاقات" button.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(program): year program built from cards, timeline and list, statuses and overdue`.

---

### Task 16: Tasks — Start, Steps, Done, Re-open (2.16)

**Files:**

- Create: `apps/api/src/programs/tasks.controller.ts`, `tasks.service.ts`, `apps/api/test/tasks.e2e.test.ts`, `apps/web/src/app/(app)/program/tasks/[id]/page.tsx`
- Modify: `apps/api/src/db/schema/programs.ts`

**Interfaces:**

- Consumes: `program_items`, `technical_card_steps`, `nextAvailableSteps` (Task 11), `FilesService` (`ATTACHMENT` files).
- Produces:

  - `task_step_snapshots { id, programItemId, position, titleAr, kind, target, dependsOnPositions, doneAt null, note null, attachmentFileId null }` — copied from the card when the task starts; later card edits never change them.
  - `POST /api/tasks/:id/start` → status `IN_PROGRESS`, `startedAt`, snapshot created (idempotent: second call → 409 `CONFLICT`).
  - `POST /api/tasks/:id/steps/:position/done` `{ doneOn: date; note?; attachmentFileId? }` — refused with 409 `STEP_BLOCKED` while a dependency is not done; attachment must be the adviser's own file.
  - `POST /api/tasks/:id/steps/:position/undo`.
  - `POST /api/tasks/:id/done` `{ doneOn; feedback? }` — when steps exist, all must be done (409 `STEPS_PENDING`); step-less tasks require `feedback`. Emits `'task.done'` `{ programItemId, adviserId, schoolYearId }`.
  - `POST /api/tasks/:id/reopen` → back to `IN_PROGRESS`, `doneAt = null`; emits `'task.reopened'` (Task 20 removes the automatic journal entry).
  - New error codes `STEP_BLOCKED`, `STEPS_PENDING` (409).

- [ ] **Step 1: Write the failing tests** — `start freezes the steps` (edit card after start → snapshot unchanged); `step with an unfinished dependency is blocked`; `done requires every step`; `step-less task needs feedback`; `reopen returns to IN_PROGRESS`; `attachment of another adviser → 404`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `task_step_snapshots`, `db:generate`.
- [ ] **Step 4: Implement** service and controller.
- [ ] **Step 5: Web** — task page: step list with lock icons for blocked steps, done dialog (date, note, attachment), progress bar, "إنهاء المهمة" and "إعادة فتح"; step kinds render as: link (SCREEN_LINK), download (DOWNLOAD), "فتح التحليل" (OPEN_ANALYSIS → the analysis page; done when the adviser saves the result or finalizes the draft), live check (CHECK → ticks itself; target from `StepCheck`, e.g. `grades.complete?term=T1`). Targets are parsed with `parseStepTarget` from `@oriachad/shared`. Step status comes from one plain map in `apps/api/src/tasks/step-status.ts` (`target key → (scope, params) => Promise<boolean>`), not from a registry.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(tasks): start with step snapshot, dependent steps, done with feedback, reopen`.

---

### Task 17: Week Program, Print & ICS (2.17)

**Files:**

- Create: `apps/api/src/programs/week-program.controller.ts`, `week-program.service.ts`, `packages/shared/src/domain/week-fill.ts`, `packages/shared/src/domain/week-fill.test.ts`, `packages/shared/src/calendar/ics.ts`, `packages/shared/src/calendar/ics.test.ts`, `apps/api/test/week-program.e2e.test.ts`, `apps/web/src/app/(app)/program/week/page.tsx`, `apps/web/src/app/(app)/program/week/print/page.tsx`
- Modify: `apps/api/src/db/schema/programs.ts`

**Interfaces:**

- Consumes: `SchoolDay`, `Period`, `PERIOD_TIMES`, `weekDates`, `isHoliday` (Task 7); `classes.breakSlots`; `program_items`.
- Produces:

  - `week_slots { id, adviserId, schoolYearId, week int, day SchoolDay, period Period, programItemId null, classId null, titleAr, note null, isCustom boolean }`, unique `(adviserId, schoolYearId, week, day, period)`.
  - `autoFill(input: { week: number; dates: string[]; holidays; items: { id; titleAr; classIds: number[] }[]; breaks: Map<classId, SchoolSlot[]>; taken: SchoolSlot[] }): { placed: { day; period; programItemId; classId: number | null }[]; unplaced: number[] }` (pure, in `week-fill.ts`): items whose planned range overlaps the week, in `plannedStart` order; each placed in the first free slot (day order Sun→Thu, period 1→8) that is not a holiday date, not taken, and — when the item has `classIds` — inside a break slot of its first class not yet served this week (one slot per class). Items or classes that cannot be placed go to `unplaced` (program item ids).
  - `POST /api/program/week/:week/auto-fill` → `{ placed; unplaced: { programItemId; titleAr }[] }` (never overwrites existing slots).
  - `GET /api/program/week/:week`, `PUT /api/program/week/:week/slots/:day/:period` (move/custom item), `DELETE` of a **slot** is allowed (slots are layout, not history).
  - `toIcs(events: { uid; date; start; end; summary; description? }[]): string` — `VCALENDAR` with `VTIMEZONE` `Africa/Algiers`, `DTSTART;TZID=Africa/Algiers:…`, CRLF line endings, lines folded at 75 octets (UTF-8 aware so Arabic is not split mid-character), text escaped (`,` `;` `\n`).
  - `GET /api/program/week/:week/ics` → `text/calendar; charset=utf-8`, filename `week-{week}.ics`.

- [ ] **Step 1: Write the failing tests**
  - `week-fill.test.ts`: `places items in class break slots only`, `skips a holiday Tuesday`, `never uses a taken slot`, `returns unplaced when no slot fits`.
  - `ics.test.ts`: `emits VEVENT with TZID=Africa/Algiers`, `folds a long Arabic summary without breaking UTF-8` (every line ≤ 75 bytes, unfolded text equals input), `escapes commas and semicolons`.
  - `week-program.e2e.test.ts`: `auto-fill places tasks and skips holidays`, `auto-fill keeps manual slots`, `ics download has text/calendar content type`, owner isolation.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `week_slots`, `db:generate`.
- [ ] **Step 4: Implement** pure functions, service, controller.
- [ ] **Step 5: Web** — week grid (5 × 8, drag between cells, custom item dialog, holiday columns greyed, week picker by school week), print page through `PrintLayout`, "تصدير إلى التقويم" link.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(program): week program auto-fill around breaks and holidays, print and ICS`.

---

### Task 18: Follow-ups (2.24)

**Files:**

- Create: `apps/api/src/casework/follow-ups.controller.ts`, `follow-ups.service.ts`, `apps/api/test/follow-ups.e2e.test.ts`, `apps/web/src/app/(app)/casework/follow-ups/page.tsx`, `apps/web/src/app/(app)/casework/follow-ups/[id]/page.tsx`
- Modify: `apps/api/src/db/schema/casework.ts` (table + FK `interviews.followUpId`), `apps/api/src/casework/interviews.service.ts`

**Interfaces:**

- Consumes: `interviews` (Task 13), `grades` (Task 9), `JobsService.schedule` (Task 3).
- Produces:

  - `follow_ups { id, adviserId, schoolYearId, studentId, titleAr, openedOn date, closedOn date null, closeSummary text null, status: 'OPEN' | 'RESOLVED' | 'REFERRED', lastActivityOn date, inactivityNotifiedOn date null, archivedAt null, timestamps }`.
  - `POST /api/follow-ups` `{ studentId, titleAr, fromInterviewId? }`; creating from an interview links it.
  - `POST /api/follow-ups/:id/interviews` → creates a new interview pre-filled with the student and linked (calls `InterviewsService.create`).
  - `GET /api/follow-ups/:id/timeline` → `TimelineEntry[]` sorted by date desc, union of: interviews (`kind: 'INTERVIEW'`, number, outcome, diagnosis title — never confidential notes), term averages per term from `grades` (`kind: 'TERM_AVERAGE'`, unweighted mean of present marks, two decimals), opening and closing events.
  - `POST /api/follow-ups/:id/close` `{ status: 'RESOLVED' | 'REFERRED'; closeSummary (≥ 10 chars) }`.
  - `lastActivityOn` updates on each linked interview `DONE`.
  - `FollowUpRow { id, studentId, studentName, titleAr, status, openedOn, lastActivityOn }`; `FollowUpsService.inactive(scope, today): Promise<FollowUpRow[]>` = OPEN with `lastActivityOn < today − 30 days`; job `follow-ups.inactivity` daily `'0 7 * * *'` notifies once per stale period (`inactivityNotifiedOn`), exposed as `runOnce(today)`.
  - Carry-over to next year is Phase 5.2; open follow-ups stay readable in the past year.

- [ ] **Step 1: Write the failing tests** — `open, link two interviews, timeline lists them newest first with term averages`; `timeline never contains confidential notes`; `inactive after 30 days, not after 29` (`runOnce`), `notified once`; `close requires a summary`; owner isolation on the timeline.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `follow_ups` + FK, `db:generate`.
- [ ] **Step 4: Implement** service, job, controller.
- [ ] **Step 5: Web** — follow-ups list (open/closed tabs, "متوقفة" badge), timeline page with "مقابلة جديدة" and close dialog; small mark-trend chart (inline SVG).
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(casework): follow-ups with timeline, new interview from timeline, inactivity alerts, closing summary`.

---

### Task 19: Guidance Groups (2.25)

**Files:**

- Create: `apps/api/src/casework/groups.controller.ts`, `groups.service.ts`, `apps/api/test/groups.e2e.test.ts`, `apps/web/src/app/(app)/casework/groups/page.tsx`, `apps/web/src/app/(app)/casework/groups/[id]/page.tsx`
- Modify: `apps/api/src/db/schema/casework.ts` (tables + FK `interviews.groupId`)

**Interfaces:**

- Produces:

  - `guidance_groups { id, adviserId, schoolYearId, nameAr, diagnosisId null, source: 'CLASS' | 'LIST' | 'DIAGNOSIS' | 'RUN', sourceRunId null /* used by 3.5 */, sourceRuleKey varchar(60) null /* one group per rule, bug 3 */, description null, archivedAt null, timestamps }`, unique `(adviserId, schoolYearId, sourceRunId, sourceRuleKey)` where `sourceRunId is not null`.
  - `guidance_group_members { groupId, studentId, addedAt }` PK `(groupId, studentId)`.
  - `POST /api/groups` `{ nameAr, source, classIds? | studentIds? | diagnosisId? }` — `DIAGNOSIS` takes students whose latest DONE interview this year has that diagnosis.
  - `GroupsService.upsertForRule(tx, scope, { runId, ruleKey, nameAr, studentIds }): Promise<number>` — find-or-create by `(runId, ruleKey)`, add missing members; used by Task 24.
  - `PUT /api/groups/:id/members` `{ studentIds }`; `GET /api/groups/:id` → members + sessions (group interviews with attendance from `interview_attendance`); `POST /api/groups/:id/sessions` → creates a `GROUP` interview for all members; `POST /api/groups/:id/archive`.

- [ ] **Step 1: Write the failing tests** — `group from a class takes its active students`; `group from a diagnosis`; `session records attendance per member`; `two rules of one run make two groups` (bug 3); `same rule twice reuses the group`; owner isolation.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — tables + FK, `db:generate`.
- [ ] **Step 4: Implement** service and controller.
- [ ] **Step 5: Web** — groups list, creation wizard (class / pick students / diagnosis), group page with members and sessions table (attendance ticks).
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(casework): guidance groups from class, list or diagnosis, sessions and attendance`.

---

### Task 20: Activity Journal & Official Reports (2.18)

**Files:**

- Create: `apps/api/src/db/schema/journal.ts`, `apps/api/src/journal/journal.module.ts`, `journal.controller.ts`, `journal.service.ts`, `apps/api/test/journal.e2e.test.ts`, `packages/shared/src/schemas/journal.ts`, `apps/web/src/app/(app)/journal/page.tsx`, `apps/web/src/app/(app)/journal/print/[report]/page.tsx`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**

- Consumes: events `'task.done'`, `'task.reopened'` (Task 16), `'interview.done'` (Task 13); `PrintLayout` + print header (Task 5).
- Produces:

  - `journal_entries { id, adviserId, schoolYearId, date, activityType: 'INTERVIEW' | 'GROUP_SESSION' | 'TASK' | 'INFORMATION_SESSION' | 'MEETING' | 'COUNCIL' | 'OTHER', titleAr, audience varchar(60) null, beneficiaries int default 0, durationMinutes int default 0, notes null, sourceKind: 'TASK' | 'INTERVIEW' | null, sourceId int null, timestamps }`, unique `(sourceKind, sourceId)` where `sourceId is not null` (an event replay never duplicates).
  - Listeners: `task.done` → `TASK` entry (beneficiaries = headcount of the item's classes, 0 if none); `interview.done` → `INTERVIEW` or `GROUP_SESSION` (beneficiaries = present attendees or 1); `task.reopened` → delete the auto entry (auto entries are derived, not history).
  - `GET /api/journal?from=&to=&type=`, `POST /api/journal` (manual), `PATCH /api/journal/:id` (manual and auto entries: only `notes`, `durationMinutes`, `audience` editable on auto entries), `DELETE /api/journal/:id` (manual only).
  - `GET /api/journal/reports/:kind?period=` with `kind ∈ 'daily' | 'monthly' | 'term' | 'annual'` → `JournalReport { period; rows: { activityType; count; beneficiaries; minutes }[]; entries? }`. `term` periods come from `terms`; `annual` is الحصيلة السنوية.

- [ ] **Step 1: Write the failing tests** — `manual entry saved`; `task done creates one entry, replayed event does not duplicate`; `reopen removes the auto entry`; `group interview counts present attendees`; `annual summary aggregates beneficiaries and hours by type`; `term report uses term dates`; owner isolation.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `journal.ts`, `db:generate`.
- [ ] **Step 4: Implement** listeners, service, controller.
- [ ] **Step 5: Web** — journal page (day list / month calendar views, filters, add entry), print pages for the four reports through `PrintLayout` with the Ministry header.
- [ ] **Step 6: Verify** → PASS. **Step 7: Commit** — `feat(journal): automatic and manual entries, daily/monthly/term/annual official reports`.

---

### Task 21: Sensitive-Data Purge (2.11, Decision 0.6)

**Files:**

- Create: `apps/api/src/students/purge.job.ts`, `apps/api/test/purge.job.test.ts`
- Modify: `apps/api/src/students/students.module.ts`

**Interfaces:**

- Consumes: `students.leftOn`, `students.sensitivePurgedAt` (Task 6), `interviews.confidentialNotes` (Task 13), `schoolYears`, `JobsService.schedule` (Task 3).
- Produces:

  - Rule: a student who left during school year Y (the published year whose `startsOn ≤ leftOn ≤ endsOn`; if `leftOn` falls in a summer gap, the year that ended just before) is purged once `todayInAlgiers() > endsOn` of year **Y + 1**.
  - `PurgeJob.runOnce(today: string): Promise<{ students: number; interviews: number }>` — in one transaction per adviser: set `specialNeeds = null`, `healthNotes = null`, `isOrphan = null`, `sensitivePurgedAt = now()`; set `confidentialNotes = null` on all their interviews. Restored students (status back to ACTIVE) are skipped because `leftOn` is null. Writes an `auditLog` row `SENSITIVE_DATA_PURGED` with counts only (no names).
  - Scheduled `students.purge` `'0 3 * * *'`.

- [ ] **Step 1: Write the failing tests** — `student who left in year Y is purged after Y+1 ends, not before` (call `runOnce` on the last day of Y+1 → 0, next day → 1); `grades, enrollments and non-confidential interview notes stay`; `restored student is never purged`; `running twice purges nothing new`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement** the job and its registration.
- [ ] **Step 4: Verify** → PASS. **Step 5: Commit** — `feat(students): purge sensitive data one school year after a student leaves`.

---

### Task 22: Offline Interview Notes (2.23)

**Files:**

- Create: `apps/web/vitest.config.ts`, `apps/web/src/lib/offline-casework.ts`, `apps/web/src/lib/offline-casework.test.ts`, `apps/web/src/components/casework/SyncPill.tsx`
- Modify: `apps/web/package.json` (add `vitest@2`, `fake-indexeddb`, `"test": "vitest run"`), `apps/web/src/lib/session.ts` (wipe on sign-out), `apps/api/src/casework/interviews.controller.ts`, `apps/api/src/casework/interviews.service.ts`, `apps/api/test/interviews.e2e.test.ts`, `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`

**Interfaces:**

- Produces (web):
  - `OfflineCasework` in `offline-casework.ts` over native IndexedDB (database `oriachad-casework`, store `drafts`, key `clientSubmissionId`): `saveDraft(d: InterviewDraft): Promise<void>`, `listUnsent(): Promise<InterviewDraft[]>`, `markSent(id: string, interviewId: number): Promise<void>`, `wipe(): Promise<void>`, `syncAll(send: (d) => Promise<{ id: number }>): Promise<{ sent; failed }>`. `InterviewDraft` = the conduct body + `{ clientSubmissionId: string /* crypto.randomUUID() */; interviewId?: number; studentId; savedAt; userId }`.
  - Drafts of another `userId` are ignored and wiped on sign-in of a different user.
  - `SyncPill` shows `غير مُرسَل (n)` while unsent drafts exist; sync runs on `online` event and on page focus.
  - `logout()` calls `wipe()` before redirecting.
- Produces (API):

  - `POST /api/interviews/submit` (`@AdviserScoped`) body `interviewSubmitSchema` = create-or-conduct + `clientSubmissionId: uuid`. If `(adviserId, clientSubmissionId)` exists → **200** with that interview, nothing changed; else create (or conduct the given `interviewId`) → 201. Race-safe through the unique index (catch unique violation → re-read → 200).

- [ ] **Step 1: Write the failing tests**
  - `offline-casework.test.ts` (with `import 'fake-indexeddb/auto'`): `saved draft is listed as unsent`, `markSent hides it`, `wipe empties the store`, `syncAll sends each draft once and keeps failures`, `drafts of another user are not listed`.
  - `interviews.e2e.test.ts`: `replaying clientSubmissionId returns the first interview with 200`; `two concurrent submits with the same id create one interview`.
- [ ] **Step 2: Run to verify they fail** — `pnpm --filter @oriachad/web test src/lib/offline-casework.test.ts` and the API test → FAIL.
- [ ] **Step 3: Implement** store, pill, sign-out wipe, API route.
- [ ] **Step 4: Verify** → PASS. **Step 5: Commit** — `feat(casework): offline interview notes with idempotent submit and wipe at sign-out`.

---

### Task 23: Today Home & Setup Wizard (2.19, 2.20)

**Files:**

- Create: `apps/api/src/dashboard/dashboard.module.ts`, `dashboard.controller.ts`, `dashboard.service.ts`, `apps/api/test/dashboard.e2e.test.ts`, `apps/web/src/components/home/SetupWizard.tsx`
- Modify: `apps/api/src/app.module.ts`, `apps/web/src/app/(app)/page.tsx`

**Interfaces:**

- Produces:

  - `GET /api/dashboard/today` → `TodayView { today: string; interviewsToday: InterviewView[]; tasksThisWeek: ProgramItemView[]; overdueTasks: ProgramItemView[]; staleFollowUps: FollowUpRow[]; gradeProgress: { term: Term; percent: number; locked: boolean } | null; setup: SetupChecklist }`. "This week" = the school week of `todayInAlgiers()`; current term = the term whose dates contain today (else the last ended).
  - `SetupChecklist { profile: boolean /* profile row with phone */; staff: boolean /* ≥ 1 DIRECTOR this year */; students: boolean /* ≥ 1 enrollment this year */; classes: boolean /* every class has breakSlots or headTeacher */; professors: boolean /* ≥ 1 professor_years this year */; yearProgram: boolean /* ≥ 1 program_item this year */ }`; order fixed as listed; the wizard shows the first incomplete step with its link.
  - `GET /api/students/search?q=` (min 2 chars, normalized match on name or matricule, 10 results) — lives in `StudentsController`, used by the home search box.

- [ ] **Step 1: Write the failing tests** — `empty adviser sees all setup steps false`; `each step turns true after its data exists` (one assertion per step); `interviews today uses the Algiers date`; `overdue and this-week tasks`; `stale follow-ups listed`; `search finds أحمد when typing احمد`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Implement** service (queries in `Promise.all`) and controller.
- [ ] **Step 4: Web** — home page: search box, four cards (today's interviews, this week's tasks, overdue, stale follow-ups), grade progress bar, wizard banner until all six are done.
- [ ] **Step 5: Verify** → PASS. **Step 6: Commit** — `feat(dashboard): today home and setup wizard checklist`.

---

### Task 24: Past Schooling Analysis — Conditions Linked to Diagnoses (2.26, bugs 1–3)

Rewritten 2026-11-13. The analysis is opened in September, **before any grades exist this year**, and reads **last year's** annual results, which the adviser imports into the previous year (Task 4 exception + Task 9 import with `term: 'ANNUAL'`). It shows which students, classes, levels, streams, subjects and professors match the admin's conditions, and **every condition leads to an entry of the diagnosis catalogue** (Task 12), so a match carries that diagnosis's supports, procedures and directions and can become a group or an interview. The old script code is not used anywhere: the module, routes, files and step targets say `past-schooling` / `PAST_SCHOOLING`.

Built as decision 0.14 describes: a pure calculation in `shared`, a plain module that loads data and calls it on request, a page with readiness → summary → details. Past years are history only.

#### 24.1 Concepts

- **Condition** — one average band on one metric: `{ metric, min?, max? }`, each bound `{ value, inclusive }`. Example: `10 < MATH ≤ 14` = `{ metric: SUBJECT_AVERAGE MATH, min: { 10, false }, max: { 14, true } }`. Either bound may be absent (`MATH < 10`, `GENERAL ≥ 15`). No fixed words such as "weak": bands only.
- **Metric** — `SUBJECT_AVERAGE(subject)` or `GENERAL_AVERAGE` (unweighted mean of the present marks; coefficients arrive with the stream configs of phase 4).
- **Rule** — `{ target, combine: 'AND' | 'OR', conditions[], diagnosisId, proposeGroup }`. One level of AND/OR; (A AND B) OR C is written as two rules. Example: `10 < MATH ≤ 14 OR 10 < AR ≤ 14` → diagnosis "صعوبات متوسطة في المواد الأساسية".
- **Diagnosis link (required)** — a rule has no name of its own; its title is its diagnosis's category + title. Several rules may point to one diagnosis. A rule without a diagnosis cannot be saved; a diagnosis used by a rule cannot be archived.
- **Target** — what the rule is evaluated on:

  | Target | Metric value |
  |---|---|
  | `STUDENT` | the student's last-year mark (or general average) |
  | `CLASS`, `LEVEL`, `STREAM` | mean of that group's students — grouped by **this year's** class, level and stream (the ones the adviser works with now) |
  | `SUBJECT` | school-wide mean of the subject |
  | `PROFESSOR` | mean of **that professor's own** last-year classes in their subject (bug 2) |

- **Missing data is never 0.** A condition whose mark is missing is *unknown*. `OR`: matches if any known condition is true; else "no data" if any is unknown. `AND`: does not match if any known condition is false; else "no data" if any is unknown. A student with no last-year marks at all is listed as "no data" and counted apart.
- **Finding** — one match: `{ target: { kind, id, labelAr }, ruleId, diagnosis: DiagnosisSnapshot, values: { metricAr, value, inBand }[], whyAr }`. The diagnosis is **copied** (the snapshot interviews already use), so a saved result (3.4) and past-year history never change when the catalogue is edited. `whyAr` example: `الرياضيات 12.50 ∈ ]10، 14] أو العربية 9.00 ∉ ]10، 14]`.
- **Proposed group** — for a `STUDENT` rule with `proposeGroup`, the matched students, one proposal per rule (bug 3).

#### 24.2 Files

- Create (shared): `packages/shared/src/domain/conditions.ts` + `conditions.test.ts` (condition model, evaluation, three-valued AND/OR, text form `10 < MATH ≤ 14 OR …`; reused by term analysis in phase 3); `packages/shared/src/domain/past-schooling/{calculate.ts,calculate.test.ts,readiness.ts,default-rules.ts}`; `packages/shared/src/schemas/analysis-rules.ts` (zod for rules); `packages/shared/src/schemas/past-schooling.ts` (result, finding, readiness types).
- Create (API): `apps/api/src/db/schema/analyses.ts` (`analysis_rules`), `apps/api/src/analyses/analyses.module.ts`, `analyses/rules.service.ts`, `analyses/rules.controller.ts` (admin), `analyses/past-schooling/{past-schooling.service.ts,past-schooling.controller.ts}`, `apps/api/src/db/seed/analysis-rules.ts` (defaults), `apps/api/test/analysis-rules.e2e.test.ts`, `apps/api/test/past-schooling.e2e.test.ts`.
- Create (web): `apps/web/src/app/(app)/analyses/page.tsx` (orientation centre: list of analyses, only past schooling for now), `apps/web/src/app/(app)/analyses/past-schooling/page.tsx`, `apps/web/src/components/analyses/ReadinessBlock.tsx`, `apps/web/src/components/analyses/ConditionEditor.tsx`.
- Modify: `packages/shared/src/domain/enums.ts` (`AnalysisCode` values), `packages/shared/src/schemas/cards.ts` + its test (step targets), `packages/shared/src/menu.ts` + test (`orientation` live → `/analyses`, middle and secondary), `packages/fixtures/src/golden-school.ts` (last-year classes, enrollments and professor assignments), `apps/api/src/admin/diagnoses.service.ts` (refuse archiving a used diagnosis), `apps/web/src/app/(app)/admin/diagnoses/page.tsx` (conditions section), `apps/web/src/app/(app)/program/tasks/[id]/page.tsx` (`ANALYSIS_ROUTES` key), `apps/api/src/app.module.ts`.

#### 24.3 Interfaces

- Consumes: `SchoolYearService.previousYearId()`; `grades` (`term = 'ANNUAL'`, previous year); `enrollments` (current and previous year); `classes` (level, stream); `professor_assignments` (previous year); `diagnoses` + `DiagnosesService.snapshot(id)` (Task 12); `GroupsService.upsertForRule` (Task 19); `InterviewsService.create` (Task 13).
- Produces (schema): `analysis_rules { id, analysis varchar(30) /* 'PAST_SCHOOLING' */, schoolType SchoolType | 'ALL', target varchar(12), combine 'AND' | 'OR', conditions jsonb Condition[], diagnosisId int not null → diagnoses (on delete restrict), proposeGroup boolean default false, position int, archivedAt null, timestamps }`, index `(analysis, schoolType)`. Seeded with default rules for middle and secondary, linked to seeded catalogue entries (seed adds those entries when missing).
- Produces (shared):
  - `evaluateCondition(c, values): boolean | null` and `evaluateRule(rule, values): { match: boolean | null; values }` — `null` = no data.
  - `formatRule(rule, subjectNamesAr): string` (the text form shown to admins and advisers).
  - `calculatePastSchooling(input: PastSchoolingInput, rules: ResolvedRule[]): PastSchoolingResult` — `PastSchoolingInput { students: { id; nameAr; classId; level; stream | null; marks: Record<subject, number | null> }[]; classes: { id; code; level; stream }[]; professorClasses: { professorId; nameAr; subjectCode; studentIds: number[] }[] }`; `ResolvedRule` = rule + its `DiagnosisSnapshot`. Output: `{ findings: Finding[]; byDiagnosis: { diagnosis; findings }[]; proposedGroups: { ruleId; nameAr; diagnosisId; studentIds }[]; noData: { studentIds: number[] } }`. No adviser id, year id or "today" in the input, so bug 1 cannot recur.
  - `pastSchoolingReadiness(counts): ReadinessItem[]` — `ReadinessItem { code; level: 'BLOCKING' | 'WARNING' | 'OK'; count?; fixHref? }`.
- Produces (API):
  - Admin (`@Roles(ADMIN)`, audited `ANALYSIS_RULE_*`): `GET /api/admin/analysis-rules?analysis=&diagnosisId=`, `POST`, `PUT /:id`, `POST /:id/archive`, `POST /preview` (evaluates a draft rule against the golden school, so the admin sees how many would match). Validation: `diagnosisId` required (400 `VALIDATION`, field `diagnosisId`); each condition has at least one bound; `min ≤ max`.
  - `POST /api/admin/diagnoses/:id/archive` → 409 `DIAGNOSIS_IN_USE` (new error code) while an active rule points to it; body lists the rules.
  - `GET /api/analyses/past-schooling` (`@AdviserScoped`, `@AllowPreviousYear`) → `{ readiness: ReadinessItem[]; result: PastSchoolingResult | null }`, calculated on request. Rules used: active ones of `PAST_SCHOOLING` whose `schoolType` is the adviser's or `ALL`. Readiness:

    | Code | Level | Fix link |
    |---|---|---|
    | `NO_PREVIOUS_YEAR` | blocking | — |
    | `NO_CURRENT_ENROLLMENTS` | blocking | student import |
    | `NO_LAST_YEAR_GRADES` | blocking | grade import, previous year, annual |
    | `NO_RULES` | blocking | (admin) |
    | `STUDENTS_WITHOUT_LAST_YEAR_DATA` (count) | warning | — |
    | `NO_PROFESSOR_ASSIGNMENTS_LAST_YEAR` | warning (professor section skipped) | professors |

    On a past-year scope: `readiness: [{ code: 'PAST_YEAR_HISTORY_ONLY' }]`, `result: null` (saved results arrive with 3.4).
  - `POST /api/analyses/past-schooling/groups` `{ ruleId }` → recalculates, then `GroupsService.upsertForRule(tx, scope, { sourceRef: 'PAST_SCHOOLING:<yearId>', ruleKey: String(ruleId), nameAr, studentIds })` and sets the group's `diagnosisId`; accepting twice returns the same group. 404 for a rule that proposes no group.
  - `POST /api/analyses/past-schooling/interviews` `{ studentId, ruleId }` → `InterviewsService.create` with the rule's `diagnosisId` (snapshot and supports come along).
- `AnalysisCode` values become readable keys (`PAST_SCHOOLING`, `TERM_ANALYSIS`, `GUIDANCE_PATHWAY`, `STREAM_FIT`, `STREAM_DISTRIBUTION`, `EDUCATIONAL_ORGANIZATION`, `CLASS_COUNCIL`); a migration rewrites existing `OPEN_ANALYSIS` step targets in `reference_card_steps` and `technical_card_steps` and keeps any `?term=` suffix.

#### 24.4 Steps

- [ ] **Step 1: Rename analysis codes** — failing tests first in `cards.test.ts` (`PAST_SCHOOLING` accepted, old code rejected); change `AnalysisCode`; migration for stored step targets; task page `ANALYSIS_ROUTES`. Commit `refactor(analyses): readable analysis keys for step targets`.
- [ ] **Step 2: Condition model** — failing tests in `conditions.test.ts`:
  - `10 is outside "10 <", 14 is inside "≤ 14", 14.01 is outside`;
  - `a bound may be missing on either side`;
  - `OR matches when one subject is in the band`; `AND needs every subject in the band`;
  - `a missing mark is unknown, not 0: OR with a known match still matches; AND with a known miss does not match; otherwise no data`;
  - `formatRule prints 10 < الرياضيات ≤ 14 أو 10 < العربية ≤ 14`.
  Implement `conditions.ts`.
- [ ] **Step 3: Fixture** — add to the golden school: last-year classes (two 3AM classes), last-year enrollments, two MATH professors (A teaches the weaker class, B the stronger), one student with no last-year marks. Existing fixture tests stay green.
- [ ] **Step 4: Calculation** — failing tests in `past-schooling/calculate.test.ts` (golden school, hand-checked expectations):
  - `bug 1: student, class, level and stream findings fire` — exact student ids for a band rule, checked by hand first;
  - `bug 2: two MATH professors get different findings`;
  - `bug 3: two rules propose two groups; one rule never merges with another`;
  - `every finding carries its diagnosis snapshot and why line`;
  - `two rules on one diagnosis list the student once under it, with both why lines`;
  - `a student with no last-year marks is "no data", never 0`;
  - `class rules use this year's classes`.
  Implement `calculate.ts`, `readiness.ts`, `default-rules.ts`.
- [ ] **Step 5: Rules table and admin API** — failing `analysis-rules.e2e.test.ts`: `rule without diagnosis → 400 field diagnosisId`; `min greater than max → 400`; `preview counts matches`; `archiving a diagnosis used by a rule → 409 DIAGNOSIS_IN_USE`; `advisers cannot reach admin rules` (route audit). Schema `analysis_rules`, `db:generate`, seed, service, controller.
- [ ] **Step 6: Adviser API** — failing `past-schooling.e2e.test.ts`:
  - import golden last-year grades into the previous year (`x-school-year: pastId`, `options.term = 'ANNUAL'`), `GET` → counts equal the calculation test;
  - `no last-year grades → 200 with NO_LAST_YEAR_GRADES blocking and result null`;
  - `past-year scope → PAST_YEAR_HISTORY_ONLY, no recalculation`;
  - `accepting a proposed group twice returns the same group, with diagnosisId set`;
  - `planning an interview from a finding pre-fills the diagnosis snapshot`;
  - `a middle-school adviser never gets secondary-only rules`;
  - owner isolation (another adviser's students never appear; accept → 404).
  Implement service (few queries: students + marks, classes, assignments, rules + snapshots) and controller.
- [ ] **Step 7: Web**
  - `/analyses` (orientation centre): card per analysis, only past schooling active; menu `مركز التوجيه` live for middle and secondary.
  - `/analyses/past-schooling`: `ReadinessBlock` (each problem links to its fix); summary (students matched per diagnosis, "no data" count, classes matched); results **grouped by diagnosis** (category, title, supports), then tabs students / classes / levels / streams / subjects / professors, each row with its why line; per proposed group "إنشاء الفوج"; per student "تخطيط مقابلة".
  - Admin diagnosis page: section "متى يُقترح هذا التشخيص" listing its rules as text, with `ConditionEditor` (target, AND/OR, rows of subject + `<`/`≤` bounds, propose-group switch) and a live preview count.
- [ ] **Step 8: Verify** — typecheck, lint, the whole suite, route audit → PASS. **Commit** — `feat(analyses): past schooling with conditions linked to diagnoses, groups and interviews from findings`.

#### 24.5 Out of scope here

- "Save result" (`analysis_snapshots`) and the diff with the previous saved result — 3.4.
- Weighted averages with coefficients — phase 4 stream configs.
- Nested AND/OR inside one rule — write two rules.
- Printing the official report — with the documents centre (6.1).

### Task 25: Help, Contextual "?" & About (2.28)

**Files:**

- Create: `apps/api/src/db/schema/help.ts`, `apps/api/src/help/help.module.ts`, `help.controller.ts`, `help.service.ts`, `apps/api/src/db/seeds/help.ts`, `apps/api/test/help.e2e.test.ts`, `packages/shared/src/help-keys.ts`, `packages/shared/src/help-keys.test.ts`, `apps/web/src/components/help/HelpButton.tsx`, `apps/web/src/components/shell/AboutDialog.tsx`, `apps/web/src/app/(app)/help/page.tsx`, `apps/web/src/app/(app)/admin/help/page.tsx`, `docs/CHANGELOG.ar.json`
- Modify: `apps/web/src/components/shell/AppShell.tsx`, `apps/api/package.json` (version `0.2.0`), `apps/api/src/app.module.ts`

**Interfaces:**

- Produces:
  - `HELP_SCREENS: Record<string /* route pattern */, string /* screenKey */>` in `help-keys.ts`, one entry for **every launch page** created in Tasks 1–24.
  - `help_articles { id, screenKey unique null, slug unique, titleAr, bodyMd, category, keywords text[], updatedAt }`.
  - `GET /api/help?screenKey=` and `GET /api/help/search?q=` (`@Roles(ADVISER, ADMIN)`, `@AllowInactive` so pending users read sign-up help), normalized search over title, body and keywords; admin CRUD `/api/admin/help`.
  - `GET /api/about` (`@Public`) → `{ version: string /* from apps/api/package.json, set to 0.2.0 */; builtAt: string /* BUILD_TIME env, optional */; changelog: { version; date; itemsAr: string[] }[] }` read from `docs/CHANGELOG.ar.json` bundled at build.
- Seed one article per screen key.

- [ ] **Step 1: Write the failing tests**
  - `help-keys.test.ts`: `every app page has a help key` — glob `apps/web/src/app/**/page.tsx`, map to route patterns, expect each in `HELP_SCREENS` (except `print` sub-pages).
  - `help.e2e.test.ts`: `article by screenKey grades.import`; `search "شطب" finds the students article`; `about returns version 0.2.0`; `seed covers every help key`.
- [ ] **Step 2: Run to verify they fail** → FAIL.
- [ ] **Step 3: Schema** — `help.ts`, `db:generate`; seed.
- [ ] **Step 4: Implement** API, `HelpButton` (reads `usePathname()`, opens a side drawer), About dialog from the user menu, help centre page, admin editor.
- [ ] **Step 5: Verify** → PASS. **Step 6: Commit** — `feat(help): contextual help for every launch screen, help centre and about dialog`.

---

### Task 26: Pilot Dry-Run Test & Launch Checklist (2.27, 2.29)

2.27 (a pilot **with real advisers** on last year's files) and 2.29 (September launch, announcement, old app read-only) are human activities. This task automates what can be automated and writes the checklist for the rest.

**Files:**

- Create: `apps/web/e2e/pilot.spec.ts` (Playwright), `apps/api/test/pilot-flow.e2e.test.ts`, `docs/release/phase2-launch-checklist.md`
- Modify: `docs/planning/Oriachad2-subtasks.md` (tick 2.1–2.28 as they are verified)

**Interfaces:**

- Consumes: everything above.

- [ ] **Step 1: Write `pilot-flow.e2e.test.ts`** (API, one `it` per stage, sharing state in order): sign-up → admin activation (cards copied, trial granted) → profile + staff → student import (classes created) → professor import + assignments → previous-year ANNUAL grades import → TCE002 run `SUCCEEDED` → T1 grade import with a twin confirmation → completeness 100 % → lock T1 → build year program → start/finish a task (journal entry appears) → schedule + conduct an interview via `/submit` twice (one interview) → open follow-up, timeline → annual journal report non-empty → dashboard setup checklist all true. Every response is asserted for its expected status; nothing else.
- [ ] **Step 2: Run it** — `pnpm --filter @oriachad/api test test/pilot-flow.e2e.test.ts`. Fix any cross-module defect in the task that owns it (with a regression test there), not in this file.
- [ ] **Step 3: Write `apps/web/e2e/pilot.spec.ts`** — the same journey through the UI for: sign-up, student import, grade import with the unmatched-student panel, interview offline (`context.setOffline(true)`, save, go online, pill disappears, one interview listed). Run `pnpm --filter @oriachad/web test:e2e`.
- [ ] **Step 4: Write `docs/release/phase2-launch-checklist.md`** with owner and date columns: pilot advisers chosen (3–5, mix of middle/secondary) and their real files collected; pilot feedback triaged; production backup/restore rehearsed; SMTP live with SPF/DKIM; admin publishes 2027/2028 year, reference cards and catalogue; help articles reviewed by an adviser; announcement text (Arabic) for the old app; old app switched to read-only for past years; rollback plan.
- [ ] **Step 5: Verify** — `pnpm test && pnpm typecheck && pnpm lint && pnpm test:e2e` → all PASS.
- [ ] **Step 6: Commit** — `test(pilot): end-to-end pilot journey and phase 2 launch checklist`.
