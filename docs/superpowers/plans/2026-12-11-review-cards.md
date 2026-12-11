# Review Cards (بطاقات المراجعة) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the end-to-end Review Cards (`بطاقات المراجعة`) feature in `newversion` — pure allocation/scheduling in `@oriachad/shared`, multi-tenant Drizzle persistence & NestJS API in `@oriachad/api`, Typst PDF generation, and an interactive RTL web workspace with batch generation and impact tracking in `@oriachad/web`.

**Architecture:** All domain math (weakness weighting, Hamilton discrete session allocation, spaced-repetition weekly scheduler, holiday-aware day counting, and impact delta calculation) lives as pure, side-effect-free TypeScript functions in `packages/shared`. The NestJS `ReviewCardsModule` follows `controller → service → repository → drizzle` scoped by `adviserId` + `schoolYearId`, reuses `terms`, `holidays`, `curriculum`, `grades`, and `TypstService`, and exposes REST endpoints consumed exclusively via `apps/web/src/services/review-cards.service.ts`.

**Tech Stack:** TypeScript, Zod, Vitest (`@oriachad/shared`), NestJS, Drizzle ORM, PostgreSQL / PGlite (`@oriachad/api`), Typst (`@myriaddreamin/typst-ts-node-compiler`), Next.js App Router, React 19, Tailwind CSS (`@oriachad/web`).

**Spec:** `docs/superpowers/specs/2026-12-11-review-cards-design.md`

---

## Global Constraints

- Follow `AGENTS.md` layering: web pages/components call `apps/web/src/services/**` only (never `apiFetch`); API controllers never import `drizzle-orm` or `db`; no `any` anywhere (`@typescript-eslint/no-explicit-any` is an error).
- Rebuild `@oriachad/shared` (`pnpm --filter @oriachad/shared build`) after any change in `packages/shared` before typechecking/testing `api` or `web`.
- Multi-tenant isolation: every query and mutation in `apps/api/src/review-cards/` MUST scope by `adviserId` and `schoolYearId`.
- UI is Arabic, RTL, using existing `AppShell` and `navIcon` patterns.
- No `// eslint-disable`, `@ts-ignore`, `as any`, `.skip`, or deleted assertions.
- Definition of Done for every touched package: `typecheck && lint && test` exits `0`.

## Review Focus

1. **Overlapping or inverted availability windows** (e.g., `18:00–17:00` or two overlapping slots on the same day): Zod schema and scheduler MUST reject invalid/overlapping windows with a clear validation error rather than producing negative durations or double-booked slots. (Pinned in Task 1)
2. **All-absent or zero-eligible-subjects student** (e.g., all graded subjects are in `excludedSubjectCodes` or all marks are `null`/`isAbsent`): allocator MUST return an empty allocation with an explicit `NO_ELIGIBLE_SUBJECTS` readiness/domain result rather than dividing by zero (`NaN`). (Pinned in Task 1)
3. **Adviser has no active school year or missing `terms.examStartsOn`**: `GET /review-cards/readiness` and `POST /review-cards/generate` MUST return structured readiness/domain errors, never `NullPointerException` / `500`. (Pinned in Task 3 & Task 4)
4. **Concurrent or repeated batch generation for the same `(studentId, targetTerm)`**: regenerating when an existing card is `FINALIZED` or `DELIVERED` MUST NOT silently overwrite finalized/delivered cards; only `DRAFT` cards are overwritten in place (or skipped with a reported count in batch). (Pinned in Task 4)
5. **Drag-and-drop slot edit with overlapping times or cross-adviser `reviewCardId`**: `PUT /review-cards/:id/slots` MUST reject overlapping intervals on the same day and return `404`/`403` if the card belongs to another adviser. (Pinned in Task 4)

---

### Task 1: Shared Domain Engine & Zod Schemas (`@oriachad/shared`)

**Files:**
- Create: `packages/shared/src/schemas/review-cards.ts`
- Create: `packages/shared/src/domain/review-cards/types.ts`
- Create: `packages/shared/src/domain/review-cards/allocate.ts`
- Create: `packages/shared/src/domain/review-cards/schedule.ts`
- Create: `packages/shared/src/domain/review-cards/impact.ts`
- Create: `packages/shared/src/domain/review-cards/index.ts`
- Modify: `packages/shared/src/index.ts` (export new schemas & domain)
- Test: `packages/shared/src/domain/review-cards/review-cards.test.ts`

