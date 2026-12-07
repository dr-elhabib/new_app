# Progressive Orientation (التوجيه التدريجي) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a wish-change history and a new `PROGRESSIVE_ORIENTATION` analysis (two stations ف1/ف2) that compares finalized pre-orientation stations, raises rule-based signals into a work list, and produces a trajectory card per student, a minutes per level, a card part and two programme cards.

**Architecture:** The computation is a pure function in `@oriachad/shared` (`domain/progressive-orientation/`) that reads finalized pre-orientation history rows (`PreOrientationResult`) and `desire_changes` rows; signals are new metrics of the existing rules engine. The API copies the pre-orientation draft pattern (draft → finalize → append-only history, optimistic `version`) in its own tables; the web page copies the `/orientation/pre` page structure.

**Tech Stack:** pnpm + turbo monorepo · `packages/shared` (TypeScript, Zod, Vitest) · `apps/api` (NestJS, Drizzle/Postgres, Vitest + supertest e2e, Typst) · `apps/web` (Next.js App Router, React, Vitest + Testing Library).

**Spec:** `docs/superpowers/specs/2026-12-06-progressive-orientation-design.md` (read it with this plan; section numbers below refer to it).

## Global Constraints

- AGENTS.md is binding: read `.claude/skills/clean-code-frontend/SKILL.md` before touching `apps/web/**`, `.claude/skills/clean-code-backend/SKILL.md` before `apps/api/**`, **both** before `packages/shared/**`.
- After any change in `packages/shared`, run `pnpm --filter @oriachad/shared build` before checking `web` or `api`.
- Definition of Done per touched package, from the repo root, all exit 0:
  `pnpm --filter @oriachad/<pkg> typecheck && pnpm --filter @oriachad/<pkg> lint && pnpm --filter @oriachad/<pkg> test`.
