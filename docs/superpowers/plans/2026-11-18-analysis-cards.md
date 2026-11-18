# Analysis Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Per-entity "analysis cards" (student/class/level/subject/specialty/establishment) that display origin-style statistical tables, computed once by the analysis and read from a stored snapshot.

**Architecture:** A pure shared aggregator turns the adviser's year data into a part-composed dataset (each analysis contributes a `CardPart`); a NestJS service computes it on demand and upserts one JSONB snapshot per adviser+year; six read-only Next.js pages fetch the snapshot and render each part via a key→renderer registry. Levels and specialties become FK'd lookup tables (merged from the curriculum branch) and `classes` references them by id.

**Tech Stack:** NestJS + Drizzle/PostgreSQL (api), TypeScript pure domain (`@oriachad/shared`), Next.js App Router + Odoo-style UI (web), vitest, drizzle-kit.

**Spec:** `docs/superpowers/specs/2026-11-18-analysis-cards-design.md`

## Global Constraints

- Adviser-scoped: every query, snapshot, and card is keyed by the current adviser + the **globally selected school year** (`x-school-year` header → `OwnerScope`). No per-page year picker.
- Past years are read-only: `GET /analyses/cards` is allowed (`@AllowPreviousYear`); `POST /analyses/cards/compute` is not.
- One snapshot per `(adviser_id, school_year_id)`; a compute **upserts** it.
- Grade bands are a single shared constant `GRADE_BANDS` (18.01-20, 16.01-18, 14.01-16, 12.01-14, 10.01-12, ≤10). Never re-listed in SQL or UI.
- Specialty applies only to secondary: non-secondary classes carry `specialty_id = NULL` and produce no specialty card.
- After the migration, `classes` uses `level_id` (NOT NULL) + `specialty_id` (nullable). The varchars `classes.level` / `classes.stream` no longer exist.
- Absent marks (`isAbsent`) and null marks are excluded from averages, identical to `calculatePastSchooling`.
- Every new analysis must contribute ≥1 `CardPart` and follow `docs/analyses/adding-an-analysis.md`.
- All user-facing copy is Arabic.

## Review Focus

- **Class/level/specialty with zero grades** → GRADES part renders with `overallAverage: null`, empty/zero bands — never `NaN` or a crash. (Task 4)
- **Student with all marks absent/null** → `generalAverage: null`, not `0`; subject averages `null`. (Task 4)
- **No snapshot computed yet** → `GET /analyses/cards` returns `{ computedAt: null, … }`; card pages show the "run the analysis" empty state, not an error. (Tasks 8, 10)
- **Non-secondary adviser opens the Specialty card** → `specialties` map is empty; page shows an empty state, no error. (Tasks 6, 10)
- **Compute on a past (read-only) year** → `POST …/compute` is rejected by scope; the card still reads any existing snapshot without a 500. (Task 8)

---

### Task 1: Merge the curriculum branch + wire and run its seed (P0, P2)

**Files:**
- Merge: `worktree-curriculum` → `main` (brings `apps/api/src/db/schema/curriculum.ts` = `levels`, `streams`, `curriculum`; `apps/api/src/db/seeds/curriculum.ts`).
- Modify: `apps/api/src/db/seed.ts` (call `seedCurriculum`), `apps/api/src/db/schema/index.ts` (ensure `export * from './curriculum'`).

**Interfaces:**
- Produces: tables `levels(id, code, nameAr, schoolType, orderIndex)`, `streams(id, code, nameAr)`, `curriculum(...)`; `seedCurriculum(db)` populating levels for all school types and streams for secondary specialties.

- [x] **Step 1: On `main`, merge the curriculum branch**

```bash
git status            # confirm clean / stash via WIP commit if needed
git merge --no-ff worktree-curriculum
```
Resolve conflicts by keeping both sides (expected in `schema/index.ts`, `seed.ts`); never discard either side.

- [x] **Step 2: Wire the seed** — in `apps/api/src/db/seed.ts` import `seedCurriculum` and call it after `subjects` are inserted and before `seedAnalysisRules(db)`.

- [x] **Step 3: Verify build + typecheck + existing tests pass**

Run: `pnpm typecheck && pnpm --filter @oriachad/api test`
Expected: PASS (no regressions from the merge).

- [x] **Step 4: Run migrations + seed against a dev DB and confirm levels/streams populated**

