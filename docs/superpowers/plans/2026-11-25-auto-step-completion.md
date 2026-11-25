# Automatic Step Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement real-time (`AppEvents`) and self-healing (`start()`/`get()`/`done()`) automatic step completion across `CHECK`, `OPEN_ANALYSIS`, `DOWNLOAD`, and `SCREEN_LINK` steps (excluding `LESSON_PLAN`), with structured target pickers in card editors.

**Architecture:** `CommonModule` hosts a `StepCheckRegistry` (one handler per `CardStepKind` or `StepCheck` key) and typed `AppEvents` contracts, preventing circular imports between `ProgramsModule` and domain modules. `StepAutomationListener` reacts to committed domain events in real time, while `TasksService.evaluateAutoSteps()` runs a dependency-aware fixed-point loop on `start()`, `get()`, and `done()`.

**Tech Stack:** TypeScript, Zod (`@oriachad/shared`), NestJS 10, Drizzle ORM + PostgreSQL (`apps/api`), Next.js App Router + React + Vitest/Testing Library (`apps/web`).

**Spec:** `docs/superpowers/specs/2026-11-25-auto-step-completion-design.md`

## Global Constraints
- `packages/shared` must be rebuilt (`pnpm --filter @oriachad/shared build`) before typechecking/testing `apps/api` or `apps/web`.
- All `@oriachad/shared` types and schemas are the single source of truth; never redeclare server types in `apps/web`.
- `*.controller.ts` must never import `drizzle-orm` or `db`; validate at the edge with `ZodValidationPipe` and `ParseIntPipe`; enforce `@AdviserScoped()` + `OwnerScope`.
- Multi-table/multi-row writes run inside `UnitOfWork`; repositories accept `Executor` (`tx`) as first parameter and enforce owner scoping.
- `apiFetch` is only imported in `apps/web/src/services/**` and `apps/web/src/lib/**`.
- No `any`, `@ts-ignore`, `@ts-expect-error`, or `eslint-disable`; RTL-first logical CSS properties (`ps`/`pe`, `text-start`).
- `LESSON_PLAN` automation is out of scope and remains manual.

## Review Focus
- **Prerequisite bypass:** A `CHECK` or `OPEN_ANALYSIS` step whose `dependsOnPositions` are incomplete must remain locked even when its underlying condition is already true; once the prerequisite finishes, it must cascade in the same evaluation pass.
- **Live rollback vs. sticky:** If term grades drop below 100% while a task is `IN_PROGRESS`, an `AUTO`-completed `grades.complete` step must revert to pending (`doneOn = null`); if an adviser manually completed a step (`MANUAL`), or if the step is `OPEN_ANALYSIS`/`DOWNLOAD`, it must not revert.
- **Frozen `DONE` tasks:** Events arriving after a task is marked `DONE` (or while `PLANNED`) must never mutate its `task_step_snapshots`.
- **Cross-tenant isolation:** An event emitted for Adviser B (e.g., `analysis.saved` or `grades.completeness.changed`) must never tick or suggest steps on Adviser A's tasks.
- **Concurrent / duplicate events:** Calling `trackDownload` twice or receiving two simultaneous `AppEvents` for the same step must be idempotent (`WHERE done_on IS NULL`) without throwing `CONFLICT` or overwriting an earlier `doneOn`.

---

### Task 1: Shared Contract & Target Catalogs (`packages/shared`)

**Files:**
- Modify: `packages/shared/src/schemas/cards.ts`
- Modify: `packages/shared/src/schemas/programs.ts`
- Test: `packages/shared/src/schemas/cards.test.ts`

**Interfaces:**
- Produces: `StepCheck` (`GRADES_COMPLETE`, `STUDENTS_IMPORTED`, `INTERVIEWS_LOGGED`, `GROUPS_CREATED`), `STEP_CHECK_OPTIONS`, `SCREEN_LINK_OPTIONS`, `STEP_KIND_OPTIONS`, `StepCompletionMode` (`'MANUAL' | 'AUTO'`), and `TaskStepView` extended with `completionMode`, `autoSourceRef`, `suggestedDone`.