- No new `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `as any`, `as unknown as X`, `.skip`, `.only`. Test mocks have the exact `@oriachad/shared` response shapes.
- Web: only `src/services/**` and `src/lib/**` call the API. API: controllers never import `drizzle-orm` or the db layer.
- Every query is scoped by `scope.adviserId` and `scope.yearId` (backend skill §5). Writes that span tables go through `this.uow.execute`.
- **Do not commit, push or open a PR** unless the user asks (AGENTS.md §5). Each task ends with a checkpoint (DoD green), not a commit.
- No production data: schema changes are single Drizzle migrations generated with `pnpm --filter @oriachad/api db:generate` (out dir `apps/api/src/db/migrations`), then re-seed.
- Unknown is never 0: a missing value gives `null`, and a `null` metric never fires a rule.
- `analysis-reference-cards.ts`, its test and `seed.ts` hold uncommitted work by the product owner; build on it, do not rewrite or revert it.

## Review Focus

1. **Student whose wish list was emptied between stations** (`after: []`): counted as a change, profile metrics null, not a crash. → Task 4 test `emptied wishes`.
2. **Option removed from the catalogue or not offered at ف2** while the student still has its ف1 profile: delta computed on the option id, no lookup crash. → Task 4 test `option missing from ف2 options`.
3. **Two advisers in the same school** each generate progressive ف2: no draft, note, history, or desire-change row crosses advisers. → Task 6 e2e `cross-adviser isolation`.
4. **Double-click on "توليد" / two tabs editing notes**: generate is idempotent when `inputsVersion` is unchanged; a stale `version` returns 409. → Task 6 e2e `idempotent generate` and `409 on stale version`.
5. **Past school year opened read-only**: GET and PDFs work (`@AllowPreviousYear()`), writes are refused like pre-orientation. → Task 6 e2e `previous year is read-only`.

---

### Task 1: Wish history — storage and write path (shared + API)

**Files:**
- Modify: `packages/shared/src/schemas/pre-orientation.ts` (desire schemas, new view type)
- Modify: `apps/api/src/db/schema/orientation.ts` (new table `desireChanges`)
- Create: migration via `db:generate` (`apps/api/src/db/migrations/0071_*.sql`)
- Modify: `apps/api/src/orientation/desires.repository.ts` (`replaceStudentDesires`, new `listDesireChanges`)
- Modify: `apps/api/src/orientation/desires.service.ts`, `desires.controller.ts`, `desires-import.def.ts:174`
- Test: `apps/api/src/orientation/desires.service.test.ts`, `apps/api/test/desires.e2e.test.ts`, `packages/shared/src/schemas/pre-orientation.test.ts`

**Interfaces:**
- Produces (shared):
  - `desireChangeSourceSchema = z.enum(['GRID', 'ENTRY', 'IMPORT'])`, `type DesireChangeSource`.
  - `classDesiresUpsertSchema` gains `source: z.enum(['GRID', 'ENTRY']).default('GRID')`; `studentDesiresUpsertSchema` gains `reasonAr: z.string().trim().max(500).nullable().optional()`.
  - `interface DesireChangeView { id: number; studentId: number; changedAt: string; source: DesireChangeSource; before: DesireItemInput[]; after: DesireItemInput[]; reasonAr: string | null }`.
- Produces (API):
  - table `desire_changes(id serial, adviser_id, school_year_id, student_id, changed_at timestamptz not null default now(), source varchar(10), before jsonb, after jsonb, reason_ar text null)`, FKs cascade as in `desires`, index `desire_changes_lookup_idx(adviser_id, school_year_id, student_id, changed_at)`.
  - `DesiresRepository.replaceStudentDesires(executor, scope, studentIds, rowsToInsert, meta: { source: DesireChangeSource; reasonsByStudentId?: ReadonlyMap<number, string | null> }): Promise<void>`.
  - `DesiresRepository.listDesireChanges(executor, scope, filter: { studentId?: number; since?: Date; until?: Date }): Promise<DesireChangeView[]>` ordered by `changed_at, id`.
  - `GET /orientation/desires/history/:studentId` → `DesireChangeView[]` (`@AllowPreviousYear()`, student must be the adviser's).

- [ ] **Step 1: Write failing tests**
  - shared: `classDesiresUpsertSchema.parse({ items: [] }).source === 'GRID'`; an item with `reasonAr: 'بعد مقابلة'` parses; `reasonAr` of 501 chars fails.
  - `desires.service.test.ts` → `records one change per student whose ordered wishes changed`: student A `[1:ST,2:L]` → `[1:L,2:ST]`, student B unchanged → exactly one `desire_changes` row for A with `before=[{rank:1,optionId:ST},{rank:2,optionId:L}]`, `after` swapped, `source='GRID'`.
  - `writes nothing when wishes are unchanged`.
  - `first entry is recorded with before = []`.
  - `ENTRY save keeps the reason`: `source: 'ENTRY'`, `reasonAr: 'بعد مقابلة'` → row has both.
  - e2e `desires.e2e.test.ts` → `import commit records IMPORT changes` and `GET history/:studentId returns the student's changes in order`; `history of another adviser's student is 404`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared test -- pre-orientation` and `pnpm --filter @oriachad/api test -- desires` → FAIL (schema field / table missing).
- [ ] **Step 3: Implement**
  - Schema + table + migration (`db:generate`), shared schema fields, `DesireChangeView`.
  - In `replaceStudentDesires`, before the delete, read the current rows of `studentIds` (one query), build each student's list sorted by rank, compare with the new list by `(rank, optionId)` sequence; insert one `desire_changes` row per changed student in the same executor. Reason = `reasonsByStudentId.get(id) ?? null` only when `meta.source === 'ENTRY'`.
  - `saveClassDesires` passes `{ source: input.source, reasonsByStudentId }`; the import commit passes `{ source: 'IMPORT' }`.
- [ ] **Step 4: Run** the same tests → PASS.
- [ ] **Step 5: Checkpoint** — `pnpm --filter @oriachad/shared build`, then DoD for `shared` and `api`.

---

### Task 2: Wish history — entry page reason and timeline (web)

**Files:**
- Modify: `apps/web/src/services/*desires*` (the service the entry page uses; add `getDesireHistory(studentId)`; send `source: 'ENTRY'` and `reasonAr` from the entry page)
- Modify: `apps/web/src/app/(app)/orientation/desires/entry/page.tsx`
- Create: `apps/web/src/components/orientation/DesireHistoryTimeline.tsx` (+ `.test.tsx`)

**Interfaces:**
- Consumes: Task 1 `DesireChangeView`, `GET /orientation/desires/history/:studentId`, `source`/`reasonAr` fields.
- Produces: `<DesireHistoryTimeline changes={DesireChangeView[]} optionNameById={Record<number,string>} />` (reused by Task 8's trajectory drawer).

- [ ] **Step 1: Failing tests** — `DesireHistoryTimeline.test.tsx`: renders one line per change `«2027-02-10 ← ر1 آداب، ر2 علوم وتكنولوجيا — بعد مقابلة»`, shows «الإدخال الأول» when `before` is empty, nothing when the list is empty. Entry page test: the reason field appears only when the student already has wishes; saving sends `{ source: 'ENTRY', items: [{ studentId, wishes, reasonAr }] }`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/web test -- DesireHistoryTimeline entry` → FAIL.
- [ ] **Step 3: Implement** the component (RTL, dates formatted with the existing date helper in `apps/web/src/lib/`), the reason textarea (optional, max 500), the timeline under the student, the service call.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Checkpoint** — DoD for `web`.

---

### Task 3: Rules engine — analysis code and progressive metrics (shared)

**Files:**
- Modify: `packages/shared/src/domain/enums.ts:119` (`PROGRESSIVE_ORIENTATION: 'PROGRESSIVE_ORIENTATION'`)
- Modify: `packages/shared/src/domain/conditions.ts` (metric union, `PROGRESSIVE_ONLY_METRICS`, `METRIC_BOUND_RANGE`, `MetricValues`, value lookup, `metricNameAr`, `conditionSchema`)
- Modify: `packages/shared/src/schemas/analysis-rules.ts` (`ANALYSIS_RULE_META`)
- Test: `packages/shared/src/domain/conditions.test.ts`, `packages/shared/src/schemas/analysis-rules.test.ts`

**Interfaces:**
- Produces — `Metric` gains (spec §6.3):

| kind | params | `MetricValues` field | bounds | label (`metricNameAr`) |
|---|---|---|---|---|
| `PROPOSAL_CHANGED` | — | `proposalChanged?: number \| null` | 0..1 | تغيّر الاقتراح |
| `WISH_PROFILE_DELTA` | `wish: number` | `wishProfileDeltas?: Record<number, number \| null>` | −20..20 | تطور ملمح الرغبة N |
| `WISH_UNSATISFIED_POINTS` | `wish: number` | `wishUnsatisfiedPoints?: Record<number, number \| null>` | 0..2 | محطات عدم تحقق الرغبة N |
| `STATUS_DOWNGRADE` | — | `statusDowngrade?: number \| null` | 0..1 | الانتقال إلى إعادة أو مغادرة متوقعة |
| `WAITING` | — | `waiting?: number \| null` | 0..1 | في الانتظار |
| `UNTAPPED_PROFILE_GAP` | — | `untappedProfileGap?: number \| null` | −20..20 | فارق القدرة غير المستغلة |
| `PERSISTENT_MISSING` | — | `persistentMissing?: number \| null` | 0..1 | نقص مستمر في البيانات أو الرغبات |
| `WISH_CHANGES` | — | `wishChanges?: number \| null` | 0..10 | عدد تغييرات الرغبات |
| `PROPOSAL_CHANGE_RATE` | — | `proposalChangeRate?: number \| null` | 0..100 | نسبة تغيّر الاقتراح |

- `PROGRESSIVE_ONLY_METRICS: ReadonlySet<MetricKind>` = the nine kinds above.
- `ANALYSIS_RULE_META[PROGRESSIVE_ORIENTATION] = { allowedTargets: STREAM_FIT_ALLOWED_TARGETS, supportsLevels: true, studentMetrics: ['GENERAL_AVERAGE', 'PROPOSAL_CHANGED', 'WISH_PROFILE_DELTA', 'WISH_UNSATISFIED_POINTS', 'STATUS_DOWNGRADE', 'WAITING', 'UNTAPPED_PROFILE_GAP', 'PERSISTENT_MISSING', 'WISH_CHANGES'], groupMetrics: ['GENERAL_AVERAGE', 'PROPOSAL_CHANGE_RATE', 'WISH_SATISFIED_RATE'] }`.

- [ ] **Step 1: Failing tests**
  - `evaluateRule({combine:'AND', conditions:[{metric:{kind:'WISH_PROFILE_DELTA',wish:1}, max:{value:-1,inclusive:true}}]}, {subjects:{}, general:null, wishProfileDeltas:{1:-1.5}}).match === true`; with `{1:null}` → `match === null`; with `{1:-0.5}` → `false`.
  - `PROPOSAL_CHANGED min 1` matches `proposalChanged: 1`, not `0`, unknown on `null`.
  - `conditionSchema` rejects `WISH_CHANGES` with `min.value = 11` (bounds).
  - `analysisRuleInputSchema` rejects `WISH_PROFILE_DELTA` under `STREAM_FIT` (`METRIC_NOT_ALLOWED`) and accepts it under `PROGRESSIVE_ORIENTATION`; rejects `SUBJECT` target under `PROGRESSIVE_ORIENTATION` (`TARGET_NOT_ALLOWED`).
  - `formatCondition` / `metricNameAr` give `تطور ملمح الرغبة 1` for `{kind:'WISH_PROFILE_DELTA',wish:1}`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared test -- conditions analysis-rules` → FAIL.
- [ ] **Step 3: Implement** in the files above, following how `WISH_PROFILE` / `WISH_SATISFIED_RATE` are wired (type, schema, bounds, value lookup, label, unit formatting: deltas and gaps in points with sign, rates in %, counts as integers).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Checkpoint** — `shared build`; DoD `shared`; `api` and `web` typecheck (exhaustive switches over `MetricKind`/`AnalysisCode` must compile: fix each, e.g. `CardStepTargetPicker.tsx:19` label `[AnalysisCode.PROGRESSIVE_ORIENTATION]: 'التوجيه التدريجي'`).

---

### Task 4: Pure domain — progressive computation (shared)

**Files:**
- Create: `packages/shared/src/domain/progressive-orientation/{types.ts, metrics.ts, rows.ts, rules.ts, calculate.ts, readiness.ts, labels.ts, index.ts}` (+ `calculate.test.ts`, `metrics.test.ts`, `readiness.test.ts`)
- Modify: `packages/shared/src/index.ts` (export)
- Create: `packages/shared/src/schemas/progressive-orientation.ts` (request schemas + workspace response type; used by Tasks 5–8)

**Interfaces:**
- Consumes: `PreOrientationInput`, `PreOrientationResult`, `StudentOrientationRow` (`domain/pre-orientation/types.ts`); `DesireChangeView` (Task 1); `ResolvedRule`, `Finding`, `DiagnosisGroup`, `ProposedGroup` (`domain/findings.ts`); `evaluateRule`, `MetricValues` (Task 3).
- Produces (`types.ts`):

```ts
export interface ProgressivePoint {
  station: OrientationStation; historyId: number;
  generatedAt: string; finalizedAt: string;
  inputs: PreOrientationInput; result: PreOrientationResult;
}
export interface ProgressiveOrientationInput {
  station: OrientationStation;
  current: ProgressivePoint;            // ف1 point at station T1, ف2 point at T1T2
  previous: ProgressivePoint | null;    // ف1 point at T1T2 when finalized, else null; always null at T1
  desireChanges: DesireChangeView[];    // all of the year's rows for the level's students
  rules: ResolvedRule[];
  subjectNamesAr: Record<string, string>;
}
export interface ProgressivePointView {
  status: PreOrientationStudentStatus; generalAverage: number | null;
  wishes: WishEvaluation[]; profileAverages: Record<number, number | null>;
  proposedOptionId: number | null; proposedOptionNameAr: string | null;
  placementOutcome: PlacementOutcome; placedOptionId: number | null; placedOptionNameAr: string | null;
}
export interface ProgressiveMetricSet {
  proposalChanged: number | null; wishProfileDeltas: Record<number, number | null>;
  wishUnsatisfiedPoints: Record<number, number | null>; statusDowngrade: number | null;
  waiting: number | null; untappedProfileGap: number | null; persistentMissing: number | null;
  wishChanges: number;
}
export interface ProgressiveStudentRow {
  studentId: number; nameAr: string; classId: number; classCode: string;
  levelCode: string; sourceStreamCode: string | null;
  current: ProgressivePointView; previous: ProgressivePointView | null; arrival: boolean;
  wishChanges: DesireChangeView[]; laterWishChanges: DesireChangeView[];
  metrics: ProgressiveMetricSet;
}
export interface ProgressiveOverview {
  compared: number; arrivals: number; departures: number;
  proposalChanged: number; toOtherStream: number; toNoProposal: number; toRepeatOrLeave: number;
  wishChangeCount: number;
}
export interface ProgressiveOrientationResult {
  station: OrientationStation;
  students: ProgressiveStudentRow[];
  departures: Array<{ studentId: number; nameAr: string; classCode: string }>;
  overview: ProgressiveOverview | null;   // null at station T1
  movement: Array<{ fromNameAr: string | null; toNameAr: string | null; count: number }>; // empty at T1
  findings: Finding[]; byDiagnosis: DiagnosisGroup[]; proposedGroups: ProposedGroup[];
  warnings: string[];
}
export function calculateProgressiveOrientation(input: ProgressiveOrientationInput): ProgressiveOrientationResult;
export function progressiveWishWindow(input: Pick<ProgressiveOrientationInput, 'station' | 'current' | 'previous'>): { from: string | null; until: string; inverted: boolean };
export type ProgressiveReadinessCode = 'CURRENT_NOT_FINALIZED' | 'PREVIOUS_NOT_FINALIZED' | 'PREVIOUS_REFINALIZED_AFTER_CURRENT' | 'NO_RULES' | 'ARRIVALS' | 'DEPARTURES';
export function progressiveReadiness(params: { station: OrientationStation; currentFinalized: boolean; previousFinalized: boolean; inverted: boolean; rulesCount: number; arrivals: string[]; departures: string[] }): ReadinessItem<ProgressiveReadinessCode>[];
```

`ReadinessItem<C>` has the shape of `PreOrientationReadinessItem` (`code, level: 'BLOCKING'|'WARNING'|'OK', count?, messageAr, detailAr?, fixHref?`); generalise that type in `domain/pre-orientation/readiness.ts` rather than redeclaring it.

**Rules the code must follow (spec §6.1–6.3):**
- Rows = students of `current.result.students`; `previous` row matched by `studentId`; `arrival = previous !== null && no match`. Departures = previous students absent from current.
- Window (`progressiveWishWindow`): T1 → `from = null`, `until = current.generatedAt`, and only changes whose `before` is non-empty count. T1T2 → `from = previous?.generatedAt ?? null`, `until = current.generatedAt`; `inverted = from !== null && from >= until` → window empty. `laterWishChanges` = changes after `until`.
- Metrics per student (null when the needed point is absent):
  - `proposalChanged` = `1` if `prev.proposedOptionId !== cur.proposedOptionId || prev.status !== cur.status`, else `0`.
  - `wishProfileDeltas[N]` = for the option that is wish N **in current**, if STREAM: `cur.profileAverages[opt] − prev.profileAverages[opt]` when both numbers, else null; vocational → null.
  - `wishUnsatisfiedPoints[N]` = count of available points where that option's `WishEvaluation.satisfied === false`; null if `satisfied` is null at any available point.
  - `statusDowngrade` = 1 if `prev.status === 'CANDIDATE'` and `cur.status ∈ {EXPECTED_REPEAT, EXPECTED_LEAVE}`, else 0.
  - `waiting` = `cur.placementOutcome === 'WAITING' ? 1 : 0`.
  - `untappedProfileGap` = max of `cur.profileAverages` over STREAM options of `current.inputs.options` allowed for the student's `(levelCode, sourceStreamCode)` and not among their wishes − max over their STREAM wishes; null if either side has no number.
  - `persistentMissing` = 1 if status ∈ {NO_WISHES, INCOMPLETE} at both points, else 0 (null at T1 / arrival).
  - `wishChanges` = `row.wishChanges.length`.
  - Group `proposalChangeRate` = % of compared members with `proposalChanged === 1`; `WISH_SATISFIED_RATE` and `GENERAL_AVERAGE` computed on current, as in `pre-orientation/rules.ts`.
- Rule evaluation mirrors `evaluatePreOrientationRules` (STUDENT/CLASS/LEVEL/STREAM, level scoping, proposed groups per STUDENT rule); `byDiagnosis` grouped as pre-orientation does.
- Students sorted by `classCode`, then `nameAr`, then `studentId` so output is order-independent.

- [ ] **Step 1: Write failing tests** (`calculate.test.ts`, on a small fixture built from two `PreOrientationResult` objects; spec §8):
  - `swap of wishes 1 and 2 compares the same option` (golden 2): ف1 `[1:ST(12.4), 2:L(13.0)]`, ف2 `[1:L(12.0), 2:ST(10.9)]` → `wishProfileDeltas[1] === -1.0` (L: 12.0−13.0), `wishProfileDeltas[2] ≈ -1.5`.
  - `arrival gets no comparison metrics and is listed` (golden 3) and `departure is listed, not dropped`.
  - `without previous point comparison metrics are null and rules on them give no finding` (golden 4, 12).
  - `vocational wish never fires a profile rule` (golden 5).
  - `untapped gap ignores vocational and other-stream options` (golden 6): 1AS ST student, an `L→LP` option with profile 18 does not count.
  - `wish changes counted only inside the window; later ones listed apart; inverted window counts zero and warns` (golden 7).
  - `T1 station: first entry not counted as a change` (golden 12).
  - `result identical for shuffled student order` (golden 10, property test over 20 permutations with a seeded shuffle).
  - `seeded-style rules fire on exactly the expected students` (golden 11, both stations) — use the eight §6.4 rules with fixture diagnosis snapshots.
  - Review Focus 1 `emptied wishes`: `after: []` → change counted, `wishProfileDeltas` empty, no throw.
  - Review Focus 2 `option missing from ف2 options`: ف1 profile of option 99 exists, option 99 absent from `current.inputs.options` → no throw, its delta null.
  - `readiness.test.ts`: T1T2 without finalized ف2 → `CURRENT_NOT_FINALIZED` BLOCKING; without ف1 → `PREVIOUS_NOT_FINALIZED` WARNING; T1 never reports `PREVIOUS_*`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared test -- progressive-orientation` → FAIL (module missing).
- [ ] **Step 3: Implement** the files listed, plus `schemas/progressive-orientation.ts`:
  - `progressiveStationQuerySchema = z.object({ station: orientationStationSchema.default('T1') })`
  - `progressiveGenerateSchema = z.object({ station, force: z.boolean().default(false), version: z.number().int().positive().optional() })`
  - `progressiveFinalizeSchema`, `progressiveReopenSchema` = `{ station, version }`
  - `progressiveNoteUpsertSchema = z.object({ station, version: z.number().int().positive(), studentId: z.number().int().positive(), noteAr: z.string().trim().max(2000) })` (empty string deletes)
  - `progressiveGroupSchema = { station, ruleId }`, `progressiveInterviewSchema` / `progressiveFollowUpSchema` = `{ station, ruleId, studentId, clientSubmissionId: z.string().uuid() }`
  - `type HandledState = 'NOT_HANDLED' | 'SCHEDULED' | 'HANDLED'`; labels `{ NOT_HANDLED: 'لم تعالج', SCHEDULED: 'مبرمجة', HANDLED: 'عولجت' }` in `labels.ts`.
  - `interface ProgressiveWorkspaceResponse { station; readiness: ReadinessItem<ProgressiveReadinessCode>[]; draft: { id; status: OrientationDraftStatus; version; inputsVersion: string; generatedAt: string; finalizedAt: string | null; stale: boolean; lastFinalizedAt: string | null; result: ProgressiveOrientationResult } | null; notes: Array<{ studentId: number; noteAr: string; updatedAt: string }>; handled: Record<string, HandledState> /* key `${studentId}:${diagnosisId}` */; rules: Array<{ id: number; target: RuleTarget; textAr: string; diagnosisId: number; proposeGroup: boolean }> }`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Checkpoint** — `shared build`; DoD `shared`.

---

### Task 5: Default rules and admin rule form (shared seeds + API seed + web)

**Files:**
- Modify: `apps/api/src/db/seeds/analysis-rules.ts` (+ diagnoses in `apps/api/src/db/seeds/data/diagnosis-resources.data.ts` only where no existing entry fits)
- Modify: `apps/web/src/components/analyses/ConditionEditor.tsx`, `apps/web/src/app/(admin)/admin/diagnoses/[id]/rules/components/RuleFormDialog.tsx`
- Test: `apps/api/test/analysis-rules.e2e.test.ts`, `apps/web/src/components/analyses/ConditionEditor.test.tsx`, `.../RuleFormDialog.test.tsx`

**Interfaces:**
- Consumes: Task 3 metrics and `ANALYSIS_RULE_META`.
- Produces: eight seeded rules (spec §6.4), `analysis: 'PROGRESSIVE_ORIENTATION'`, `schoolType` MIDDLE (levels `['4AM']`) and SECONDARY (levels `['1AS']`) — 16 rows, thresholds exactly: `PROPOSAL_CHANGED ≥ 1`; `WISH_PROFILE_DELTA{1} ≤ −1.00` (proposeGroup); `WISH_UNSATISFIED_POINTS{1} ≥ 2` (proposeGroup); `STATUS_DOWNGRADE ≥ 1`; `WAITING ≥ 1`; `UNTAPPED_PROFILE_GAP ≥ 2.00`; `PERSISTENT_MISSING ≥ 1`; `WISH_CHANGES ≥ 1`.

- [ ] **Step 1: Failing tests** — e2e: after seed, `GET` rules for `PROGRESSIVE_ORIENTATION` returns 16 rules with those conditions; creating a `PROGRESSIVE_ORIENTATION` rule with `SUBJECT` target → 400 `TARGET_NOT_ALLOWED`. Web: `ConditionEditor` with `analysis="PROGRESSIVE_ORIENTATION"` and `target="STUDENT"` offers exactly the nine studentMetrics labels, shows a wish-rank picker for `WISH_PROFILE_DELTA`/`WISH_UNSATISFIED_POINTS`, and a 0/1 toggle («نعم») for the boolean metrics; `RuleFormDialog` lists «التوجيه التدريجي» among analyses.
- [ ] **Step 2: Run** api/web tests → FAIL.
- [ ] **Step 3: Implement** seeds (diagnosis titles — the product owner reviews wording before release; reuse orientation-category entries when they fit) and editor support (follow the `isStreamFit` branches; boolean metrics render as a single toggle that writes `min: {value: 1, inclusive: true}`).
- [ ] **Step 4: Run** → PASS; `pnpm --filter @oriachad/api db:seed` runs clean on a fresh DB.
- [ ] **Step 5: Checkpoint** — DoD `api`, `web`.

---

### Task 6: API — storage, workspace, generate, notes, finalize, actions

**Files:**
- Modify: `apps/api/src/db/schema/orientation.ts` (`orientationDraftHistory.generatedAt`; tables `progressiveOrientationDrafts` (spec §6.5 columns), `progressiveOrientationNotes`, `progressiveOrientationHistory` (spec §6.5 columns + `station`, `notes jsonb`, `handled jsonb`))
- Create: migration via `db:generate` (backfill `generated_at = finalized_at` for existing history rows in the same SQL)
- Modify: `apps/api/src/orientation/pre-orientation-draft.service.ts:74-110` (copy `draft.generatedAt` into the history row)
- Create: `apps/api/src/orientation/progressive/{progressive.repository.ts, progressive-inputs.service.ts, progressive.service.ts, progressive-draft.service.ts, progressive-actions.service.ts, progressive-handled.service.ts, progressive.controller.ts}`
- Modify: `apps/api/src/orientation/orientation.module.ts`
- Test: `apps/api/test/progressive-orientation.e2e.test.ts`, `apps/api/src/orientation/progressive/progressive-handled.service.test.ts`

**Interfaces:**
- Consumes: Task 1 `listDesireChanges`; Task 4 `calculateProgressiveOrientation`, `progressiveReadiness`, `progressiveWishWindow`, schemas; existing `AnalysisCompletionsRepository.upsertCompletion(tx, scope, code, term)`, analysis-card refresh used by `PreOrientationDraftService.finalize`, `InterviewsService.createOnce`, `GroupsService.create`, `FollowUpsService.create`, rule resolution used by `pre-orientation-inputs.service.ts` (with `AnalysisCode.PROGRESSIVE_ORIENTATION`).
- Produces — routes under `@AdviserScoped() @Controller('orientation/progressive')`:

| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/` | `?station` (`@AllowPreviousYear`) | `ProgressiveWorkspaceResponse` |
| POST | `/generate` | `progressiveGenerateSchema` | `ProgressiveWorkspaceResponse` |
| PUT | `/notes` | `progressiveNoteUpsertSchema` | `{ version: number; notes: ProgressiveWorkspaceResponse['notes'] }` |
| POST | `/finalize` | `progressiveFinalizeSchema` | `ProgressiveWorkspaceResponse` |
| POST | `/reopen` | `progressiveReopenSchema` | `ProgressiveWorkspaceResponse` |
| POST | `/groups` | `progressiveGroupSchema` | `GroupView` |
| POST | `/interviews` | `progressiveInterviewSchema` | `InterviewView` (201 new / 200 repeat) |
| POST | `/follow-ups` | `progressiveFollowUpSchema` | the follow-up view `FollowUpsService.create` returns |

