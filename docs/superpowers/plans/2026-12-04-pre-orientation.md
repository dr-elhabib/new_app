# Pre-orientation (التوجيه المسبق) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the end-to-end Pre-orientation (التوجيه المسبق) feature—admin stream profiles, student desires (grid + Excel import), pure proposal/two-round deferred-acceptance distribution/rules engine, adviser workspace (`/orientation/pre` with ف1/ف2 stations, overrides, what-if, finalize/reopen), `ORIENTATION` card part, and Typst minutes.

**Architecture:** All domain logic (classification, Stage 1 proposal, Stage 2 student-proposing deferred acceptance, `STREAM_FIT` rule metrics, and station diff) lives as pure functions in `@oriachad/shared` so both the NestJS API (authoritative at generate/finalize) and the Next.js browser (instant override/what-if recomputation from frozen `inputs`) run the exact same code. Persistence uses per-adviser, per-year PostgreSQL tables via Drizzle ORM with optimistic concurrency (`version`), idempotent `inputs_version` generation, and an append-only `orientation_draft_history` table that serves all downstream consumers.

**Tech Stack:** TypeScript, `@oriachad/shared` (Zod, Vitest), NestJS + Drizzle ORM + PostgreSQL (`apps/api`), Next.js App Router + React (`apps/web`), Typst (`apps/api/src/typst`).

**Spec:** [`docs/superpowers/specs/2026-12-04-pre-orientation-design.md`](../specs/2026-12-04-pre-orientation-design.md) (depends on [`2026-12-04-streams-and-specialties-design.md`](../specs/2026-12-04-streams-and-specialties-design.md))

## Global Constraints

- **Standards:** Follow `GEMINI.md`, `.claude/skills/clean-code-backend/SKILL.md`, and `.claude/skills/clean-code-frontend/SKILL.md`. Zero `any`, zero new `eslint-disable`/`@ts-ignore`/`.skip`.
- **Shared rebuild:** Whenever `packages/shared` changes, run `pnpm --filter @oriachad/shared build` before checking `apps/api` or `apps/web`.
- **Tenant scoping:** Every adviser query and mutation is scoped by `adviserId` (backend skill §5). No cross-adviser locks.
- **Missing data is `null`, never `0`:** `weightedTermAverage` must have `complete === true` for a stream profile average; any missing profile subject yields `null` → `INCOMPLETE`.
- **Unit of orientation:** Every wish, profile, setting, proposal, placement, override, and cut-off is keyed by `orientation_options.id` (`optionId`), never bare `stream_code` (specialties replace their parent stream `TM`/`LE`).
- **Age reference date:** `31 December` of the school year's first calendar year (never `new Date()`).
- **Previous repeats:** `enrollments.repeat_count` means repeats *before* this year; eligibility check is `repeatCount < maxRepeats` (strict `<`).
- **No invented seeds:** Do not invent `orientation_options` coefficients or thresholds in seeds; readiness blocks when a `STREAM` option lacks a profile.
- **Definition of done:** `pnpm --filter @oriachad/<pkg> typecheck && lint && test` exits `0` for `shared`, `api`, and `web`.

## Review Focus

- **Proposal override displaced in full stream:** A student with a `PROPOSAL` override to a stream they never wished for, when that stream is full, competes by priority and if displaced falls back to their remaining satisfied wishes (never treated as a fixed `PLACEMENT` override and never dropped).
- **`STATUS` override on incomplete/no-wishes student:** A `STATUS` override only promotes `EXPECTED_REPEAT`/`EXPECTED_LEAVE` to `candidate`; if that student still lacks marks or wishes, Stage 0 still classifies them as `INCOMPLETE` or `NO_WISHES`.
- **Unoffered specialty toggled off with existing desires or `0` seats:** Toggling off an unoffered specialty is blocked (or flagged in readiness) while `desires` still reference it; an enabled option with `0` seats places no one in Stage 2 (admitted = `0`, student = `WAITING`) unless a `PLACEMENT` override is applied.
- **`STREAM_FIT` rules on vocational or out-of-range wish `N`:** `WISH_PROFILE { wish: N }` and `WISH_PROFILE_RANK { wish: N }` evaluate to `null` (three-valued logic: no finding, never `0` or crash) when wish `N` is vocational or `N > wishes.length`.
- **Concurrent generate/override in two tabs:** Sending a stale `version` on settings/override/finalize returns `409 Conflict` instead of overwriting; concurrent `generate` with unchanged `inputs_version` (and `force !== true`) returns the existing draft idempotently.