- [ ] **Step 1: Write failing tests in `packages/shared/src/schemas/cards.test.ts`**
  Add assertions that `parseStepTarget('CHECK', 'students.imported')`, `parseStepTarget('CHECK', 'interviews.logged')`, and `parseStepTarget('CHECK', 'groups.created')` parse to `{ kind: 'CHECK', check: ... }`, and that `STEP_CHECK_OPTIONS` / `SCREEN_LINK_OPTIONS` contain entries with non-empty `labelAr`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/shared test`
  Expected: FAIL on unknown `StepCheck` values / missing exports.
- [ ] **Step 3: Implement shared enums, catalogs, and `TaskStepView` fields**
  - In `packages/shared/src/schemas/cards.ts`: extend `StepCheck` with `STUDENTS_IMPORTED`, `INTERVIEWS_LOGGED`, `GROUPS_CREATED`; export `STEP_CHECK_OPTIONS`, `SCREEN_LINK_OPTIONS`, and `STEP_KIND_OPTIONS`.
  - In `packages/shared/src/schemas/programs.ts`: export `StepCompletionMode = 'MANUAL' | 'AUTO'` and add `completionMode: StepCompletionMode`, `autoSourceRef: string | null`, `suggestedDone: boolean` to `TaskStepView`.
- [ ] **Step 4: Build and run tests**
  Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test`
  Expected: Exit 0, all tests pass.
- [ ] **Step 5: Commit**
  ```bash
  git add packages/shared/
  git commit -m "feat(shared): add step check catalogs and auto-completion view fields"
  ```

---

### Task 2: Database Schema & Migration (`apps/api/src/db`)

**Files:**
- Modify: `apps/api/src/db/schema/programs.ts:60-79`
- Modify: `apps/api/src/db/schema/analyses.ts`
- Create: `apps/api/src/db/migrations/00XX_auto_step_completion.sql` (via `drizzle-kit generate`)

**Interfaces:**
- Produces: `taskStepSnapshots.completionMode`, `taskStepSnapshots.autoSourceRef`, `taskStepSnapshots.suggestedDone`, and `analysisCompletions` table in `apps/api/src/db/schema/analyses.ts`.

- [ ] **Step 1: Update Drizzle schemas**
  - In `apps/api/src/db/schema/programs.ts`: add `completionMode` (`varchar`, default `'MANUAL'`), `autoSourceRef` (`varchar(100)`), and `suggestedDone` (`boolean`, default `false`) to `taskStepSnapshots`.
  - In `apps/api/src/db/schema/analyses.ts`: add `analysisCompletions` table (`id`, `adviserId`, `schoolYearId`, `analysisCode`, `term`, `completedAt`) with unique index on `(adviserId, schoolYearId, analysisCode, term)`.
- [ ] **Step 2: Generate and inspect migration**
  Run: `pnpm --filter @oriachad/api db:generate` (or `npx drizzle-kit generate` in `apps/api`)
  Inspect the generated SQL to confirm all statements are additive (`ALTER TABLE ... ADD COLUMN ... DEFAULT ...`, `CREATE TABLE ...`), with no destructive drops.
- [ ] **Step 3: Typecheck API**
  Run: `pnpm --filter @oriachad/api typecheck`
  Expected: Exit 0.
- [ ] **Step 4: Commit**
  ```bash
  git add apps/api/src/db/
  git commit -m "feat(db): add step completion provenance and analysis_completions table"
  ```

---

### Task 3: `StepCheckRegistry` & Typed `AppEvents` (`apps/api/src/common`)

**Files:**
- Create: `apps/api/src/common/events.types.ts`
- Create: `apps/api/src/common/step-check-registry.ts`
- Modify: `apps/api/src/common/common.module.ts`
- Test: `apps/api/src/common/step-check-registry.spec.ts`