Run: `pnpm db:migrate && pnpm db:seed`
Expected: no error; `levels` and `streams` have rows.

- [x] **Step 5: Commit**

```bash
git add -A
git commit -m "chore(db): merge curriculum (levels/streams/curriculum) and wire its seed"
```

---

### Task 2: Migrate `classes` to `level_id` / `specialty_id` FKs (P1)

**Files:**
- Modify: `apps/api/src/db/schema/students.ts` (classes columns), `packages/shared/src/schemas/classes.ts`, `apps/api/src/students/classes.service.ts`, `apps/api/src/imports/*` (class code → ids), `apps/api/src/analyses/past-schooling/past-schooling.service.ts` (group by `levelId`/stream), frontend class pages that read `class.level`/`class.stream`.
- Create: a drizzle migration under `apps/api/src/db/migrations/` (generated, then hand-finished with backfill + constraint ordering).
- Test: `apps/api/test/classes.e2e.test.ts` (extend) or a new `apps/api/test/classes-fk.e2e.test.ts`.

**Interfaces:**
- Consumes: `levels`, `streams` from Task 1.
- Produces: `classes.levelId: number` (NOT NULL, → levels.id), `classes.specialtyId: number | null` (→ streams.id); shared `ClassRow`/`ClassDetail` expose `levelId`, `levelNameAr`, `specialtyId`, `specialtyNameAr`.

- [x] **Step 1: Write the failing e2e test** — create a class with level `2AS` stream `SE`, assert the stored row has `levelId` resolving to `levels.code='2AS'` and `specialtyId` resolving to `streams.code='SE'`; create a middle-school class and assert `specialtyId` is null.

- [x] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/api exec vitest run test/classes-fk.e2e.test.ts`
Expected: FAIL (columns/resolution absent).

- [x] **Step 3: Update the schema** — in `students.ts` replace `level: varchar`/`stream: varchar` with `levelId: integer(...).references(() => levels.id)` and `specialtyId: integer(...).references(() => streams.id)`; keep `levelId` not-null after backfill.

- [x] **Step 4: Generate and hand-finish the migration** — `pnpm db:generate`, then edit the generated SQL to run in order: add nullable `level_id`/`specialty_id`; `UPDATE classes SET level_id = (SELECT id FROM levels WHERE code = classes.level)`; `UPDATE classes SET specialty_id = (SELECT id FROM streams WHERE code = classes.stream) WHERE level_id IN (SELECT id FROM levels WHERE school_type='SECONDARY')`; set `level_id` NOT NULL; drop `level`/`stream`.

- [x] **Step 5: Update ripple code** — resolve level/stream codes to ids in `classes.service.ts` create/update and in `imports`; join `levels`/`streams` for `nameAr` in list/detail; update `past-schooling.service.ts` level grouping to use `levelId`; update frontend class pages to read the resolved names. Update `packages/shared/src/schemas/classes.ts`.

- [x] **Step 6: Run migrate + the test to verify it passes**

Run: `pnpm db:migrate && pnpm --filter @oriachad/api exec vitest run test/classes-fk.e2e.test.ts`
Expected: PASS.

- [x] **Step 7: Full typecheck + api test suite (catch ripple regressions)**

Run: `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api test`
Expected: PASS.

- [x] **Step 8: Commit**

```bash
git add -A
git commit -m "feat(db): migrate classes.level/stream to levelId/specialtyId FKs"
```

---

### Task 3: Shared card types, `GRADE_BANDS`, and `bandOf`

**Files:**
- Create: `packages/shared/src/schemas/analysis-cards.ts`, `packages/shared/src/schemas/analysis-cards.test.ts`
- Modify: `packages/shared/src/index.ts` (add `export * from './schemas/analysis-cards'`)

**Interfaces:**
- Produces (used by Tasks 4-10):
  - `type CardScope = 'STUDENT' | 'CLASS' | 'LEVEL' | 'SUBJECT' | 'SPECIALTY' | 'ESTABLISHMENT'`
  - `type BandKey = '18_20' | '16_18' | '14_16' | '12_14' | '10_12' | 'lt_10'`
  - `const GRADE_BANDS: ReadonlyArray<{ key: BandKey; min: number; max: number }>`
  - `function bandOf(mark: number): BandKey`
  - `interface CardPart { key: string; titleAr: string; order: number; data: unknown }`
  - `interface EntityCard { label: string; parts: CardPart[] }`
  - `interface AnalysisCardDataset { computedAt: string; students: Record<number, EntityCard>; classes: Record<number, EntityCard>; levels: Record<number, EntityCard>; subjects: Record<string, EntityCard>; specialties: Record<number, EntityCard>; establishment: EntityCard }`
  - part-data types: `AggregatedGradesData`, `StudentGradesData`, `SubjectGradesData`, `PastSchoolingPartData` (fields per spec §"The two built-in parts")
  - `interface CardComputeInput { subjectNamesAr: Record<string,string>; classes: Array<{ id:number; label:string; levelId:number; levelLabel:string; specialtyId:number|null; specialtyLabel:string|null; isSecondary:boolean }>; students: Array<{ id:number; nameAr:string; classId:number; marksByTerm: Record<'T1'|'T2'|'T3', Record<string, number|null>> }>; findings: Finding[] }`
  - `interface PartsByEntity { students?: Record<number,CardPart>; classes?: Record<number,CardPart>; levels?: Record<number,CardPart>; subjects?: Record<string,CardPart>; specialties?: Record<number,CardPart>; establishment?: CardPart }`
  - `interface CardPartProducer { key: string; titleAr: string; scopes: CardScope[]; order: number; produce(input: CardComputeInput): PartsByEntity }`
  - `interface CardSnapshotResponse { computedAt: string | null; dataset: AnalysisCardDataset | null }`

- [x] **Step 1: Write the failing test** — assert `bandOf(20) === '18_20'`, `bandOf(18.01) === '18_20'`, `bandOf(18) === '16_18'`, `bandOf(10.01) === '10_12'`, `bandOf(10) === 'lt_10'`, `bandOf(0) === 'lt_10'`; assert `GRADE_BANDS` has 6 entries in descending order.

- [x] **Step 2: Run to verify it fails**

Run: `pnpm --filter @oriachad/shared exec vitest run src/schemas/analysis-cards.test.ts`
Expected: FAIL (module not found).

- [x] **Step 3: Implement** the types, `GRADE_BANDS`, and `bandOf(mark)` in `analysis-cards.ts`. `bandOf`: upper bounds inclusive, lower exclusive, matching the test; export everything; add the index re-export.

- [x] **Step 4: Run to verify it passes + typecheck**

Run: `pnpm --filter @oriachad/shared exec vitest run src/schemas/analysis-cards.test.ts && pnpm --filter @oriachad/shared typecheck`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add packages/shared/src/schemas/analysis-cards.ts packages/shared/src/schemas/analysis-cards.test.ts packages/shared/src/index.ts
git commit -m "feat(shared): analysis-card types, GRADE_BANDS, bandOf"
```