---

### Task 1: Shared Enums & `STREAM_FIT` Rules Schema

**Files:**
- Modify: `packages/shared/src/domain/enums.ts`
- Modify: `packages/shared/src/domain/conditions.ts`
- Modify: `packages/shared/src/schemas/analysis-rules.ts`
- Modify: `apps/web/src/components/cards/CardStepTargetPicker.tsx`
- Test: `packages/shared/src/domain/conditions.test.ts`
- Test: `packages/shared/src/schemas/analysis-rules.test.ts` (create if absent, or add to existing rule tests)

**Interfaces:**
- Produces:
  - `AnalysisCode` without `STREAM_DISTRIBUTION`
  - `Metric` variants:
    - `{ kind: 'WISH_PROFILE'; wish: number }` (bounds `0..20`)
    - `{ kind: 'WISH_PROFILE_RANK'; wish: number }` (bounds `1..10`)
    - `{ kind: 'GRANTED_WISH' }` (bounds `0..10`)
    - `{ kind: 'WISH_SATISFIED_RATE'; wish: number }` (bounds `0..100`)
  - `MetricValues` optional fields: `wishProfiles?: Record<number, number | null>`, `wishProfileRanks?: Record<number, number | null>`, `grantedWish?: number | null`, `wishSatisfiedRates?: Record<number, number | null>`
  - `STREAM_FIT_ALLOWED_TARGETS = ['STUDENT', 'CLASS', 'LEVEL', 'STREAM'] as const`

- [ ] **Step 1: Write failing tests for new `STREAM_FIT` metrics and rule validation**

Add tests in `packages/shared/src/domain/conditions.test.ts` covering:
- `evaluateCondition` for `WISH_PROFILE { wish: 1 }`, `WISH_PROFILE_RANK { wish: 2 }`, `GRANTED_WISH`, and `WISH_SATISFIED_RATE { wish: 1 }`.
- Missing/vocational wish returns `null` (never `0`).
- `conditionSchema` rejects out-of-range bounds (`WISH_PROFILE_RANK` min `< 1`, `GRANTED_WISH` min `< 0`, `WISH_PROFILE` max `> 20`, `WISH_SATISFIED_RATE` max `> 100`).
- `analysisRuleInputSchema` rejects `STREAM_FIT` metrics on `TERM_ANALYSIS`/`PAST_SCHOOLING`, rejects `STREAM_FIT` with target `ESTABLISHMENT`/`SUBJECT`/`PROFESSOR`, and rejects `WISH_SATISFIED_RATE` with target `STUDENT`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @oriachad/shared test -- conditions`
Expected: FAIL (unknown metric kinds / missing enum changes).

- [ ] **Step 3: Update `enums.ts`, `conditions.ts`, `analysis-rules.ts`, and `CardStepTargetPicker.tsx`**

- Remove `STREAM_DISTRIBUTION` from `AnalysisCode` in `packages/shared/src/domain/enums.ts` and from `ANALYSIS_LABELS` in `apps/web/src/components/cards/CardStepTargetPicker.tsx`.
- Extend `Metric`, `MetricValues`, `METRIC_BOUND_RANGE`, `conditionSchema`, `valueOf`, and label formatters in `packages/shared/src/domain/conditions.ts`.
- Extend `analysisRuleInputSchema` in `packages/shared/src/schemas/analysis-rules.ts` to enforce `STREAM_FIT`-only metrics, group-only `WISH_SATISFIED_RATE`, and `STREAM_FIT` allowed targets (`STUDENT`, `CLASS`, `LEVEL`, `STREAM`).

- [ ] **Step 4: Build `@oriachad/shared` and run tests + typecheck**

Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared apps/web/src/components/cards/CardStepTargetPicker.tsx
git commit -m "feat(shared): add STREAM_FIT rule metrics and remove STREAM_DISTRIBUTION"
```