**Interfaces:**
- Produces:
  - `DomainEvent` constants and payload types in `events.types.ts` (`GRADES_COMPLETENESS_CHANGED`, `STUDENTS_IMPORTED`, `ANALYSIS_SAVED`, `INTERVIEW_DONE`, `GROUP_CREATED`, `SCREEN_MUTATED`).
  - `StepCheckRegistry` injectable service with `registerCheck(check, fn)`, `registerKind(kind, fn)`, and `evaluate(scope: OwnerScope, step: { kind: string; target: string | null }): Promise<{ passed: boolean; sourceRef: string | null }>`.

- [ ] **Step 1: Write failing unit tests in `apps/api/src/common/step-check-registry.spec.ts`**
  Test: (a) unregistered `CHECK` or `OPEN_ANALYSIS` returns `{ passed: false, sourceRef: null }`, (b) registered `CHECK` dispatches by `StepCheck` + parsed `term` and returns `{ passed: true, sourceRef: 'grades.complete:T1' }`, (c) registered `OPEN_ANALYSIS` kind handler receives `step.target`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/api test -- step-check-registry`
  Expected: FAIL (module not found).
- [ ] **Step 3: Implement `events.types.ts`, `step-check-registry.ts`, and export from `CommonModule`**
  - Keep `StepCheckRegistry` pure and stateless beyond its two `Map`s.
  - Use `parseStepTarget` from `@oriachad/shared` inside `evaluate`.
- [ ] **Step 4: Run test to verify it passes**
  Run: `pnpm --filter @oriachad/api test -- step-check-registry`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/src/common/
  git commit -m "feat(api): add StepCheckRegistry and typed domain event contracts"
  ```

---

### Task 4: Dependency-Aware Evaluator & `trackDownload` (`apps/api/src/programs`)

**Files:**
- Modify: `apps/api/src/programs/tasks.repository.ts`
- Modify: `apps/api/src/programs/tasks.service.ts`
- Modify: `apps/api/src/programs/tasks.controller.ts`
- Modify: `apps/api/src/programs/step-status.ts` (move `grades.complete` registration to `GradesModule` or keep helper)
- Test: `apps/api/test/tasks.e2e.test.ts`

**Interfaces:**
- Consumes: `StepCheckRegistry` from `CommonModule`.
- Produces:
  - `TasksService.evaluateAutoSteps(scope: OwnerScope, programItemId: number): Promise<void>`
  - `TasksService.trackDownload(scope: OwnerScope, id: number, position: number): Promise<TaskView>`
  - `POST /tasks/:id/steps/:position/track-download`
  - `TasksRepository.listInProgressWithPendingSteps(executor, adviserId, schoolYearId)`
  - `TasksRepository.markStepAutoDone(executor, stepId, doneOn, sourceRef)` (guarded by `isNull(taskStepSnapshots.doneOn)`)
  - `TasksRepository.clearAutoStepDone(executor, stepId)` (guarded by `eq(taskStepSnapshots.completionMode, 'AUTO')`)
  - `TasksRepository.markStepSuggestedDone(executor, stepIds)`

- [ ] **Step 1: Write failing E2E tests in `apps/api/test/tasks.e2e.test.ts`**
  Add tests for:
  1. `CHECK` step blocked by `dependsOnPositions` does NOT auto-tick until prerequisite step is marked done, then cascades immediately.
  2. `TasksService.start()` evaluates already-satisfied `CHECK` / `OPEN_ANALYSIS` conditions immediately upon freezing steps.
  3. `POST /tasks/:id/steps/:position/track-download` marks a `DOWNLOAD` step `completionMode: 'AUTO'` and is idempotent on repeat calls; returns `CONFLICT` or `STEP_BLOCKED` if prerequisite is incomplete; returns `NOT_FOUND` for another adviser's task.
- [ ] **Step 2: Run E2E test to verify it fails**
  Run: `pnpm --filter @oriachad/api test -- tasks.e2e`
  Expected: FAIL.