**Interfaces:**
- Consumes: `Term` from `packages/shared/src/domain/enums.ts`
- Produces:
  - Zod schemas & types in `packages/shared/src/schemas/review-cards.ts`: `availabilitySlotSchema`, `reviewCardSettingsSchema`, `updateReviewCardSettingsSchema`, `createAvailabilityPresetSchema`, `generateReviewCardSchema`, `generateBatchReviewCardsSchema`, `updateReviewCardSlotsSchema`, `updateReviewCardStatusSchema`, `ReviewCardStatus`, `ReviewTaskType`, `ReviewCardView`, `ReviewCardReadinessView`, `ReviewCardImpactView`.
  - Pure functions in `packages/shared/src/domain/review-cards/`:
    - `countEffectiveStudyDays(startDate: string, endDate: string, holidays: Array<{ startsOn: string; endsOn: string }>): { totalDays: number; holidayDays: number; effectiveDays: number }`
    - `allocateSubjectMinutes(input: AllocationInput): AllocationResult`
    - `scheduleWeeklySlots(input: ScheduleInput): ScheduledSlot[]`
    - `computeStudentImpact(input: ImpactInput): StudentImpactResult`

- [ ] **Step 1: Write failing unit & golden tests in `packages/shared/src/domain/review-cards/review-cards.test.ts`**

Include tests covering:
- `test_20_out_of_20_student_does_not_divide_by_zero`: all subjects have `mark: 20`; `totalWeight > 0`, `sum(allocatedMinutes) === totalWeeklyMinutes`.
- `test_hamilton_remainder_preserves_exact_total_minutes`: prime `totalWeeklyMinutes` (e.g., `317`) across 5 subjects; `sum(allocatedMinutes) === 317`.
- `test_missing_or_absent_marks_excluded_not_zero`: subject with `mark: null` or `isAbsent: true` is excluded from weighting, not treated as `0/20`.
- `test_all_subjects_missing_or_excluded_returns_empty_without_nan`: returns `{ ok: false, reason: 'NO_ELIGIBLE_SUBJECTS' }`.
- `test_spaced_repetition_avoids_same_day_stacking`: 2 sessions of `MATH` placed on different days when 2+ days have capacity.
- `test_availability_slot_rejects_inverted_or_overlapping_windows`: `availabilitySlotSchema` / `slotsListSchema` rejects `18:00–17:00` and overlapping intervals on same `dayOfWeek`.
- `test_effective_study_days_subtracts_holidays`: 20-day window with a 4-day holiday returns `effectiveDays: 16`.
- `test_impact_delta_computation`: computes `averageDelta` and per-subject `markDelta`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test -- src/domain/review-cards/review-cards.test.ts`
Expected: FAIL (modules do not exist).

- [ ] **Step 3: Implement Zod schemas in `packages/shared/src/schemas/review-cards.ts`**

Define schemas for settings, presets, availability slots (with `.refine()` validating `HH:mm` format, `startTime < endTime`, and no overlaps within a day), generation requests, slot updates, status transitions (`DRAFT | FINALIZED | DELIVERED`), and response DTO types (`ReviewCardView`, `ReviewCardReadinessView`, `ReviewCardImpactView`).

- [ ] **Step 4: Implement pure domain functions in `packages/shared/src/domain/review-cards/`**

Implement `types.ts`, `allocate.ts` (weakness floor `0.05`, Hamilton largest-remainder, `insufficientTime` flagging), `schedule.ts` (greedy spaced-repetition placement across `availabilitySlots`, `REVISION`/`EXERCISES`/`SUMMARY` tagging, and `countEffectiveStudyDays`), `impact.ts`, and `index.ts`. Re-export from `packages/shared/src/index.ts`.

- [ ] **Step 5: Run tests, build, typecheck, and lint for `@oriachad/shared`**

Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test`
Expected: PASS (exit 0).

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/schemas/review-cards.ts packages/shared/src/domain/review-cards packages/shared/src/index.ts
git commit -m "feat(shared): add review cards domain engine, schemas, and golden tests"
```

---

### Task 2: Database Schema & Migration (`@oriachad/api`)

**Files:**
- Create: `apps/api/src/db/schema/review-cards.ts`
- Modify: `apps/api/src/db/schema/index.ts` (export `./review-cards`)
- Create: `apps/api/src/db/migrations/0076_*.sql` (via `drizzle-kit generate`)

**Interfaces:**
- Consumes: `users`, `schoolYears` from `core.ts`; `students` from `students.ts`; `subjects` from `subjects.ts`; `termEnum` from `enums.ts`; `timestamps` from `columns.ts`; `AvailabilitySlot`, `ReviewCardStatus`, `ReviewTaskType` from `@oriachad/shared`.
- Produces: Drizzle tables `reviewCardSettings`, `reviewAvailabilityPresets`, `reviewCardBatches`, `reviewCards`, `reviewCardSubjects`, `reviewCardSlots` and their relations.

- [ ] **Step 1: Create `apps/api/src/db/schema/review-cards.ts`**

Define all 6 tables matching Spec §5.1 with:
- Proper foreign keys (`onDelete: 'cascade'` for adviser/student/card ownership, `set null` for `batchId`).
- Unique index on `review_card_settings.adviserId`.
- Unique index on `review_cards (adviserId, schoolYearId, studentId, targetTerm)`.
- Indexes on `adviserId`, `schoolYearId`, `batchId`, `reviewCardId`.

- [ ] **Step 2: Export from `apps/api/src/db/schema/index.ts`**

Add `export * from './review-cards';`.

- [ ] **Step 3: Generate Drizzle migration and verify typecheck**

Run: `pnpm --filter @oriachad/api db:generate && pnpm --filter @oriachad/api typecheck`
Expected: New SQL migration generated in `apps/api/src/db/migrations/` and `typecheck` exits `0`.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/db/schema/review-cards.ts apps/api/src/db/schema/index.ts apps/api/src/db/migrations/
git commit -m "feat(api): add review cards database schema and migration"
```

