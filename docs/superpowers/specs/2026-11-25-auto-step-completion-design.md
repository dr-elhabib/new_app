# Design Spec: Automatic Step Completion Engine

**Date:** 2026-11-25  
**Status:** Draft — Pending Approval  
**Scope:** `@oriachad/shared`, `apps/api`, `apps/web`

---

## 1. Intent & Why

Advisers currently have to manually return to the Task detail page (`/program/tasks/[id]`) and click **«تأكيد الإنجاز»** for almost every step—even when the underlying work was already completed inside Oriachad (running an analysis, importing students, completing term grades, downloading a form, or updating records on a linked screen). Meanwhile, the only existing automatic check (`grades.complete`) only runs lazily inside `TasksService.get()` and `done()`, leaving **Year Program** progress bars stale and bypassing `dependsOnPositions`.

This design introduces a **real-time, event-driven step completion engine** (`AppEvents`) paired with a **self-healing fallback** in `TasksService.start()`, `get()`, and `done()`, so step and task progress is always accurate on both the Year Program overview and the Task detail page.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Support automatic / assistive completion for **`CHECK`**, **`OPEN_ANALYSIS`** (scaling to 13+ analyses with zero per-analysis boilerplate), **`DOWNLOAD`**, and **`SCREEN_LINK`**, while keeping **`MANUAL`** explicit.
- Keep **Year Program** and **Task detail** progress accurate in real time via `AppEvents` and self-healing on `start()` / `get()` / `done()`.
- Enforce `dependsOnPositions` in automatic evaluation so downstream steps never tick before prerequisites.
- Record completion provenance (`MANUAL` vs `AUTO` + reason/source) on `taskStepSnapshots` so advisers understand why a step turned green.
- Follow `clean-code-backend` (controller → service → repository, `UnitOfWork`, `OwnerScope`, zero circular `forwardRef`s) and `clean-code-frontend` (`@oriachad/shared` contract, `service → hook/context → UI`, RTL/a11y).

### Non-Goals
- **`LESSON_PLAN` automation is excluded** from this phase and remains manual.
- **No auto-closing of whole tasks**: Even when 100% of steps are complete, the task stays `IN_PROGRESS` until the adviser clicks **«إنهاء المهمة»** (preserving `feedback` capture and the `isPermanent` year-end lock).
- **No external job queue / transactional outbox**: Single-node in-process `AppEvents` + `start()`/`get()` fallback is sufficient.

### Anti-Goals
- Never auto-tick `SCREEN_LINK` merely on page navigation (visiting a page ≠ completing work).
- Never allow `ProgramsModule` to import every domain module (`Students`, `Analyses`, `Casework`, `Files`) and create circular dependencies.

---

## 3. Approaches Considered

1. **Approach 1: Typed `AppEvents` Bus + `StepCheckRegistry` in `CommonModule` (Selected)**
   - Domain services emit typed `AppEvents` after committing their `UnitOfWork`.
   - `StepAutomationListener` in `ProgramsModule` evaluates affected `IN_PROGRESS` tasks in real time.
   - `CommonModule` hosts a lightweight `StepCheckRegistry` where each domain module registers **one handler per `CardStepKind`** (or `StepCheck` key) in `onModuleInit()`. `TasksService` calls this registry on `start()`, `get()`, and `done()` as a self-healing fallback.
   - **Why selected:** Zero circular module imports, keeps `TasksService` constructor dependencies small (≤6), scales to 13+ analyses with one `OPEN_ANALYSIS` registration, and updates Year Program progress immediately.

2. **Approach 2: Centralized Evaluator Importing All Domain Modules (Rejected)**
   - Would force `ProgramsModule` to import nearly every module in `apps/api`, causing `forwardRef` cycles and heavy test setup.

3. **Approach 3: Transactional Outbox + Background Worker (Rejected)**
   - Adds DB polling latency and unnecessary infrastructure when `start()`/`get()` already heals any missed in-process event.

---

## 4. Architecture & Detailed Design