---

### Task 2: Database Schema & Migration

**Files:**
- Create: `apps/api/src/db/schema/orientation.ts`
- Modify: `apps/api/src/db/schema/index.ts`
- Generate: `apps/api/src/db/migrations/0069_*.sql`

**Interfaces:**
- Produces Drizzle tables & exported types in `apps/api/src/db/schema/orientation.ts`:
  - `orientationOptions` (`id`, `levelCode`, `sourceStreamCode` nullable, `type` `'STREAM' | 'VOCATIONAL_EDUCATION' | 'VOCATIONAL_TRAINING'`, `targetStreamId` nullable FK `streams.id`, `targetSpecialtyId` nullable FK `specialties.id`, `nameAr`, `orderIndex`)
  - `streamProfiles` (`optionId` PK FK `orientationOptions.id` onDelete cascade, `defaultThreshold` real/numeric, `updatedAt`)
  - `streamProfileSubjects` (`id`, `optionId` FK `streamProfiles.optionId` onDelete cascade, `subjectCode` FK `subjects.code`, `coefficient` integer; unique `(optionId, subjectCode)`)
  - `desires` (`id`, `adviserId` FK `users.id` onDelete cascade, `schoolYearId` FK `schoolYears.id` onDelete cascade, `studentId` FK `students.id` onDelete cascade, `rank` integer, `optionId` FK `orientationOptions.id`, `updatedAt`; unique `(adviserId, schoolYearId, studentId, rank)` and `(adviserId, schoolYearId, studentId, optionId)`)
  - `orientationSettings` (`id`, `adviserId`, `schoolYearId`, `body` jsonb, `version` integer default 1, `updatedAt`; unique `(adviserId, schoolYearId)`)
  - `orientationDrafts` (`id`, `adviserId`, `schoolYearId`, `station` `'T1' | 'T1T2'`, `status` `'DRAFT' | 'FINAL'`, `version` integer default 1, `inputsVersion` timestamp, `generatedAt`, `finalizedAt` nullable, `inputs` jsonb, `result` jsonb; unique `(adviserId, schoolYearId, station)`)
  - `orientationOverrides` (`id`, `draftId` FK `orientationDrafts.id` onDelete cascade, `studentId` FK `students.id` onDelete cascade, `phase` `'PROPOSAL' | 'PLACEMENT' | 'STATUS'`, `optionId` nullable FK `orientationOptions.id`, `reasonAr` text, `updatedAt`; unique `(draftId, studentId, phase)`)
  - `orientationDraftHistory` (`id`, `adviserId`, `schoolYearId`, `station`, `draftId` FK `orientationDrafts.id` onDelete cascade, `version` integer, `finalizedAt`, `inputs` jsonb, `result` jsonb; index `(adviserId, schoolYearId, station, finalizedAt)`)

- [ ] **Step 1: Create `apps/api/src/db/schema/orientation.ts` and export from `index.ts`**

Define all 8 tables with indexes, unique constraints, and `onDelete: 'cascade'` on adviser/year/draft foreign keys.

- [ ] **Step 2: Generate Drizzle migration**

Run: `pnpm --filter @oriachad/api db:generate` (or `drizzle-kit generate` per `apps/api/package.json`).
Verify the generated SQL migration in `apps/api/src/db/migrations/` matches the 8 tables and constraints cleanly.

- [ ] **Step 3: Typecheck `apps/api`**

Run: `pnpm --filter @oriachad/api typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/db/schema/orientation.ts apps/api/src/db/schema/index.ts apps/api/src/db/migrations/
git commit -m "feat(api): add pre-orientation database schema and migration"
```

---

### Task 3: Pure Pre-Orientation Domain Engine (`@oriachad/shared`)