- [ ] **Step 3: Implement repository methods, dependency-aware `evaluateAutoSteps`, `start()`/`get()`/`done()` integration, and `trackDownload` endpoint**
  - Ensure `TasksService.get()` maps `completionMode`, `autoSourceRef`, `suggestedDone` into `TaskStepView`.
  - Ensure `stepUndo` resets `completionMode = 'MANUAL'`, `autoSourceRef = null`, `suggestedDone = false`.
  - Keep `TasksService` constructor under 6 dependencies (replace direct `LockService` injection with `StepCheckRegistry`).
- [ ] **Step 4: Run tests to verify pass**
  Run: `pnpm --filter @oriachad/api test -- tasks.e2e`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/src/programs/ apps/api/test/tasks.e2e.test.ts
  git commit -m "feat(api): dependency-aware step evaluation and download tracking"
  ```

---

### Task 5: `StepAutomationListener` & Domain Event Producers (`apps/api`)

**Files:**
- Create: `apps/api/src/programs/step-automation.listener.ts`
- Modify: `apps/api/src/programs/programs.module.ts`
- Modify: `apps/api/src/grades/` (register `'grades.complete'` in `StepCheckRegistry`, emit `GRADES_COMPLETENESS_CHANGED` after commit)
- Modify: `apps/api/src/students/` (register `'students.imported'`, emit `STUDENTS_IMPORTED` after commit)
- Create/Modify: `apps/api/src/analyses/` (add `AnalysisCompletionsRepository`, register `'OPEN_ANALYSIS'` kind in `StepCheckRegistry`, upsert & emit `ANALYSIS_SAVED` in `PastSchoolingService` after snapshot save)
- Modify: `apps/api/src/casework/` (register `'interviews.logged'` & `'groups.created'`, emit `GROUP_CREATED` and `SCREEN_MUTATED` after commit in `InterviewsService` and `GroupsService`)
- Test: `apps/api/test/auto-step-completion.e2e.test.ts`

**Interfaces:**
- Consumes: `AppEvents`, `StepCheckRegistry`, `TasksRepository`, `TasksService.evaluateAutoSteps`.
- Produces: Real-time automatic updates to `taskStepSnapshots` on `AppEvents`, live rollback for `CHECK` steps when `grades.completeness.changed` causes check to fail, `suggestedDone = true` for matching `SCREEN_LINK` routes on `screen.mutated`.

- [ ] **Step 1: Write failing E2E tests in `apps/api/test/auto-step-completion.e2e.test.ts`**
  Cover all Review Focus cases:
  1. `analysis.saved` event ticks `OPEN_ANALYSIS` step on an `IN_PROGRESS` task and updates `GET /program/year` progress without calling `GET /tasks/:id` first.
  2. Live rollback: `grades.completeness.changed` ticks `grades.complete` (`AUTO`); when marks are removed and event fires again, `AUTO` step reverts to `done: false` (`MANUAL` step does not revert).
  3. Frozen `DONE` and `PLANNED` tasks are untouched by domain events.
  4. `screen.mutated` sets `suggestedDone: true` on matching `SCREEN_LINK` step.
  5. Cross-tenant isolation: Adviser B's events never mutate Adviser A's tasks.
- [ ] **Step 2: Run E2E test to verify it fails**
  Run: `pnpm --filter @oriachad/api test -- auto-step-completion.e2e`
  Expected: FAIL.
- [ ] **Step 3: Implement `StepAutomationListener`, `AnalysisCompletionsRepository`, module registrations, and post-commit event emissions**
  - Wrap listener errors with logger (never crash the emitter's HTTP request if an async listener fails, and log only IDs—never PII).
- [ ] **Step 4: Run full API checks**
  Run: `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test`
  Expected: Exit 0.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/
  git commit -m "feat(api): add StepAutomationListener and domain event producers"
  ```

---

### Task 6: Frontend Task Execution UI (`apps/web`)

