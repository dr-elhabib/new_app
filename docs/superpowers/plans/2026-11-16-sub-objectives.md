# Sub-Objectives and Run Schedule (Month/Week) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 
1. Add procedural sub-objectives (`sub_objectives`) linked to general objectives (`general_objectives`), managed hierarchically in `/admin/card-lookups` and displayed automatically beneath selected general objectives in reference and technical cards.
2. Replace legacy `defaultStartOffsetDays` and `defaultDurationDays` with Algerian orientation standard `runMonth` (1–12) and `runWeek` (1–4) across database, schemas, API, and UI in reference cards and technical cards.

**Architecture:** 
1. Database:
   - Create `sub_objectives` table (`id`, `objective_id` references `general_objectives(id)`, `content_ar`, `archived_at`, `timestamps`).
   - Add `run_month` (integer, 1-12) and `run_week` (integer, 1-4) to `reference_cards` and `technical_cards`.
   - Drop `default_start_offset_days` and `default_duration_days` from `reference_cards`.
2. Shared:
   - Define `SubObjectiveDto`, `createSubObjectiveSchema`, `updateSubObjectiveSchema`, extend `GeneralObjectiveDto` with `subObjectives: SubObjectiveDto[]`.
   - Update `createCardSchema`, `updateCardSchema`, `ReferenceCardDto`, `TechnicalCardDetail`, etc. to replace offset/duration with `runMonth` and `runWeek`.
   - Update `defaultItemDates` or program date calculations to work from month/week.
3. API:
   - Provide CRUD endpoints for sub-objectives in `CardLookupsController` & `CardLookupsService`.
   - Update `reference-cards.service.ts` and `technical-cards.service.ts` to handle `runMonth` and `runWeek`.
4. Frontend:
   - In `/admin/card-lookups`: hierarchical view of general objectives and their sub-objectives with add/edit/archive modals.
   - In `/admin/cards/[id]`: replace offset/duration with Month (سبتمبر..جوان) and Week (الأسبوع 1..4) dropdowns; render sub-objectives under checked general objectives.
   - In `/cards/[id]`: display/edit `runMonth` and `runWeek`; render sub-objectives under checked general objectives.

**Tech Stack:** NestJS, Drizzle ORM, PGlite/PostgreSQL, Zod, Next.js (App Router), React 19, Tailwind CSS.

---

## Global Constraints

- Algerian school months: 9 (سبتمبر), 10 (أكتوبر), 11 (نوفمبر), 12 (ديسمبر), 1 (جانفي), 2 (فيفري), 3 (مارس), 4 (أفريل), 5 (ماي), 6 (جوان), 7 (جويلية).
- Weeks: 1 (الأسبوع الأول), 2 (الأسبوع الثاني), 3 (الأسبوع الثالث), 4 (الأسبوع الرابع).
- Card join tables remain linked to `general_objectives(id)`.
- Sub-objectives appear automatically under checked general objectives on cards without individual checkboxes.

---

## Review Focus

1. `runMonth` (1-12) and `runWeek` (1-4) validation rejects out-of-range numbers (e.g. month 13 or week 5).
2. Existing reference cards and technical cards smoothly migrate without loss of data.
3. Selecting a general objective on a card displays its sub-objectives cleanly even if sub-objectives list is empty.
4. Annual program generation calculates sensible dates from `runMonth` and `runWeek` for the active school year.
5. Archiving a sub-objective immediately excludes it from both the lookups manager and the card display.

---

### Task 1: Shared Schemas, Enums, and Types

**Files:**
- Modify: `packages/shared/src/schemas/card-lookups.ts`
- Modify: `packages/shared/src/schemas/card-lookups.test.ts`
- Modify: `packages/shared/src/schemas/cards.ts`
- Modify: `packages/shared/src/domain/programs.ts`
- Modify: `packages/shared/src/domain/programs.test.ts`

**Interfaces:**
- Produces:
  - `SubObjectiveDto`, `createSubObjectiveSchema`, `updateSubObjectiveSchema`, `GeneralObjectiveDto.subObjectives`
  - `runMonth?: number | null`, `runWeek?: number | null` on card schemas and DTOs (replacing `defaultStartOffsetDays` and `defaultDurationDays`)

- [ ] **Step 1: Write failing schema tests**