---

### Task 3: Backend Repository, Settings, Presets & Readiness (`@oriachad/api`)

**Files:**
- Create: `apps/api/src/review-cards/review-cards.repository.ts`
- Create: `apps/api/src/review-cards/review-cards-settings.service.ts`
- Test: `apps/api/test/review-cards-settings.e2e.test.ts`

**Interfaces:**
- Consumes: `OwnerScope` from `../access/scope`, Drizzle `db` from `../db/db.service`, `terms`/`holidays` from `core.ts`, `grades` from `grades.ts`, `students`/`classes` from `students.ts`, `curriculum` from `curriculum.ts`, `countEffectiveStudyDays` from `@oriachad/shared`.
- Produces:
  - `ReviewCardsRepository`: all scoped Drizzle queries/mutations for settings, presets, batches, cards, subjects, slots, and readiness/impact data.
  - `ReviewCardsSettingsService`:
    - `getSettings(scope: OwnerScope): Promise<ReviewCardSettings>` (lazy-creates default row on first read)
    - `updateSettings(scope: OwnerScope, dto: UpdateReviewCardSettingsInput): Promise<ReviewCardSettings>`
    - `listPresets(scope: OwnerScope): Promise<AvailabilityPreset[]>`
    - `createPreset(scope: OwnerScope, dto: CreateAvailabilityPresetInput): Promise<AvailabilityPreset>`
    - `deletePreset(scope: OwnerScope, presetId: number): Promise<void>`
    - `checkReadiness(scope: OwnerScope, targetTerm: Term, referenceTerm?: Term): Promise<ReviewCardReadinessView>`

- [ ] **Step 1: Write failing E2E tests in `apps/api/test/review-cards-settings.e2e.test.ts`**

Test:
- `getSettings` returns defaults (`90/60/45`, `['SPORT', 'ART', 'TAM']`, `minDaysBeforeExam: 15`) and isolates Adviser A from Adviser B.
- `createPreset` & `deletePreset` enforce `adviserId` ownership.
- `checkReadiness` returns `{ ready: false, missingExamDate: true }` cleanly (no 500/NPE) when `terms.examStartsOn` is `null`, and subtracts `holidays` when set.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test -- test/review-cards-settings.e2e.test.ts`
Expected: FAIL (files not found).

- [ ] **Step 3: Implement `ReviewCardsRepository` and `ReviewCardsSettingsService`**

Ensure every query filters by `scope.adviserId` (and `schoolYearId` where applicable). Use `countEffectiveStudyDays` from `@oriachad/shared` in `checkReadiness`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @oriachad/api test -- test/review-cards-settings.e2e.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/review-cards/review-cards.repository.ts apps/api/src/review-cards/review-cards-settings.service.ts apps/api/test/review-cards-settings.e2e.test.ts
git commit -m "feat(api): add review cards repository, settings, presets, and readiness check"
```

---

### Task 4: Backend Generation (Single & Batch), Slot Editing, Status & Impact (`@oriachad/api`)

**Files:**
- Create: `apps/api/src/review-cards/review-cards.service.ts`
- Create: `apps/api/src/review-cards/review-cards.controller.ts`
- Create: `apps/api/src/review-cards/review-cards.module.ts`
- Modify: `apps/api/src/app.module.ts` (import `ReviewCardsModule`)
- Test: `apps/api/test/review-cards.e2e.test.ts`