---

### Task 4: `GRADES` part producer (pure)

**Files:**
- Create: `packages/shared/src/domain/analysis-cards/grades-part.ts`, `.../grades-part.test.ts`
- Modify: `packages/shared/src/index.ts`

**Interfaces:**
- Consumes: Task 3 types.
- Consumes: Task 3 `CardPartProducer`, `CardComputeInput`, `PartsByEntity`, part-data types.
- Produces: `const gradesPart: CardPartProducer` with `key: 'GRADES'`, `scopes` = all six, `produce(input): PartsByEntity`. Class/Level/Specialty/Establishment → `AggregatedGradesData`; Student → `StudentGradesData`; Subject → `SubjectGradesData`.

- [x] **Step 1: Write the failing test** with a small inline `CardComputeInput`: 1 secondary level `2AS` (label), 2 classes, 4 students with T1/T2/T3 marks in 2 subjects including one all-absent student and one missing subject. Assert: class aggregated `overallAverage` equals the mean of present general averages; `achieversCount` counts general ≥ 10; each subject's `bands` counts match `bandOf`; the all-absent student's `StudentGradesData.generalAverage === null`; Subject scope lists per-class averages; a class with no grades yields `overallAverage === null` and zero bands.

- [x] **Step 2: Run to verify it fails**

Run: `pnpm --filter @oriachad/shared exec vitest run src/domain/analysis-cards/grades-part.test.ts`
Expected: FAIL.

- [x] **Step 3: Implement `gradesPart.produce`** — exclude null/absent marks (reuse the `calculatePastSchooling` rule); subject average = mean of present marks; general average = mean of a student's subject averages; aggregated subject band counts = count of students whose subject average falls in each `bandOf` band; percentages over students-with-that-subject. Titles Arabic per spec.