### 4.1 Shared Contract (`packages/shared`)
1. **Expand `StepCheck` & Target Catalogs** in `packages/shared/src/schemas/cards.ts`:
   - `StepCheck`:
     - `GRADES_COMPLETE: 'grades.complete'` (supports `?term=T1|T2|T3`)
     - `STUDENTS_IMPORTED: 'students.imported'`
     - `INTERVIEWS_LOGGED: 'interviews.logged'`
     - `GROUPS_CREATED: 'groups.created'`
   - Export display metadata catalogs (Arabic labels + supported params) for `StepCheck` and `SCREEN_LINK` routes (e.g. `/students`, `/grades`, `/casework/interviews`, `/casework/groups`, `/program/week`) so card editors render dropdowns instead of raw text inputs.
2. **Extend `TaskStepView`** in `packages/shared/src/schemas/programs.ts`:
   - Add additive fields:
     - `completionMode: 'MANUAL' | 'AUTO'`
     - `autoSourceRef: string | null`
     - `suggestedDone: boolean` (used for `SCREEN_LINK` 1-click confirmation prompts)

### 4.2 Database Schema (`apps/api/src/db/schema/`)
All migrations are **additive and backward-compatible**:
1. **`task_step_snapshots` (`programs.ts`)**:
   - `completionMode`: `varchar('completion_mode', { length: 10 }).notNull().default('MANUAL')`
   - `autoSourceRef`: `varchar('auto_source_ref', { length: 100 })`
   - `suggestedDone`: `boolean('suggested_done').notNull().default(false)`
2. **`analysis_completions` (`analyses.ts`)**:
   - Unified completion index for all 13+ `AnalysisCode`s:
     - `id`, `adviserId`, `schoolYearId`, `analysisCode`, `term` (nullable), `completedAt`
     - Unique index on `(adviserId, schoolYearId, analysisCode, term)` (or `COALESCE(term, '')`).
   - Whenever any analysis service saves/finalizes its result, it upserts into `analysis_completions` and emits `analysis.saved`.

### 4.3 Backend (`apps/api`)

#### A. `StepCheckRegistry` (`apps/api/src/common/step-check-registry.ts`, exported by `CommonModule`)
- Provides two registration methods used by domain modules in `onModuleInit()`:
  - `registerCheck(check: StepCheck, fn: (scope: OwnerScope, params: { term?: Term }) => Promise<boolean>)`
  - `registerKind(kind: CardStepKind, fn: (scope: OwnerScope, step: { target: string | null }) => Promise<boolean>)`
- **Registrations by module:**
  - `GradesModule` → `registerCheck('grades.complete', ...)`
  - `StudentsModule` → `registerCheck('students.imported', ...)`
  - `CaseworkModule` → `registerCheck('interviews.logged', ...)`, `registerCheck('groups.created', ...)`
  - `AnalysesModule` → **one** `registerKind('OPEN_ANALYSIS', ...)` querying `analysis_completions` for `(scope, parsed.analysis, parsed.term)`. Scales to 13+ analyses with zero extra registrations.

#### B. Typed `AppEvents` & Producers
After their `UnitOfWork` commits, domain services emit:
- `grades.completeness.changed` → `{ adviserId, schoolYearId, term }`
- `students.imported` → `{ adviserId, schoolYearId }`
- `analysis.saved` → `{ adviserId, schoolYearId, analysisCode, term? }`
- `interview.done` → `{ adviserId, schoolYearId, interviewId }` (already emitted)
- `group.created` → `{ adviserId, schoolYearId, groupId }`
- `screen.mutated` → `{ adviserId, schoolYearId, route }` (emitted by key endpoints mapped to `SCREEN_LINK` routes)