**Interfaces:**
- Consumes: `ReviewCardsRepository`, `ReviewCardsSettingsService`, `allocateSubjectMinutes`, `scheduleWeeklySlots`, `computeStudentImpact` from `@oriachad/shared`.
- Produces:
  - `ReviewCardsService`:
    - `listCards(scope: OwnerScope, filter: ListReviewCardsQuery): Promise<ReviewCardSummaryView[]>`
    - `getCard(scope: OwnerScope, id: number): Promise<ReviewCardView>`
    - `generateSingle(scope: OwnerScope, dto: GenerateReviewCardInput): Promise<ReviewCardView>`
    - `generateBatch(scope: OwnerScope, dto: GenerateBatchReviewCardsInput): Promise<BatchGenerationResultView>`
    - `updateSlots(scope: OwnerScope, id: number, dto: UpdateReviewCardSlotsInput): Promise<ReviewCardView>`
    - `updateStatus(scope: OwnerScope, id: number, status: ReviewCardStatus): Promise<ReviewCardView>`
    - `getImpact(scope: OwnerScope, targetTerm: Term): Promise<ReviewCardImpactView>`
  - `ReviewCardsController` at `@Controller('review-cards')` with all routes from Spec §6.

- [ ] **Step 1: Write failing E2E tests in `apps/api/test/review-cards.e2e.test.ts`**

Test:
- Single generation creates `review_cards`, `review_card_subjects`, and `review_card_slots` inside a transaction (`withTransaction` / UoW).
- Batch generation for a `classId` or `studentIds[]` creates a `review_card_batches` record and cards for eligible students; skips `FINALIZED`/`DELIVERED` cards without overwriting them.
- `PUT /review-cards/:id/slots` rejects overlapping slots on the same day (`400`) and rejects cross-adviser access (`404`).
- `PATCH /review-cards/:id/status` transitions `DRAFT → FINALIZED → DELIVERED`.
- `GET /review-cards/impact?targetTerm=T2` computes `improvedCount`, `totalCount`, and per-student `averageDelta` when T2 grades exist.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test -- test/review-cards.e2e.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `ReviewCardsService`, `ReviewCardsController`, `ReviewCardsModule`, and register in `app.module.ts`**

Controllers validate with Zod schemas from `@oriachad/shared`, extract `OwnerScope`, and delegate to a single service method (never importing `drizzle-orm`).

- [ ] **Step 4: Run tests, typecheck, and lint for `@oriachad/api`**

Run: `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test`
Expected: PASS (exit 0).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/review-cards/ apps/api/src/app.module.ts apps/api/test/review-cards.e2e.test.ts
git commit -m "feat(api): implement review cards generation, batch, slot editing, and impact API"
```

---

### Task 5: Typst PDF Template & Rendering Routes (`@oriachad/api`)

**Files:**
- Create: `apps/api/src/typst/templates/review-card.typ`
- Modify: `apps/api/src/typst/typst.service.ts` (add `'review-card'` to `DOCUMENT_TEMPLATES`)
- Modify: `apps/api/src/review-cards/review-cards.controller.ts` (add `GET :id/pdf` and `GET batches/:batchId/pdf`)
- Test: `apps/api/test/review-cards-pdf.e2e.test.ts`

**Interfaces:**
- Consumes: `TypstService.render` (or `compileTemplate` PDF helper matching `pre-orientation-minutes` / `term-analysis-report`), `ReviewCardsService.getCard`, `ReviewCardsRepository.findCardsByBatch`.
- Produces: PDF binary responses (`application/pdf`) for single review card and merged batch review cards (one A4 page per student).

- [ ] **Step 1: Write failing E2E test in `apps/api/test/review-cards-pdf.e2e.test.ts`**

Test that `GET /review-cards/:id/pdf` and `GET /review-cards/batches/:batchId/pdf` return `200` with `Content-Type: application/pdf` and non-empty `%PDF-` bytes, and `404` for another adviser's card/batch.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test -- test/review-cards-pdf.e2e.test.ts`
Expected: FAIL.

- [ ] **Step 3: Create `apps/api/src/typst/templates/review-card.typ` and wire PDF routes**