- [x] **Step 4: Run to verify it passes**

Run: `pnpm --filter @oriachad/shared exec vitest run src/domain/analysis-cards/grades-part.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add packages/shared/src/domain/analysis-cards/grades-part.ts packages/shared/src/domain/analysis-cards/grades-part.test.ts packages/shared/src/index.ts
git commit -m "feat(shared): GRADES card part producer"
```

---

### Task 5: `PAST_SCHOOLING` part producer (pure)

**Files:**
- Create: `packages/shared/src/domain/analysis-cards/past-schooling-part.ts`, `.../past-schooling-part.test.ts`
- Modify: `packages/shared/src/index.ts`

**Interfaces:**
- Consumes: Task 3 types; `Finding` from `domain/past-schooling/calculate`.
- Produces: `const pastSchoolingPart: CardPartProducer` with `key: 'PAST_SCHOOLING'`, `scopes` = all except `SUBJECT`, `produce(input): PartsByEntity` mapping `input.findings` to `PastSchoolingPartData` per entity (STUDENT→by student id, CLASS→by class id, LEVEL→by levelId, SPECIALTY→by streamId, ESTABLISHMENT→all findings).

- [x] **Step 1: Write the failing test** with inline findings across STUDENT/CLASS/LEVEL targets. Assert each entity's part lists its own `{ diagnosisTitleAr, whyAr }` and `diagnosisCount` (distinct diagnoses); ESTABLISHMENT aggregates all; no SUBJECT entry emitted.

- [x] **Step 2: Run to verify it fails**

Run: `pnpm --filter @oriachad/shared exec vitest run src/domain/analysis-cards/past-schooling-part.test.ts`
Expected: FAIL.

- [x] **Step 3: Implement `pastSchoolingPart.produce`** mapping findings by `target.kind`/`target.id` into `PartsByEntity`.

- [x] **Step 4: Run to verify it passes**

Run: `pnpm --filter @oriachad/shared exec vitest run src/domain/analysis-cards/past-schooling-part.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add packages/shared/src/domain/analysis-cards/past-schooling-part.ts packages/shared/src/domain/analysis-cards/past-schooling-part.test.ts packages/shared/src/index.ts
git commit -m "feat(shared): PAST_SCHOOLING card part producer"
```

---

### Task 6: Assembler `calculateAnalysisCards` + producer registry

**Files:**
- Create: `packages/shared/src/domain/analysis-cards/calculate.ts`, `.../calculate.test.ts`
- Modify: `packages/shared/src/index.ts`

**Interfaces:**
- Consumes: Tasks 3-5.
- Produces: `const CARD_PART_PRODUCERS: CardPartProducer[]` (= `[gradesPart, pastSchoolingPart]`, header comment pointing to `docs/analyses/adding-an-analysis.md`); `function calculateAnalysisCards(input: CardComputeInput, now: string): AnalysisCardDataset` — runs every producer, merges `PartsByEntity` results into per-entity `parts` arrays sorted by `order`, sets `computedAt = now`, and sets each `EntityCard.label` from input.

- [x] **Step 1: Write the failing test** — a secondary-school inline input; assert a class `EntityCard.parts` contains both `GRADES` and `PAST_SCHOOLING` in `order`, that a subject entity has only `GRADES`, that `levels`/`specialties` are keyed by id, and `computedAt === now`.

- [x] **Step 2: Run to verify it fails**

Run: `pnpm --filter @oriachad/shared exec vitest run src/domain/analysis-cards/calculate.test.ts`
Expected: FAIL.

- [x] **Step 3: Implement** `CARD_PART_PRODUCERS` and `calculateAnalysisCards` (loop producers, merge by scope+id, sort parts by `order`).

- [x] **Step 4: Run to verify it passes + shared typecheck**