**Files:**
- Create: `packages/shared/src/schemas/pre-orientation.ts`
- Create: `packages/shared/src/domain/pre-orientation/types.ts`
- Create: `packages/shared/src/domain/pre-orientation/profiles.ts`
- Create: `packages/shared/src/domain/pre-orientation/classify.ts`
- Create: `packages/shared/src/domain/pre-orientation/propose.ts`
- Create: `packages/shared/src/domain/pre-orientation/distribute.ts`
- Create: `packages/shared/src/domain/pre-orientation/rules.ts`
- Create: `packages/shared/src/domain/pre-orientation/diff.ts`
- Create: `packages/shared/src/domain/pre-orientation/calculate.ts`
- Create: `packages/shared/src/domain/pre-orientation/readiness.ts`
- Modify: `packages/shared/src/index.ts`
- Test: `packages/shared/src/domain/pre-orientation/calculate.test.ts`

**Interfaces:**
- Produces:
  - `calculatePreOrientation(input: PreOrientationInput): PreOrientationResult`
  - `diffPreOrientationStations(f1: PreOrientationResult, f2: PreOrientationResult): PreOrientationStationDiff`
  - `computePreOrientationReadiness(input: PreOrientationReadinessInput): ReadinessItem[]`
  - `computeAgeAtReferenceDate(birthDate: string, referenceDate: string): number`
  - `ageReferenceDateForSchoolYear(startYear: number): string` (`YYYY-12-31`)
  - All Zod schemas in `packages/shared/src/schemas/pre-orientation.ts` for desires, profiles, settings, overrides, and responses.

- [ ] **Step 1: Write failing golden & property tests in `packages/shared/src/domain/pre-orientation/calculate.test.ts`**

Include all 12+ golden tests from spec §9 plus the Review Focus tests:
1. Full stream evicts the **lowest**-priority admitted student (never highest).
2. `EXPECTED_REPEAT` and `EXPECTED_LEAVE` are separate; neither is distributed.
3. Missing subject mark (`weightedTermAverage.complete === false`) or missing general average → `INCOMPLETE`, never `0`.
4. Never places a student in an unwished stream; partial wish rankings never crash.
4b. Vocational wishes skipped for candidates; proposed only to `EXPECTED_LEAVE` (first vocational wish in rank order), never `EXPECTED_REPEAT`; with `maxRepeats = 1` and `repeatCount = 1`, student is `EXPECTED_LEAVE`.
5. `seats <= 0` → `0` seats, no crash.
6. 4AM repeaters do not reduce 1AS seats (settings `reservedSeats` is per target option).
7. Property test: shuffling `input.students` produces identical `placements`, `proposals`, `cutoffs`, and `status` counts.
8. Round 2 never displaces a Round 1 placement.
9. Student rules fire only on matching students; each finding carries `whyAr`; vocational/out-of-range wish `N` returns `null` (no finding).
10. Age computed at `YYYY-12-31` reference date, not `new Date()`.
11. Students without wishes → `NO_WISHES`.
12. `PROPOSAL` override to an unwished stream enters Round 1 as first satisfied wish and can be displaced if full; `PLACEMENT` override fixes seat in Stage 2 even above capacity (emits capacity warning); `STATUS` override only promotes `EXPECTED_REPEAT`/`EXPECTED_LEAVE` to `candidate` (still `INCOMPLETE`/`NO_WISHES` if missing data).
13. `0` seats on an enabled unoffered specialty leaves non-overridden students `WAITING`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @oriachad/shared test -- pre-orientation`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement pure modules and schemas**

- `types.ts` & `schemas/pre-orientation.ts`: input/output types (`PreOrientationInput`, `PreOrientationResult`, `StudentOrientationRow`, `StreamDistributionSummary`, `PreOrientationOverride`, `PreOrientationSettingsBody`, etc.).
- `profiles.ts`: station mark averaging (`T1` vs mean of `T1` and `T2` where both must be non-null) and profile average via `weightedTermAverage` requiring `complete === true`.
- `classify.ts`: Stage 0 (`NO_WISHES`, `INCOMPLETE`, `EXPECTED_REPEAT`, `EXPECTED_LEAVE`, `NO_STREAM_WISH`, `candidate`) + `STATUS` override handling.
- `propose.ts`: Stage 1 walk in rank order (skipping vocational wishes for candidates; stopping on unknown profile → `INCOMPLETE`; `NO_PROPOSAL` if none meets threshold; `PROPOSAL` override; Arabic `whyAr` line).
- `distribute.ts`: Stage 2 fixed `PLACEMENT` overrides (with over-capacity flag), Round 1 deferred acceptance (candidates with proposal, satisfied wishes with `PROPOSAL` override first), Round 2 deferred acceptance on remaining seats (Round 1 unplaced + `NO_PROPOSAL`, untried stream wishes), priority comparator `(profileAvg desc, generalAvg desc, birthDate desc [younger first], studentId asc)`, `WAITING` for unplaced, per-stream cut-offs, and Arabic `whyAr` lines.
- `rules.ts`: evaluate `AnalysisRule`s using `evaluateRule` with `WISH_PROFILE`, `WISH_PROFILE_RANK`, `GRANTED_WISH`, `WISH_SATISFIED_RATE`, `GENERAL_AVERAGE`, `SUBJECT_AVERAGE`, plus `ProposedGroup` generation.
- `diff.ts`: compare ف1 and ف2 finalized/draft results per student.
- `readiness.ts`: profiles present, settings filled, grades complete per class, wishes completeness, unoffered options with desires, incomplete students.
- `calculate.ts`: compose Stage 0 → Stage 1 → Stage 2 → Rules, and export everything from `packages/shared/src/index.ts`.

- [ ] **Step 4: Build `@oriachad/shared` and run all tests**

Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test`
Expected: PASS (all golden & property tests green).