Use `doc-theme.typ` RTL styling: header with student/class/establishment, revision period (`startDate` – `endDate`, `effectiveStudyDays`), subject allocation summary table, and 7-day weekly timetable grid; loop over `cards` array with `#pagebreak()` between students for batch PDFs.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/api test -- test/review-cards-pdf.e2e.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/typst/templates/review-card.typ apps/api/src/typst/typst.service.ts apps/api/src/review-cards/review-cards.controller.ts apps/api/test/review-cards-pdf.e2e.test.ts
git commit -m "feat(api): add Typst PDF template and endpoints for review cards"
```

---

### Task 6: Web Service, Menu Entry & Review Cards Workspace (`@oriachad/web`)

**Files:**
- Modify: `packages/shared/src/menu.ts` (add `review-cards` under orientation/guidance group)
- Modify: `apps/web/src/components/shell/nav-icons.tsx` (map `'review-cards'` icon)
- Create: `apps/web/src/services/review-cards.service.ts`
- Create: `apps/web/src/app/(app)/orientation/review-cards/page.tsx`
- Create: `apps/web/src/components/review-cards/ReadinessBanner.tsx`
- Create: `apps/web/src/components/review-cards/WeeklyTimetable.tsx`
- Create: `apps/web/src/components/review-cards/BatchGenerateDialog.tsx`
- Create: `apps/web/src/components/review-cards/ImpactTab.tsx`
- Create: `apps/web/src/components/review-cards/SettingsDialog.tsx`
- Test: `apps/web/src/components/review-cards/WeeklyTimetable.test.tsx`

**Interfaces:**
- Consumes: All endpoints from `ReviewCardsController` via `apps/web/src/services/review-cards.service.ts`, types from `@oriachad/shared`.
- Produces: Visible route `/orientation/review-cards` with 3 tabs/views: Cards & Timetable (single + batch generation, drag-and-drop slot editing, PDF print), Impact Dashboard, and Settings/Presets.

- [ ] **Step 1: Write failing component test in `apps/web/src/components/review-cards/WeeklyTimetable.test.tsx`**

Test:
- Renders 7 RTL days, displays placed subject blocks with duration and `taskType` badge.
- Shows warning badge on subjects with `insufficientTime === true`.
- Moving a slot triggers `onSaveSlots` with updated `dayOfWeek`/`startTime`/`endTime`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- src/components/review-cards/WeeklyTimetable.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Register menu item in `packages/shared/src/menu.ts` (rebuild `shared`) & `nav-icons.tsx`**

Add `{ key: 'review-cards', labelAr: 'بطاقات المراجعة', href: '/orientation/review-cards', ... }` and rebuild `@oriachad/shared`.

- [ ] **Step 4: Implement `apps/web/src/services/review-cards.service.ts` and UI components**

Ensure all API calls go through `review-cards.service.ts` (zero `apiFetch` in components). Support drag-and-drop or accessible move controls on `WeeklyTimetable.tsx` so keyboard and mouse users can reschedule slots.

- [ ] **Step 5: Run tests, typecheck, and lint for `@oriachad/web`**

Run: `pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test`
Expected: PASS (exit 0).

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/menu.ts apps/web/src/components/shell/nav-icons.tsx apps/web/src/services/review-cards.service.ts apps/web/src/app/\(app\)/orientation/review-cards/ apps/web/src/components/review-cards/
git commit -m "feat(web): add review cards workspace, timetable editor, batch dialog, and impact view"
```

---

### Task 7: Term Analysis & Student Profile Integration + Final Verification

**Files:**
- Modify: Term Analysis results toolbar in `apps/web/src/app/(app)/analyses/term-analysis/` (add "توليد بطاقات مراجعة للمتعثرين" link/action passing filtered `studentIds` or `analysisId` to `/orientation/review-cards`)
- Modify: Student profile page in `apps/web/src/app/(app)/data/students/` (add "بطاقة المراجعة" quick link)
- Test: `apps/web/src/components/review-cards/BatchGenerateDialog.test.tsx`

**Interfaces:**
- Consumes: `/orientation/review-cards?studentIds=...` or `?studentId=...` query params handled in `orientation/review-cards/page.tsx`.
- Produces: Seamless entry from Term Analysis (`TCE003`/`TCE004`) and Student Profile into Review Cards.

- [ ] **Step 1: Write failing test in `apps/web/src/components/review-cards/BatchGenerateDialog.test.tsx`**

Test that pre-selected `studentIds` from query params/props pre-populate the batch generation dialog and call `reviewCardsService.generateBatch`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- src/components/review-cards/BatchGenerateDialog.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Wire entry points in Term Analysis and Student Profile, and query-param handling in `/orientation/review-cards`**

- [ ] **Step 4: Run full verification gate across all 3 packages**

Run:
```bash
pnpm --filter @oriachad/shared build && \
pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test && \
pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test && \
pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test
```
Expected: All 9 checks + build exit `0`.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/
git commit -m "feat(web): integrate review cards entry points from term analysis and student profile"
```