Update `packages/shared/src/schemas/card-lookups.test.ts` for sub-objective schemas.
Update `packages/shared/src/schemas/cards.ts` schema tests to verify `runMonth` and `runWeek` validation.

- [ ] **Step 2: Run test to verify failure**

Run: `pnpm --filter @oriachad/shared test`
Expected: FAIL.

- [ ] **Step 3: Implement shared schemas and domain helpers**

1. In `packages/shared/src/schemas/card-lookups.ts`:
   - Add `createSubObjectiveSchema`, `updateSubObjectiveSchema`, `SubObjectiveDto`.
   - Update `GeneralObjectiveDto` with `subObjectives?: SubObjectiveDto[]`.
2. In `packages/shared/src/schemas/cards.ts`:
   - In `createCardSchema` & `updateCardSchema`: remove `defaultStartOffsetDays`, `defaultDurationDays`; add `runMonth: z.number().int().min(1).max(12).nullable().optional()`, `runWeek: z.number().int().min(1).max(4).nullable().optional()`.
   - Update DTO interfaces (`ReferenceCardDto`, `TechnicalCardDetail`, etc.).
3. In `packages/shared/src/domain/programs.ts`:
   - Update `defaultItemDates` or add helper converting `(yearStartsOn, runMonth, runWeek, holidays)` to `{ plannedStart, plannedEnd }`.

- [ ] **Step 4: Run test and build shared package**

Run: `pnpm --filter @oriachad/shared test && pnpm --filter @oriachad/shared build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/
git commit -m "feat(shared): add sub-objective schemas and runMonth/runWeek schedule fields"
```

---

### Task 2: Database Schema & Migration

**Files:**
- Modify: `apps/api/src/db/schema/card-lookups.ts`
- Modify: `apps/api/src/db/schema/cards.ts`
- Create: Migration `apps/api/src/db/migrations/0034_*.sql`
- Modify: `apps/api/src/db/seeds/card-lookups.ts`

**Interfaces:**
- Produces:
  - `sub_objectives` table
  - `run_month`, `run_week` columns on `reference_cards` and `technical_cards`
  - Removal of `default_start_offset_days` and `default_duration_days` from `reference_cards`

- [ ] **Step 1: Update Drizzle schemas**

1. In `apps/api/src/db/schema/card-lookups.ts`:
   - Define `subObjectives` table and Drizzle relations with `generalObjectives`.
2. In `apps/api/src/db/schema/cards.ts`:
   - In `referenceCards`: remove `defaultStartOffsetDays`, `defaultDurationDays`; add `runMonth: integer('run_month')`, `runWeek: integer('run_week')`.
   - In `technicalCards`: add `runMonth: integer('run_month')`, `runWeek: integer('run_week')`.

- [ ] **Step 2: Generate and apply migration**

```bash
pnpm --filter @oriachad/api db:generate
pnpm --filter @oriachad/api db:migrate
```
Expected: Migration generated and applied with 0 errors.

- [ ] **Step 3: Update seed data**

In `apps/api/src/db/seeds/card-lookups.ts`, add initial sub-objectives for the default general objectives.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/db/
git commit -m "feat(api): add sub_objectives table and run_month/run_week columns"
```

---

### Task 3: Backend API Services & Controllers with Tests

**Files:**
- Modify: `apps/api/src/admin/card-lookups.service.ts`
- Modify: `apps/api/src/admin/card-lookups.controller.ts`
- Modify: `apps/api/src/admin/reference-cards.service.ts`
- Modify: `apps/api/src/cards/technical-cards.service.ts`
- Modify: `apps/api/src/programs/year-program.service.ts`
- Modify: `apps/api/test/card-lookups.e2e.test.ts`
- Modify: `apps/api/test/reference-cards.e2e.test.ts`
- Modify: `apps/api/test/technical-cards.e2e.test.ts`

**Interfaces:**
- Produces:
  - `POST /api/admin/general-objectives/:objectiveId/sub-objectives`
  - `PUT /api/admin/sub-objectives/:id`
  - `POST /api/admin/sub-objectives/:id/archive`
  - `GET /api/admin/general-objectives` nests active `subObjectives`
  - Reference cards & Technical cards CRUD handles `runMonth` and `runWeek`

- [ ] **Step 1: Update E2E tests**

In `card-lookups.e2e.test.ts`: add full lifecycle tests for sub-objectives.
In `reference-cards.e2e.test.ts` & `technical-cards.e2e.test.ts`: replace `defaultStartOffsetDays` with `runMonth: 10, runWeek: 2`.

- [ ] **Step 2: Run tests to verify failure**

Run: `pnpm --filter @oriachad/api test`
Expected: FAIL.

- [ ] **Step 3: Implement Services and Controllers**

1. `CardLookupsService` & `CardLookupsController`:
   - Sub-objectives CRUD and nested `subObjectives` in `listGeneralObjectives()`.
2. `ReferenceCardsService` & `TechnicalCardsService`:
   - Map `runMonth` and `runWeek`.
3. `YearProgramService`:
   - Map items with month/week into program schedule.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @oriachad/api test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/ apps/api/test/
git commit -m "feat(api): implement sub-objectives CRUD and runMonth/runWeek handling"
```