- [ ] **Step 5: Commit**

```bash
git add packages/shared
git commit -m "feat(shared): implement pure pre-orientation engine and golden tests"
```

---

### Task 4: Admin Orientation Options & Stream Profiles (API + `/admin` UI)

**Files:**
- Create: `apps/api/src/orientation/orientation-admin.repository.ts`
- Create: `apps/api/src/orientation/orientation-admin.service.ts`
- Create: `apps/api/src/orientation/orientation-admin.controller.ts`
- Create: `apps/api/src/orientation/orientation.module.ts`
- Modify: `apps/api/src/app.module.ts`
- Create: `apps/web/src/services/orientation-admin.service.ts`
- Create: `apps/web/src/app/(admin)/admin/orientation-profiles/page.tsx` (and client component)
- Modify: Admin navigation to link `/admin/orientation-profiles`
- Test: `apps/api/src/orientation/orientation-admin.service.test.ts`

**Interfaces:**
- Produces API endpoints (admin-guarded):
  - `GET /admin/orientation/options` → list `orientation_options` joined with `stream_profiles` & `stream_profile_subjects`
  - `PUT /admin/orientation/profiles/:optionId` → upsert `stream_profiles` (bumping `updatedAt`) and replace `stream_profile_subjects` in one transaction
  - `POST /admin/orientation/profiles/:optionId/copy-from/:sourceOptionId` → copy subjects & coefficients from a sibling specialty

- [ ] **Step 1: Write failing API service tests**