Run: `pnpm --filter @oriachad/shared exec vitest run src/domain/analysis-cards/calculate.test.ts && pnpm --filter @oriachad/shared typecheck`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add packages/shared/src/domain/analysis-cards/calculate.ts packages/shared/src/domain/analysis-cards/calculate.test.ts packages/shared/src/index.ts
git commit -m "feat(shared): analysis-cards assembler and producer registry"
```

---

### Task 7: `analysis_card_snapshots` table + migration

**Files:**
- Modify: `apps/api/src/db/schema/analyses.ts`
- Create: migration under `apps/api/src/db/migrations/`

**Interfaces:**
- Produces: table `analysis_card_snapshots(id, adviser_id → users, school_year_id → school_years, computed_at timestamptz, payload jsonb)` with unique `(adviser_id, school_year_id)`.

- [x] **Step 1: Add the table** to `analyses.ts` with `payload: jsonb('payload').$type<AnalysisCardDataset>()`, cascade FKs, and the unique index.

- [x] **Step 2: Generate the migration**

Run: `pnpm db:generate`
Expected: a new migration file adding the table.

- [x] **Step 3: Apply + verify**

Run: `pnpm db:migrate`
Expected: table exists (no error).

- [x] **Step 4: Commit**

```bash
git add apps/api/src/db/schema/analyses.ts apps/api/src/db/migrations
git commit -m "feat(db): analysis_card_snapshots table"
```

---

### Task 8: `AnalysisCardsService` + controller + module wiring

**Files:**
- Create: `apps/api/src/analyses/cards/analysis-cards.service.ts`, `.../analysis-cards.controller.ts`, `apps/api/test/analysis-cards.e2e.test.ts`
- Modify: `apps/api/src/analyses/analyses.module.ts`

**Interfaces:**
- Consumes: Task 6 `calculateAnalysisCards`; `PastSchoolingService.get` (reuse `result.findings`); Task 7 table; `SchoolYearService`.
- Produces: `POST /analyses/cards/compute` → `CardSnapshotResponse` (upsert); `GET /analyses/cards` → `CardSnapshotResponse` (`@AllowPreviousYear`; `{ computedAt: null, dataset: null }` when none). Both `@AdviserScoped()`.

- [x] **Step 1: Write the failing e2e test** — seed curriculum + a class with students + current-year grades; `GET` before compute returns `{ computedAt: null }`; `POST compute` returns a dataset with the class card; `GET` after returns the same snapshot; compute as a past-year scope is rejected (403/422 per scope guard) while `GET` still returns the stored snapshot.

- [x] **Step 2: Run to verify it fails**

Run: `pnpm --filter @oriachad/api exec vitest run test/analysis-cards.e2e.test.ts`
Expected: FAIL (routes absent).

- [x] **Step 3: Implement the service** — load classes (with `levelId`/`specialtyId` + names), enrolled students with marks grouped by term (`grades` where adviser+year), subject names; build `CardComputeInput`; call `PastSchoolingService.get` for findings; call `calculateAnalysisCards(input, new Date().toISOString())`; upsert the snapshot row on compute; plain read on get. Controller wires the two routes; register service+controller in `analyses.module.ts`.

- [x] **Step 4: Run to verify it passes**

Run: `pnpm --filter @oriachad/api exec vitest run test/analysis-cards.e2e.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/api/src/analyses/cards apps/api/src/analyses/analyses.module.ts apps/api/test/analysis-cards.e2e.test.ts
git commit -m "feat(api): analysis-cards compute+read endpoints and snapshot storage"
```

---

### Task 9: Frontend card primitives + part-renderer registry

**Files:**
- Create: `apps/web/src/components/analyses/cards/CardEntityPicker.tsx`, `GradeBandTable.tsx`, `CardSection.tsx`, `part-renderers.tsx`, `part-renderers.test.tsx`

**Interfaces:**
- Consumes: shared types; `apiFetch`; existing Odoo table components.
- Produces: `CardEntityPicker` (props: scope-specific option lists + selected id + onChange, no year field); `GradeBandTable` (props: `AggregatedGradesData | SubjectGradesData`); `CardSection` wrapper; `const CARD_PART_RENDERERS: Record<string, (data: unknown) => ReactNode>` with `GRADES` and `PAST_SCHOOLING`; `renderParts(parts: CardPart[]): ReactNode`.

- [x] **Step 1: Write the failing test** — `renderParts` with a `GRADES` part (aggregated) renders subject rows + band columns; with an unknown key renders nothing (no throw); a `PAST_SCHOOLING` part lists diagnoses.

- [x] **Step 2: Run to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/analyses/cards/part-renderers.test.tsx`
Expected: FAIL.

- [x] **Step 3: Implement** the primitives and the registry; `renderParts` maps keys to renderers and skips unknown keys.