**Files:**
- Modify: `apps/web/src/services/tasks.service.ts`
- Modify: `apps/web/src/app/(app)/program/tasks/[id]/components/TaskStepsList.tsx`
- Modify: `apps/web/src/app/(app)/program/tasks/[id]/page.tsx`
- Create/Modify: `apps/web/src/app/(app)/program/tasks/[id]/components/TaskStepsList.test.tsx`

**Interfaces:**
- Consumes: `TaskStepView` (`completionMode`, `autoSourceRef`, `suggestedDone`) from `@oriachad/shared`, `tasksService.trackDownload(taskId, position)`.
- Produces: Updated `TaskStepsList` rendering `✓ أُنجزت تلقائيًا` badge, automatic download tracking, and 1-click confirmation banner for `suggestedDone` on `SCREEN_LINK`.

- [ ] **Step 1: Write failing component tests in `TaskStepsList.test.tsx`**
  Test:
  1. Renders `أُنجزت تلقائيًا` badge when `done && completionMode === 'AUTO'`.
  2. Clicking `تحميل` on a `DOWNLOAD` step invokes `onTrackDownload(step.position)`.
  3. When `!done && suggestedDone && kind === 'SCREEN_LINK'`, renders 1-click confirmation button calling `onConfirmSuggested(step.position)`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test -- TaskStepsList`
  Expected: FAIL.
- [ ] **Step 3: Implement `tasksService.trackDownload`, update `TaskStepsList.tsx` and `page.tsx`**
  - Keep `TaskStepsList.tsx` presentational (callbacks only, no `apiFetch` or router imports).
  - Use RTL-safe logical Tailwind classes.
- [ ] **Step 4: Run test to verify it passes**
  Run: `pnpm --filter @oriachad/web test -- TaskStepsList`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/web/src/services/tasks.service.ts apps/web/src/app/\(app\)/program/tasks/
  git commit -m "feat(web): show auto-completion provenance, download tracking, and screen prompts"
  ```

---

### Task 7: Frontend Card Editor Structured Pickers (`apps/web`)

**Files:**
- Create: `apps/web/src/components/cards/CardStepTargetPicker.tsx`
- Create: `apps/web/src/components/cards/CardStepTargetPicker.test.tsx`
- Modify: `apps/web/src/app/(app)/admin/cards/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/cards/[id]/page.tsx`

**Interfaces:**
- Consumes: `STEP_CHECK_OPTIONS`, `SCREEN_LINK_OPTIONS`, `AnalysisCode`, `parseStepTarget`, `formatStepTarget` from `@oriachad/shared`.
- Produces: Reusable `CardStepTargetPicker` component (`kind`, `value`, `onChange`) used by both admin and adviser card editors.

- [ ] **Step 1: Write failing tests in `CardStepTargetPicker.test.tsx`**
  Test:
  1. Selecting `CHECK` renders check selector + conditional term selector (shown for `grades.complete`, hidden for `students.imported`) and emits `grades.complete?term=T1` via `onChange`.
  2. Selecting `OPEN_ANALYSIS` renders analysis selector + optional term selector and emits `TERM_ANALYSIS?term=T2`.
  3. Selecting `SCREEN_LINK` renders route selector from `SCREEN_LINK_OPTIONS`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test -- CardStepTargetPicker`
  Expected: FAIL.
- [ ] **Step 3: Implement `CardStepTargetPicker.tsx` and integrate into `admin/cards/[id]/page.tsx` and `casework/cards/[id]/page.tsx`**
  - Replace duplicated `STEP_KINDS` arrays with `STEP_KIND_OPTIONS` from `@oriachad/shared`.
- [ ] **Step 4: Run full web checks**
  Run: `pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test`
  Expected: Exit 0.
- [ ] **Step 5: Commit**
  ```bash
  git add apps/web/src/components/cards/ apps/web/src/app/\(app\)/admin/cards/ apps/web/src/app/\(app\)/casework/cards/
  git commit -m "feat(web): add structured step target pickers to card editors"
  ```