Test in `orientation-admin.service.test.ts`:
- Upserts profile threshold and subjects transactionally and bumps `updatedAt`.
- Rejects vocational option profile creation (`400`).
- Copies sibling specialty profile subjects/coefficients cleanly.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test -- orientation-admin`
Expected: FAIL.

- [ ] **Step 3: Implement API repository, service, controller, and admin UI**

- Backend follows controller → service → repository → Drizzle with Zod validation.
- Admin page under `/admin/orientation-profiles` lists `STREAM` orientation options grouped by `(levelCode, sourceStreamCode)` with inline threshold + subject/coefficient editor and a "Copy from sibling specialty" action.

- [ ] **Step 4: Run API & Web checks**

Run: `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test -- orientation-admin && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/orientation apps/api/src/app.module.ts apps/web/src/services/orientation-admin.service.ts apps/web/src/app/\(admin\)
git commit -m "feat(orientation): add admin orientation options and stream profiles"
```

---

### Task 5: Student Desires (API + Excel Import + Grid UI)

**Files:**
- Create: `packages/shared/src/imports/desires.ts`
- Create: `apps/api/src/orientation/desires.repository.ts`
- Create: `apps/api/src/orientation/desires.service.ts`
- Create: `apps/api/src/orientation/desires.controller.ts`
- Create: `apps/api/src/orientation/desires-import.def.ts`
- Modify: `apps/api/src/orientation/orientation.module.ts` & `apps/api/src/imports/` registry
- Create: `apps/web/src/services/desires.service.ts`
- Create: `apps/web/src/app/(app)/orientation/desires/page.tsx` (+ grid component)
- Modify: App navigation (Orientation menu → "الرغبات")
- Test: `packages/shared/src/imports/desires.test.ts`, `apps/api/src/orientation/desires.service.test.ts`

**Interfaces:**
- Produces API endpoints (adviser-scoped, `4AM`/`1AS` classes only):
  - `GET /orientation/desires?classId=…` → `{ students, allowedOptions, completeness: { filled, total, missingStudents } }`
  - `PUT /orientation/desires/class/:classId` → validates (no duplicate option per student, contiguous ranks `1..k`, min 1 wish when non-empty, only allowed options for level/source stream) and replaces class desires in one transaction
  - `GET /orientation/desires/template/:classId` → Excel template download with pre-filled students and option drop-downs
  - Excel import registered in existing import registry (`check` → `commit`)

- [ ] **Step 1: Write failing tests for desires validation and Excel parsing**

Test:
- Rejects duplicate options for same student, non-contiguous ranks (`[1, 3]`), or disallowed option for student's level/source stream.
- Rejects class belonging to another adviser (`404`/`403`) or non-`4AM`/`1AS` class.
- Parses valid Excel rows and flags unknown option names or duplicate wishes during `check`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @oriachad/shared test -- desires && pnpm --filter @oriachad/api test -- desires`
Expected: FAIL.

- [ ] **Step 3: Implement shared Excel parser, API desires module, and web grid page**

- Support toggling unoffered specialty options for 1AS → 2AS transfer students in the desires/settings flow; block toggling off an unoffered option if active-year `desires` already reference it.
- Implement `/orientation/desires` class selector, completeness badge (`38/40` + missing student names), per-student rank drop-downs, single-request class save, and Excel export/import actions.

- [ ] **Step 4: Build shared & run checks**

Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared test -- desires && pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api test -- desires && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared apps/api/src/orientation apps/api/src/imports apps/web/src/services/desires.service.ts apps/web/src/app/\(app\)/orientation
git commit -m "feat(orientation): add student desires grid, API, and Excel import"
```

---

### Task 6: Pre-Orientation Workspace API (Settings, Drafts, Overrides, Finalize, Reopen)

**Files:**
- Create: `apps/api/src/orientation/pre-orientation.repository.ts`
- Create: `apps/api/src/orientation/pre-orientation.service.ts`
- Create: `apps/api/src/orientation/pre-orientation.controller.ts`
- Modify: `apps/api/src/orientation/orientation.module.ts`
- Test: `apps/api/src/orientation/pre-orientation.service.test.ts`

**Interfaces:**
- Produces API endpoints (adviser-scoped):
  - `GET /orientation/pre?station=T1|T1T2` → returns `{ readiness, settings, draft (if exists), latestFinalized (from orientation_draft_history), isStale, f1FinalizedResult (for diff when station=T1T2) }` (no auto-run!)
  - `PUT /orientation/pre/settings` → optimistic concurrency (`version`), returns `409` on mismatch
  - `POST /orientation/pre/generate` (`{ station, force? }`) → synchronous single-tx generate; computes `inputsVersion`; if existing draft has matching `inputsVersion` and `!force`, returns existing draft idempotently; if `status === 'FINAL'`, returns `409` (must reopen first); re-applies surviving overrides and flags invalid ones
  - `PUT /orientation/pre/overrides` (`{ station, studentId, phase, optionId?, reasonAr, version }`) → optimistic concurrency (`409` on mismatch), stores only the override row (never rewrites draft JSON)
  - `DELETE /orientation/pre/overrides/:overrideId` (`?version=…`)
  - `POST /orientation/pre/finalize` (`{ station, version }`) → recomputes server-side, freezes `result`, sets `FINAL`, appends to `orientation_draft_history`, recomputes `AnalysisCardsService.compute(scope)`, marks `OPEN_ANALYSIS STREAM_FIT` complete (`'T1'` → `Term.T1`, `'T1T2'` → `Term.T2`)
  - `POST /orientation/pre/reopen` (`{ station, version }`) → sets draft back to `'DRAFT'` without touching `orientation_draft_history`

- [ ] **Step 1: Write failing tests for workspace API**

Cover:
- `GET` returns readiness only without generating a draft.
- `generate` is idempotent when `inputsVersion` is unchanged; rejects modifying a `FINAL` draft.
- `settings` / `overrides` / `finalize` return `409` on stale `version`.
- `finalize` appends to `orientation_draft_history`, calls `AnalysisCardsService.compute`, and marks `OPEN_ANALYSIS STREAM_FIT` complete (`T1`/`T2`).
- `reopen` sets draft to `DRAFT` while `latestFinalized` still reads from `orientation_draft_history`.
- Adviser B cannot read or mutate Adviser A's drafts/settings/overrides.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @oriachad/api test -- pre-orientation`
Expected: FAIL.