- [x] **Step 4: Run to verify it passes**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/analyses/cards/part-renderers.test.tsx`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/components/analyses/cards
git commit -m "feat(web): analysis-card primitives and part-renderer registry"
```

---

### Task 10: The six read-only card pages

**Files:**
- Create: `apps/web/src/app/(app)/analyses/cards/{student,class,level,subject,specialty,establishment}/page.tsx`, `apps/web/src/app/(app)/analyses/cards/cards.test.tsx`

**Interfaces:**
- Consumes: Task 9 components; `GET /analyses/cards`; `/classes`, `/students`, `/subjects`, `levels`, `streams` list endpoints for the pickers (global year via `apiFetch`).

- [x] **Step 1: Write the failing test** — mock `GET /analyses/cards` with a snapshot; the student page, given a selected class+student, renders that student's parts; when the snapshot `computedAt` is null, the page shows the "run the analysis" empty state linking to the analysis page; the specialty page with empty `specialties` shows an empty state.

- [x] **Step 2: Run to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run "src/app/(app)/analyses/cards/cards.test.tsx"`
Expected: FAIL.

- [x] **Step 3: Implement the pages** — each fetches the snapshot once, uses `CardEntityPicker` (no year field), filters to the selected entity by id, and `renderParts(entity.parts)`; show `computedAt`; empty states per Review Focus.

- [x] **Step 4: Run to verify it passes + web typecheck**

Run: `pnpm --filter @oriachad/web exec vitest run "src/app/(app)/analyses/cards/cards.test.tsx" && pnpm --filter @oriachad/web typecheck`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add "apps/web/src/app/(app)/analyses/cards"
git commit -m "feat(web): six read-only analysis-card pages"
```

---

### Task 11: "Save results" compute action + header links

**Files:**
- Modify: `apps/web/src/app/(app)/analyses/past-schooling/page.tsx` (or `analyses/page.tsx`) — add the compute action; `apps/web/src/components/shell/HeaderQuickActions.tsx` — point the six بطاقة links at `/analyses/cards/*`.
- Test: extend `apps/web/src/components/shell/header-quick-actions.test.tsx`.

**Interfaces:**
- Consumes: `POST /analyses/cards/compute`.

- [x] **Step 1: Write the failing test** — the quick-actions menu links (بطاقة التلميذ/القسم/المستوى/المادة/المؤسسة + Specialty) have `href` `/analyses/cards/{student,class,level,subject,establishment,specialty}`.

- [x] **Step 2: Run to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/shell/header-quick-actions.test.tsx`
Expected: FAIL.

- [x] **Step 3: Implement** the header link changes and add a "حفظ النتائج" button on the analysis page that calls `POST /analyses/cards/compute` and surfaces success/`computedAt`.

- [x] **Step 4: Run to verify it passes**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/shell/header-quick-actions.test.tsx`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add "apps/web/src/app/(app)/analyses" apps/web/src/components/shell/HeaderQuickActions.tsx apps/web/src/components/shell/header-quick-actions.test.tsx
git commit -m "feat(web): compute action on analysis page and card header links"
```

---

### Task 12: Analysis-author guide + references

**Files:**
- Create: `docs/analyses/adding-an-analysis.md`, `apps/api/src/analyses/README.md`, root `CLAUDE.md`
- Modify: header comment in `packages/shared/src/domain/analysis-cards/calculate.ts` (points to the guide)

- [x] **Step 1: Write the guide** — spec §"The analysis-author guide" contents: what an analysis is, the every-analysis-contributes-a-part rule, the `CardPartProducer`/`CardPart` contract, backend checklist (producer + data schema + register in `CARD_PART_PRODUCERS` + golden test), frontend checklist (renderer + register in `CARD_PART_RENDERERS`), scope rules, naming, snapshot/compat note (key rename needs recompute; unknown keys skipped), and a worked mini-example.

- [x] **Step 2: Wire references** — `apps/api/src/analyses/README.md` and root `CLAUDE.md` link the guide; add the header comment in `calculate.ts`.

- [x] **Step 3: Verify links resolve**

Run: `pnpm format:check` (and a manual check that the referenced path exists).
Expected: PASS; paths valid.

- [x] **Step 4: Commit**

```bash
git add docs/analyses/adding-an-analysis.md apps/api/src/analyses/README.md CLAUDE.md packages/shared/src/domain/analysis-cards/calculate.ts
git commit -m "docs: analysis-author guide for adding card parts"
```