---

### Task 4: Admin Lookups UI (`/admin/card-lookups`)

**Files:**
- Modify: `apps/web/src/app/(app)/admin/card-lookups/page.tsx`
- Modify: `apps/web/src/app/(app)/admin/card-lookups/card-lookups.test.tsx`

**Interfaces:**
- Produces:
  - Tree/nested card layout in "الأهداف العامة" tab:
    - General objective row with edit/archive actions and `+ هدف فرعي` button.
    - Sub-objective items indented with bullet, edit, and archive buttons.
    - Modal for adding/editing a sub-objective.

- [ ] **Step 1: Write failing UI tests**

In `card-lookups.test.tsx`, assert that sub-objectives are displayed, modal opens, and create/edit/archive work.

- [ ] **Step 2: Run test to verify failure**

Run: `pnpm --filter @oriachad/web test src/app/\(app\)/admin/card-lookups/card-lookups.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement sub-objectives tree in UI**

Update `apps/web/src/app/(app)/admin/card-lookups/page.tsx` with hierarchical display and actions.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/web test src/app/\(app\)/admin/card-lookups/card-lookups.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/\(app\)/admin/card-lookups/
git commit -m "feat(web): add hierarchical sub-objectives management in card-lookups"
```

---

### Task 5: Cards UI Updates (`/admin/cards/[id]` and `/cards/[id]`)

**Files:**
- Modify: `apps/web/src/app/(app)/admin/cards/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/admin/cards/[id]/admin-card-edit.test.tsx`
- Modify: `apps/web/src/app/(app)/cards/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/cards/[id]/technical-card-detail.test.tsx`

**Interfaces:**
- Produces:
  - In Reference Card Editor (`/admin/cards/[id]`):
    - Replace offset/duration inputs with `runMonth` (شهر الإنجاز) and `runWeek` (أسبوع الإنجاز) selects.
    - Beneath each checked general objective, render its sub-objectives as bulleted list.
  - In Technical Card Detail / Edit (`/cards/[id]`):
    - Display/edit `runMonth` and `runWeek`.
    - Under "الأهداف العامة", display sub-objectives indented below checked general objectives.

- [ ] **Step 1: Update component tests**

Update `admin-card-edit.test.tsx` and `technical-card-detail.test.tsx` for new fields and sub-objectives display.

- [ ] **Step 2: Run tests to verify failure**

Run tests in `apps/web`.
Expected: FAIL.

- [ ] **Step 3: Implement UI updates**

Update both pages with Month/Week selectors and sub-objectives indented display.

- [ ] **Step 4: Run tests to verify they pass**

Run:
```bash
pnpm --filter @oriachad/web test src/app/\(app\)/admin/cards/\[id\]/admin-card-edit.test.tsx
pnpm --filter @oriachad/web test src/app/\(app\)/cards/\[id\]/technical-card-detail.test.tsx
```
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/\(app\)/admin/cards/ apps/web/src/app/\(app\)/cards/
git commit -m "feat(web): update cards UI with runMonth/runWeek selects and sub-objectives display"
```

---

### Task 6: Monorepo Build and Full Verification

**Files:**
- Entire repository

- [ ] **Step 1: Typecheck all packages**

```bash
pnpm --filter @oriachad/shared build
pnpm --filter @oriachad/web exec tsc --noEmit
pnpm --filter @oriachad/api exec tsc --noEmit
```
Expected: 0 errors.

- [ ] **Step 2: Run full test suite**

```bash
pnpm test
```
Expected: All tests pass across shared, api, and web.

- [ ] **Step 3: Final commit and verify running dev servers**