- [ ] **Step 3: Implement repository, service, and controller**

Follow `clean-code-backend` (Unit of Work / `withTransaction`, adviser scoping, no Drizzle imports in controller).

- [ ] **Step 4: Run API checks**

Run: `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test -- pre-orientation`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/orientation
git commit -m "feat(api): add pre-orientation workspace settings, drafts, overrides, and finalize API"
```

---

### Task 7: Pre-Orientation Workspace UI (`/orientation/pre`)

**Files:**
- Create: `apps/web/src/services/pre-orientation.service.ts`
- Create: `apps/web/src/app/(app)/orientation/pre/page.tsx`
- Create: `apps/web/src/components/orientation/PreOrientationReadiness.tsx`
- Create: `apps/web/src/components/orientation/PreOrientationSettings.tsx`
- Create: `apps/web/src/components/orientation/PreOrientationResults.tsx`
- Create: `apps/web/src/components/orientation/PreOrientationWhatIfDrawer.tsx`
- Create: `apps/web/src/components/orientation/PreOrientationDiff.tsx`
- Modify: App navigation (Orientation menu → "التوجيه المسبق")
- Test: `apps/web/src/app/(app)/orientation/pre/page.test.tsx`

**Interfaces:**
- Consumes `pre-orientation.service.ts` and `@oriachad/shared` (`calculatePreOrientation`, `diffPreOrientationStations`).

- [ ] **Step 1: Write failing component/page tests**

Test in `page.test.tsx`:
- Opening `/orientation/pre` shows readiness and disables `توليد` when blocking readiness items exist (no auto-run).
- Clicking `توليد` calls `generate` and renders the three views (proposals with `whyAr`, distribution per stream + placements, diagnoses).
- Changing seats in the What-If drawer recomputes client-side via `calculatePreOrientation` without calling the API until `Apply` is clicked.
- Shows stale notice when `isStale === true` and reopened banner when `draft.status === 'DRAFT'` with an existing `latestFinalized`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @oriachad/web test -- orientation/pre`
Expected: FAIL.

- [ ] **Step 3: Implement service, page, and components**

- Follow `clean-code-frontend` (service → component/context, RTL/a11y, reuse term-analysis group/interview action modals).
- Wire station switch (`ف1` / `ف2`), override modal (with required `reasonAr`), `ف1 → ف2` diff tab/banner, finalize, reopen, and print minutes button.

- [ ] **Step 4: Run Web checks**