- `ProgressiveHandledService.compute(executor, scope, params: { since: Date; pairs: Array<{ studentId: number; diagnosisId: number }> }): Promise<Record<string, HandledState>>` — spec §6.6: individual interview of the student or group interview with the student in attendance, or a follow-up of the student, same diagnosis, dated after `since` (= current point's `finalizedAt`). `HANDLED` if an individual interview is `DONE` or a group session is `DONE` with the student marked present; else `SCHEDULED` if an interview is `SCHEDULED`/`IN_PROGRESS` or a follow-up is open; else `NOT_HANDLED`.
- `inputsVersion` = max of the used history rows' `finalizedAt` and the latest `desire_changes.changed_at` of the level's students (builder's choice per spec §11; this is it). `stale` = recomputed value > stored.
- Actions validate the finding against the station's **current draft** result (DRAFT or FINAL), not only finalized history, so the adviser can work the list before finalizing. `sourceRef` = `` `PROGRESSIVE_ORIENTATION:${yearId}:${station}` ``.
- Finalize: in one transaction, recompute from fresh inputs, freeze, compute handled for all STUDENT findings and store it in the history row (`handled jsonb`), append history with notes, `upsertCompletion(tx, scope, AnalysisCode.PROGRESSIVE_ORIENTATION, station === 'T1' ? Term.T1 : Term.T2)`, then refresh the analysis cards as pre-orientation does.

- [ ] **Step 1: Failing tests** (e2e on the existing pre-orientation fixture; finalize pre-orientation ف1 and ف2 first in `beforeAll`):
  - `T1T2 readiness blocks before ف2 is finalized`; `T1 readiness blocks before ف1 is finalized`.
  - `generate T1T2 returns rows comparing ف1 and ف2` (a student whose ف2 proposal differs has `metrics.proposalChanged === 1`).
  - `idempotent generate` (Review Focus 4): second POST without `force` returns the same `draft.id` and `version`.
  - `409 on stale version` for notes and finalize.
  - `a wish change after generate makes the draft stale; re-generate clears it`.
  - `finalize completes OPEN_ANALYSIS PROGRESSIVE_ORIENTATION for T2` (check via the completions table/endpoint used by `auto-step-completion.e2e.test.ts`); `T1 finalize completes T1`.
  - `finalized history is unchanged by a later pre-orientation ف2 re-finalize, a wish edit, or a new interview` (golden 8).
  - `reopen keeps the last finalized history as the official one`.
  - `cross-adviser isolation` (Review Focus 3): adviser B gets an empty workspace and 404 on actions for A's findings; no B rows in A's tables.
  - `previous year is read-only` (Review Focus 5): GET 200, POST generate refused with the same code pre-orientation returns.
  - `pre-orientation history rows carry generated_at`.
  - `progressive-handled.service.test.ts` (golden 9): NOT_HANDLED → SCHEDULED (interview scheduled) → HANDLED (done); group session attended → HANDLED; open follow-up → SCHEDULED; interview before `since` ignored; re-generate does not change `since`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/api test -- progressive pre-orientation` → FAIL.
- [ ] **Step 3: Implement** schema + migration, the history `generated_at` copy, repository (every query filtered by `adviser_id` and `school_year_id`), inputs service, services, controller, module wiring.
- [ ] **Step 4: Run** → PASS, including the unchanged `pre-orientation.e2e.test.ts`.
- [ ] **Step 5: Checkpoint** — DoD `api`.

---

### Task 7: Card part `PROGRESSIVE`

**Files:**
- Modify: `packages/shared/src/schemas/analysis-cards.ts` (part data type; `CardComputeInput.progressive?: Partial<Record<OrientationStation, { result: ProgressiveOrientationResult; handled: Record<string, HandledState>; finalizedAt: string }>>`)
- Create: `packages/shared/src/domain/analysis-cards/progressive-orientation-part.ts` (+ `.test.ts`), register in `calculate.ts` `CARD_PART_PRODUCERS`
- Modify: `apps/api/src/analyses/cards/analysis-cards.repository.ts` / `.service.ts` (load the latest progressive history per station)
- Modify: `apps/web/src/components/analyses/cards/part-renderers.tsx` (+ a `progressive-part-renderer.tsx` like `orientation-part-renderer.tsx`)
- Test: `progressive-orientation-part.test.ts`, `apps/api/test/analysis-cards.e2e.test.ts`, renderer test

**Interfaces:**
- Consumes: Task 4 result, Task 6 history rows (`handled` frozen at finalize).
- Produces: part `kind` `PROGRESSIVE`, data `{ kind: 'STUDENT'; stations: ProgressiveStudentStation[] } | { kind: 'GROUP'; stations: ProgressiveGroupStation[] }` — STUDENT: station, finalizedAt, previous→current proposal and placement names, `wishProfileDeltas[1]`, wish change count, findings `{ diagnosisTitleAr, whyAr, handled }`; GROUP (class, level, stream, establishment): compared, proposalChanged, findings per diagnosis, handled / not handled counts. Renderer prints «حتى تاريخ الاعتماد (date)» beside handled states (spec §6.9).

- [ ] **Step 1: Failing tests** — producer: no history → no part; T1-only history → one station block without comparison fields; T1T2 → class part counts match the fixture; follow the contract in `docs/analyses/adding-an-analysis.md` §2 (`produce` requirements). Renderer test shows the date label.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** per `adding-an-analysis.md` §3–§7 (backend checklist, frontend checklist, scope rules, snapshot compatibility: old snapshots without the part still render).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Checkpoint** — `shared build`; DoD `shared`, `api`, `web`.

---

### Task 8: Web page `/orientation/progressive`

**Files:**
- Create: `apps/web/src/services/progressive-orientation.service.ts` (+ test)
- Create: `apps/web/src/app/(app)/orientation/progressive/{page.tsx, use-progressive-orientation.ts, page.test.tsx}`
- Create: `apps/web/src/components/orientation/progressive/{ProgressiveReadiness.tsx, ProgressiveOverview.tsx, ProgressiveWorkList.tsx, ProgressiveTrajectoryDrawer.tsx}` (+ tests)
- Modify: `apps/web/src/app/(app)/analyses/page.tsx` (hub card «التوجيه التدريجي» → `/orientation/progressive`, after the pre-orientation card). Spec §6.7 names `menu.ts`, but the «مركز التوجيه» menu item already opens this hub (`packages/shared/src/menu.ts:163`) and pre-orientation is reached the same way, so no new menu key is added.

**Interfaces:**
- Consumes: Task 6 routes, Task 4 types/labels, Task 2 `DesireHistoryTimeline`, the diagnoses block used by the pre-orientation results, `ORIENTATION_STATION_AR`.
- Produces: `progressiveOrientationService` with `get(station)`, `generate(input)`, `saveNote(input)`, `finalize(input)`, `reopen(input)`, `acceptGroup(input)`, `planInterview(input)`, `openFollowUp(input)`, `minutesUrl(station)`, `cardsUrl(station, classId)` (the last two used by Task 9).

Page layout (spec §6.7), mirroring `/orientation/pre/page.tsx`: station switch ف1/ف2 → readiness (with «توليد») → overview (ف2 only) → work list → diagnoses → finalize/reopen + print buttons. Work list rows: name, class, `prev → current` proposal («علوم ← آداب»; ف1: current only), one why line per finding, handled badge, actions menu (مقابلة، فوج، متابعة), filter chips (class, diagnosis, «لم تعالج» only). Clicking a row opens the trajectory drawer: wishes per point + `DesireHistoryTimeline` (+ «بعد ف2» section), profile table per wished option (prev, current, delta, threshold), proposal/placement per point, findings, note textarea (saved on blur with `version`; 409 → «تم التحديث من نافذة أخرى» and reload).

- [ ] **Step 1: Failing tests** — service test: mocks return the exact `ProgressiveWorkspaceResponse` shape (AGENTS.md §3). Page test: station switch reloads with `?station=T1T2`; readiness BLOCKING disables «توليد»; stale banner shows when `draft.stale`; work-list filter «لم تعالج» hides `HANDLED` rows; the drawer shows the ف1/ف2 profile delta `−1.50`; ف1 station hides the overview and the comparison columns.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/web test -- progressive` → FAIL.
- [ ] **Step 3: Implement** following the frontend skill (service → hook → UI, RTL, accessible labels).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Checkpoint** — DoD `web`; then run the app (`run` skill / preview) and check both stations on the seeded fixture: generate, note, finalize, reopen.

---

### Task 9: Documents — trajectory card and minutes (Typst)

**Files:**
- Create: `apps/api/src/typst/templates/progressive-orientation-card.typ`, `progressive-orientation-minutes.typ` (follow `pre-orientation-minutes.typ`)
- Create: `apps/api/src/orientation/progressive/progressive-documents.service.ts` (+ `.test.ts`)
- Modify: `progressive.controller.ts` (routes), `apps/api/src/typst/typst-templates-*.test.ts` registrations if templates are enumerated there
- Modify: web page print buttons (Task 8 service URLs)

**Interfaces:**
- Consumes: the latest finalized `progressive_orientation_history` row of the station (409 when never finalized, like pre-orientation minutes).
- Produces: `GET /orientation/progressive/minutes?station` (PDF), `GET /orientation/progressive/minutes/data?station` (`{ minutes: ProgressiveMinutesView }` for Document Studio), `GET /orientation/progressive/cards?station&classId` (one PDF, one A4 page per student of the class), all `@AllowPreviousYear()`.
- Content (spec §6.8): card — header, «الرغبات» (ف1 column only at T1; ف1/ف2 at T1T2) with dated changes and reasons, «الملمح» (prev, current, delta, threshold), «الاقتراح والتوزيع», «المؤشرات» with handled state, «المتابعة» (interviews and groups since the current point's finalize), «ملاحظة المستشار», signatures مستشار التوجيه / مدير المؤسسة / الولي (اطلاع). Minutes — counts per class, the movement matrix (T1T2 only), students per signal with what was done, signatures.

- [ ] **Step 1: Failing tests** — `progressive-documents.service.test.ts`: minutes data of a T1T2 history has the movement matrix totals equal to `overview.compared`; T1 minutes have no movement section; card data for a class lists every student of the class in the history, in `nameAr` order; never-finalized → 409. Template suite test compiles both templates with fixture data.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the service, templates, routes.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Checkpoint** — DoD `api`, `web`.

---

### Task 10: Programme cards «التوجيه التدريجي» (ف1, ف2)

**Files:**
- Modify: `apps/api/src/db/seeds/analysis-reference-cards.ts` (uncommitted file — add, do not rewrite), `apps/api/src/db/seeds/analysis-reference-cards.test.ts`

**Interfaces:**
- Consumes: `OPEN_ANALYSIS` completion from Task 6; target label from Task 3.
- Produces: two reference cards after the STREAM_FIT cards, same field set as `STREAM-FIT-T1` (`code`, `titleAr`, `category: 'TC0'`, `audience: 'ALL'`, `timeType: 'TEMPORARY'`, `isPermanent: false`, `materielToots`, `feedback`, `runMonth`, `runWeek`, `changelogNoteAr`, `steps`):
  - `PROGRESSIVE-T1` «التوجيه التدريجي — الفصل الأول», `runMonth` one week after STREAM-FIT-T1's (same month, `runWeek + 1`, wrapping to the next month when > 4);
  - `PROGRESSIVE-T2` «التوجيه التدريجي — الفصل الثاني», likewise after STREAM-FIT-T2.
  - Steps for each: 1 `OPEN_ANALYSIS` «توليد التوجيه التدريجي واعتماده» (no dependency) target `PROGRESSIVE_ORIENTATION?term=T1|T2`; 2 `SCREEN_LINK` «معالجة قائمة المتابعة (مقابلات، أفواج، متابعات)» target `/orientation/progressive`, depends on [1]; 3 `MANUAL` «طباعة بطاقات مسار التوجيه ومحضر التوجيه التدريجي» depends on [1].

- [ ] **Step 1: Failing test** — seed test: both codes exist, each has exactly one `OPEN_ANALYSIS` step with the target above, `dependsOnPositions` reference existing positions.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/api test -- analysis-reference-cards` → FAIL.
- [ ] **Step 3: Implement** the two entries.
- [ ] **Step 4: Run** → PASS; `db:seed` on a fresh DB, then the e2e `finalize completes OPEN_ANALYSIS …` from Task 6 still passes and the card step shows done in the tasks UI.
- [ ] **Step 5: Checkpoint** — DoD `api`.

---

### Task 11: Final verification

- [ ] **Step 1:** `pnpm --filter @oriachad/shared build`.
- [ ] **Step 2:** DoD for `shared`, `api`, `web` (three commands from Global Constraints); record pass/fail counts before/after.
- [ ] **Step 3:** `grep -rn "eslint-disable\|@ts-ignore\|@ts-expect-error\|as any\|as unknown as\|\.skip(\|\.only(" ` over the files changed by this plan → no new hits.
- [ ] **Step 4:** Run the app on a fresh seed; walk ف1 then ف2: wishes edited with a reason → pre-orientation ف1/ف2 finalized → progressive ف1 and ف2 generated, a note saved, an interview planned (badge «مبرمجة»), finalized; print the card and minutes; check the card part on a student and a class; check both programme-card steps are done.
- [ ] **Step 5:** Report to the user: what changed, commands run and results, what was not verified (e.g. diagnosis wording and default thresholds await the product owner's review).