#### C. `StepAutomationListener` & Dependency-Aware Evaluator (`apps/api/src/programs/`)
- `StepAutomationListener` subscribes in `onModuleInit()` to the events above.
- Queries `programItems` where `adviserId`, `schoolYearId`, `status = 'IN_PROGRESS'`, and at least one pending `taskStepSnapshots` row matches.
- Runs `TasksService.evaluateAutoSteps(scope, programItemId)` inside a `UnitOfWork`:
  1. Load all snapshots for `programItemId` ordered by `position`.
  2. Loop until fixed point (no new step changes):
     - Build `done = Set(positions where doneOn !== null)`.
     - For each pending step (`doneOn === null`) whose `dependsOnPositions` are all in `done`:
       - If `CHECK` or `OPEN_ANALYSIS`: evaluate via `StepCheckRegistry`. If `true`, mark `doneOn = todayInAlgiers()`, `completionMode = 'AUTO'`, `autoSourceRef = ...`, `suggestedDone = false` using `WHERE id = :id AND done_on IS NULL` (idempotent).
  3. **Live re-evaluation for `CHECK` steps**: On `grades.completeness.changed`, if an `IN_PROGRESS` task has a `CHECK` step with `completionMode = 'AUTO'` and `doneOn !== null` whose check now returns `false`, clear `doneOn = null`, `completionMode = 'MANUAL'`, `autoSourceRef = null` (so incomplete grades cannot keep a step ticked). `OPEN_ANALYSIS` and `DOWNLOAD` remain **sticky**.
  4. For `screen.mutated`, set `suggestedDone = true` on unlocked pending `SCREEN_LINK` steps whose `target` matches `event.route`.
- **Self-healing fallback:** `TasksService.start()` (right after `freezeStepsFromCard`), `TasksService.get()`, and `TasksService.done()` all call `evaluateAutoSteps()`.

#### D. `DOWNLOAD` Tracking Endpoint
- Add `POST /tasks/:id/steps/:position/track-download` (owner-scoped via `@AdviserScoped()` + `@Scope()`).
- Verifies task is `IN_PROGRESS`, step `kind === 'DOWNLOAD'`, and `dependsOnPositions` are satisfied; marks `doneOn = todayInAlgiers()`, `completionMode = 'AUTO'`, `autoSourceRef = 'download'` idempotently, and returns updated `TaskView`.

### 4.4 Frontend (`apps/web`)
1. **`tasksService` (`apps/web/src/services/tasks.service.ts`)**:
   - Add `trackDownload(taskId: number, position: number): Promise<TaskView>`.
2. **`TaskStepsList.tsx` (`apps/web/src/app/(app)/program/tasks/[id]/components/TaskStepsList.tsx`)**:
   - **`AUTO` provenance badge:** When `step.done && step.completionMode === 'AUTO'`, display a subtle badge (e.g. `✓ أُنجزت تلقائيًا`) with reason label derived from `autoSourceRef`.
   - **`DOWNLOAD` button:** Clicking *"تحميل"* triggers `trackDownload` in parallel with opening/downloading the file so the step ticks immediately.
   - **`SCREEN_LINK` suggestion prompt:** When `!step.done && step.suggestedDone`, highlight the step with a 1-click **"تم العمل على الشاشة — تأكيد الإنجاز؟"** button.
3. **Card Editors (`admin/cards/[id]` & `casework/cards/[id]`)**:
   - Share `STEP_KINDS` and target picker components so `CHECK`, `OPEN_ANALYSIS`, and `SCREEN_LINK` use dropdowns from `@oriachad/shared` catalogs.

---

## 5. Verification Plan
- **Unit tests (`packages/shared`):** `parseStepTarget` / `formatStepTarget` for all new `StepCheck` values.
- **Unit & E2E tests (`apps/api`):**
  - Dependency-aware fixed-point loop (`CHECK` blocked until prerequisite finishes, then cascades).
  - `AppEvents` listener updates `IN_PROGRESS` tasks in real time and ignores `PLANNED`/`DONE` tasks.
  - Live rollback on `grades.completeness.changed` when marks become incomplete; sticky behavior for `OPEN_ANALYSIS` and `DOWNLOAD`.
  - Cross-tenant isolation: Adviser B's events never affect Adviser A's tasks.
- **Frontend tests (`apps/web`):** `TaskStepsList.test.tsx` covering `AUTO` badge, `DOWNLOAD` tracking, and `SCREEN_LINK` `suggestedDone` 1-click confirmation.