Run: `pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test -- orientation/pre`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/services/pre-orientation.service.ts apps/web/src/app/\(app\)/orientation apps/web/src/components/orientation
git commit -m "feat(web): add pre-orientation workspace UI and client-side what-if"
```

---

### Task 8: `ORIENTATION` Analysis Card Part

**Files:**
- Modify: `packages/shared/src/schemas/analysis-cards.ts`
- Create: `packages/shared/src/domain/analysis-cards/orientation-part.ts`
- Create: `packages/shared/src/domain/analysis-cards/orientation-part.test.ts`
- Modify: `packages/shared/src/domain/analysis-cards/calculate.ts`
- Modify: `packages/shared/src/index.ts`
- Modify: `apps/api/src/cards/analysis-cards.service.ts` (feed latest finalized rows from `orientation_draft_history` into `CardComputeInput`)
- Modify: `apps/web/src/components/analyses/cards/part-renderers.tsx`

**Interfaces:**
- Produces:
  - `OrientationPartData` in `packages/shared/src/schemas/analysis-cards.ts`
  - `orientationPart: CardPartProducer` (`key: 'ORIENTATION'`, `scopes: ['STUDENT', 'CLASS', 'LEVEL', 'STREAM', 'ESTABLISHMENT']`)

- [ ] **Step 1: Write failing tests for `orientationPart`**

Test in `orientation-part.test.ts`:
- Empty/missing finalized drafts → no parts emitted (graceful empty handling).
- `STUDENT` scope includes per-station wishes, profiles, proposal, placement, and overrides.
- `CLASS`, `LEVEL`, `STREAM` (secondary only, summing parent stream's specialty options), and `ESTABLISHMENT` scopes aggregate counts per status and per placed stream.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test -- orientation-part`
Expected: FAIL.

- [ ] **Step 3: Implement `orientation-part.ts`, register in `calculate.ts`, wire `AnalysisCardsService` & `part-renderers.tsx`**

- Only finalized drafts from `orientation_draft_history` are passed into `CardComputeInput`.
- Rebuild `@oriachad/shared` before checking `api` and `web`.

- [ ] **Step 4: Run full workspace checks**

Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared test && pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api test && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared apps/api/src/cards apps/web/src/components/analyses/cards/part-renderers.tsx
git commit -m "feat(cards): add ORIENTATION analysis card part producer and renderer"
```

---

### Task 9: Official Minutes (Typst), Load Check & Planning Docs

**Files:**
- Create: `apps/api/src/typst/templates/pre-orientation-minutes.typ`
- Modify: `apps/api/src/typst/template-data.ts` & `apps/api/src/typst/typst.controller.ts` (or orientation print endpoint)
- Create: `apps/api/src/orientation/pre-orientation-minutes.test.ts`
- Create: `apps/api/scripts/load-test-pre-orientation.ts` (local 1,000-adviser concurrent `generate` + `override` benchmark script)
- Modify: `docs/planning/Oriachad2-phase0-decisions.md` & `docs/planning/Oriachad2-subtasks.md` (record 0.3 resolved, 0.4 amended, merge 4.3/4.5 per spec §10)

**Interfaces:**
- Produces `GET /orientation/pre/minutes?station=T1|T1T2` (PDF from latest finalized `orientation_draft_history` row; returns `409` if never finalized).

- [ ] **Step 1: Write failing Typst minutes test**

Test in `pre-orientation-minutes.test.ts`:
- Renders valid PDF bytes for a finalized station.
- Marks `خارج الرغبات` for out-of-wishes overrides, notes modified thresholds, and lists vocational options per option without seats.
- Rejects (`409`) when no finalized draft exists in `orientation_draft_history`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test -- pre-orientation-minutes`
Expected: FAIL.

- [ ] **Step 3: Implement Typst template, endpoint, load-check script, and planning doc updates**

- Build `pre-orientation-minutes.typ` ("محضر إجراء عملية التوجيه المسبق").
- Run load check against local stack with 1,000 advisers seeded and verify p95 `generate <= 1s`, p95 `override <= 150ms`, and `0` 5xx responses.
- Update `Oriachad2-phase0-decisions.md` and `Oriachad2-subtasks.md` per spec §10.

- [ ] **Step 4: Run full Definition of Done across all three packages**

```bash
pnpm --filter @oriachad/shared build && \
pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test && \
pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test && \
pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test
```
Expected: All exit `0`.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/typst apps/api/src/orientation apps/api/scripts docs/planning
git commit -m "feat(orientation): add pre-orientation minutes, load check, and decision updates"
```
