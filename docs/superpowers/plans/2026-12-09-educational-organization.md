# Educational Organization (التنظيم التربوي) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the `EDUCATIONAL_ORGANIZATION` analysis. It estimates next year's headcount and the number of groups (أفواج)
per level, stream and specialty. When the approved groups are not enough, it proposes new groups and prints a request to
the Directorate of Education. Its UI/UX and its save + history lifecycle copy the term analysis.

**Architecture:** Pure computation lives in `packages/shared/src/domain/educational-organization/`. It covers rows,
classification, projection, groups, defaults, readiness, "why" lines, rules and the diff. A standalone NestJS area
`apps/api/src/analyses/educational-organization/` loads the inputs, runs the pure function, and stores settings,
overrides, snapshots and history. A page `/analyses/educational-organization` is built from the term analysis's
building blocks; the generic ones are moved to `components/analyses/` first. The module reads and writes **nothing** of
any other analysis.

**Tech Stack:** TypeScript, Zod, NestJS, Drizzle (PostgreSQL), Next.js App Router + React, Vitest + Testing Library,
Typst (documents studio), pnpm + turbo.

**Spec:** `docs/superpowers/specs/2026-12-09-educational-organization-design.md` (read it with this plan; § references below point to it).

## Global Constraints

- Binding rules: `AGENTS.md`. Read `.claude/skills/clean-code-frontend/SKILL.md` before touching `apps/web/**`, and
  `.claude/skills/clean-code-backend/SKILL.md` before touching `apps/api/**`. Read **both** before touching `packages/shared/**`.
- After every change in `packages/shared`, run `pnpm --filter @oriachad/shared build` before checking `web` or `api`.
- Definition of Done for each touched package, from the repo root: `pnpm --filter @oriachad/<pkg> typecheck && pnpm --filter @oriachad/<pkg> lint && pnpm --filter @oriachad/<pkg> test`.
- No new `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `as any`, `as unknown as X`, `.skip` or `.only`.
- Test mocks have the exact shape of the `@oriachad/shared` type the endpoint returns.
- **Independence (user):** no file in `educational-organization/` (shared, api, web) imports from, or calls,
  `pre-orientation`, `progressive-orientation`, `term-analysis`, `past-schooling` or `orientation`. It reads no table
  of theirs. The generic infrastructure is allowed: rules engine, cards, casework, documents studio, and the
  `components/analyses/` UI.
- Missing average ≠ 0. The age reference date is `${startYear}-12-31` (`ageReferenceDateForSchoolYear`).
- Largest-remainder apportionment wherever counts are split. Sums must always equal their totals.
- Default settings values (spec §5.3–5.4): `defaultMaxPerGroup` 40, `minGroupSize` 20, `overcrowdingTolerance` 0,
  `rooms` null, promotion average 10.00, `maxRepeats` 1. Repeat rule: `age ≤ maxAge && repeatCount < maxRepeats`.
- Stations: `'T1'` (ف1 «الفصل الأول») and `'T1T2'` (ف2 «الفصلان الأول والثاني»).
- Lifecycle (user): run → «حفظ النتيجة» (snapshot + append-only history). There is no finalize/reopen. Printing always
  uses the last saved snapshot.
- No request tracking (user). The request only opens in the documents studio via `studioUrl`.
- No production data. Schema changes ship as one migration on a re-seedable database.
- Commit only when the user has asked for commits. The commit steps below assume they have; otherwise leave the work
  staged and report.

## Review Focus

1. **A level with no settings row typed yet.** Expect: defaults apply (§5.3–5.4). Readiness flags only fields that
   have no default (max age). The run is never blocked silently. → test in Task 8.
2. **A secondary school offering only some `TM` specialties, with a 1AS `ST` flow row pointing at an unoffered
   specialty.** Expect: an unoffered specialty has no row, so the transition list excludes it, and a stored rate that
   targets a missing row raises `FLOW_TO_CLOSED_ROW`. → test in Task 3 and Task 8.
3. **Feeder table rows with `toST + toL > expectedPass`, or `expectedPass > registered`.** Expect: the settings schema
   rejects them, and the PUT returns 400 with the field path. → tests in Task 2 and Task 16.
4. **Two tabs saving the settings at once.** Expect: optimistic `version`; the second PUT gets 409 and the page shows
   the server copy. → tests in Task 16 and Task 22.
5. **A past school year opened read-only.** Expect: the saved snapshot only, no recalculation, and save, overrides and
   settings all disabled (`PAST_YEAR_HISTORY_ONLY`). → tests in Task 17 and Task 21.

---

## Task 0: Preconditions

**Files:** none.

- [ ] **Step 1: Check the working tree.** Run `git status --short`. These files had uncommitted work from someone else
  on 2026-12-09, and this plan modifies them:
  - `packages/shared/src/domain/conditions.ts`
  - `packages/shared/src/schemas/analysis-rules.ts`
  - `apps/web/src/components/analyses/ConditionEditor.tsx`
  - `apps/api/src/db/seeds/analysis-rules.ts`
  - `apps/api/src/db/migrations/meta/_journal.json`
  - `0073_*`

  If any of them is still modified and you did not change it, **stop and ask the user** (AGENTS.md §2.4).
- [ ] **Step 2: Baseline.** Run the three DoD commands (shared, api, web) and record the pass/fail counts for the final report.

---

## Task 1: Move the age helpers to a generic module (behavior-preserving)

**Files:**
- Modify: `packages/shared/src/domain/calendar.ts` (add the two functions)
- Modify: `packages/shared/src/domain/pre-orientation/profiles.ts` (remove them)
- Modify: every importer (find them with `grep -rn "computeAgeAtReferenceDate\|ageReferenceDateForSchoolYear" packages apps --include=*.ts --include=*.tsx | grep -v dist`)
- Modify: `packages/shared/src/index.ts` (export them from `./domain/calendar`)
- Test: `packages/shared/src/domain/calendar.test.ts`

**Interfaces:**
- Produces: `ageReferenceDateForSchoolYear(startYear: number): string` and `computeAgeAtReferenceDate(birthDate: string, referenceDate: string): number`, both in `domain/calendar.ts` and exported from the package root under the same names.

- [ ] **Step 1: Move the tests.** Move the existing tests of both functions into `calendar.test.ts` and add:
  `expect(ageReferenceDateForSchoolYear(2026)).toBe('2026-12-31')` and
  `expect(computeAgeAtReferenceDate('2010-12-31', '2026-12-31')).toBe(16)`.
- [ ] **Step 2: Move the functions.** Move both functions unchanged into `calendar.ts`, migrate every import, and grep:
  zero references to `pre-orientation/profiles` for these names may remain.
- [ ] **Step 3: Verify.** Build shared, then run shared and api DoD. Expected: green, with the same counts as the baseline.
- [ ] **Step 4: Commit.** `refactor(shared): move age reference helpers to domain/calendar`

---

## Task 2: Contract — types and settings schema

**Files:**
- Create: `packages/shared/src/domain/educational-organization/types.ts`
- Create: `packages/shared/src/schemas/educational-organization.ts`
- Modify: `packages/shared/src/index.ts`
- Test: `packages/shared/src/schemas/educational-organization.test.ts`

**Interfaces (Produces — every later task uses these names):**

```ts
// types.ts
export type OrganizationStation = 'T1' | 'T1T2';
export type PromotionStatus = 'PASS' | 'REPEAT' | 'LEAVE' | 'UNKNOWN';
export type RowKey = string; // `${level}|${stream}|${specialty}`, e.g. '2AM||', '1AS|ST|', '2AS|TM|ENG_CIV'
export type ValueSource = 'MANUAL' | 'DEFAULT_CLASSES' | 'DEFAULT_ENROLLMENTS' | 'DEFAULT_LAST_YEAR_FLOW' | 'DEFAULT_GENERAL' | 'NONE';

export interface OrganizationRow {           // one settings/organization unit (§5.2)
  key: RowKey; levelCode: string; streamCode: string | null; specialtyCode: string | null;
  labelAr: string;                           // «هندسة مدنية — تابعة لشعبة الهندسة»
  levelOrder: number; order: number;
  isEntryLevel: boolean; isTopLevel: boolean; hasClassToday: boolean;
}
export interface OrganizationStudentInput {
  id: number; nameAr: string; classId: number; classCode: string; rowKey: RowKey;
  birthDate: string; repeatCount: number; status: 'ACTIVE' | 'TRANSFERRED' | 'REMOVED';
  average: number | null;                    // station average (T1, or mean of T1/T2 available)
  subjects: Record<string, number | null>;   // station subject averages, for SUBJECT_AVERAGE rules
}
export interface OrganizationInput {
  station: OrganizationStation; schoolType: 'MIDDLE' | 'SECONDARY'; schoolYearStartYear: number;
  rows: OrganizationRow[];
  classes: Array<{ id: number; code: string; rowKey: RowKey }>;
  students: OrganizationStudentInput[];
  movements: Record<RowKey, { arrivals: number; transfersOut: number }>;          // this year, from enrollments
  lastYearFlows: Array<{ from: RowKey; to: RowKey; count: number }>;              // §6.3
  settings: OrganizationSettingsBody;
  overrides: OrganizationOverride[];
  rules: ResolvedRule[];
  subjectNamesAr: Record<string, string>;
}
export interface RowCounts {
  registered: number; pass: number; repeat: number; leave: number; unknown: number;
  leavingWithPass: number; fromBelow: number; arrivals: number; transfersOut: number; headcount: number;
}
export interface RowGroups {
  maxPerGroup: number; effectiveMax: number; groupsNeeded: number; averagePerGroup: number | null;
  currentGroups: number; approvedGroups: number; difference: number;               // needed − approved
  seatless: number; proposedNew: number; keptNew: number;                           // keptNew after GROUP_REQUEST decision
  averageAfter: number | null; smallGroup: boolean;                                  // averageAfter < minGroupSize (§5.3)
  decision: 'ACCEPTED' | 'MODIFIED' | 'REJECTED' | null; decisionReasonAr: string | null;
}
export interface EffectiveRowSettings {
  open: boolean; admissionAverage: number; maxAge: number | null; maxRepeats: number; expectedExamPassRate: number | null;
  maxPerGroup: number; approvedGroups: number; currentGroups: number; currentStudents: number;
  expectedIncoming: number; expectedOutgoing: number;
  sources: Record<'admissionAverage' | 'maxRepeats' | 'maxPerGroup' | 'approvedGroups' | 'expectedIncoming' | 'expectedOutgoing', ValueSource>;
}
export interface OrganizationDefaults {
  rows: Record<RowKey, EffectiveRowSettings>;
  flows: Record<RowKey, Array<{ to: RowKey; ratePct: number | null; source: ValueSource; historyCount: number; historyTotal: number }>>;
}
export interface OrganizationDiff {
  againstLabelAr: string; againstSavedAt: string;
  rows: Array<{ key: RowKey; labelAr: string; headcount: [number, number]; groupsNeeded: [number, number]; proposedNew: [number, number] }>;
  studentsChanged: Array<{ studentId: number; nameAr: string; from: PromotionStatus; to: PromotionStatus }>;
}
export interface OrganizationRowResult {
  row: OrganizationRow; open: boolean; counts: RowCounts; groups: RowGroups;
  whyAr: string; shortfallWhyAr: string | null; sources: Record<string, ValueSource>; cellOverridden: boolean;
}
export interface OrganizationStudentLine {
  studentId: number; nameAr: string; classId: number; classCode: string; rowKey: RowKey;
  average: number | null; age: number; repeatCount: number; status: PromotionStatus;
  statusOverridden: boolean; whyAr: string;
}
export interface OrganizationResult {
  station: OrganizationStation;
  rows: OrganizationRowResult[];
  levels: Array<{ levelCode: string; counts: RowCounts; groups: Pick<RowGroups, 'groupsNeeded' | 'currentGroups' | 'approvedGroups' | 'proposedNew' | 'keptNew'> }>;
  classes: Array<{ classId: number; code: string; rowKey: RowKey; counts: Pick<RowCounts, 'registered' | 'pass' | 'repeat' | 'leave' | 'unknown'>; passersAverage: number | null }>;
  students: OrganizationStudentLine[];
  flows: Array<{ from: RowKey; passers: number; to: Array<{ key: RowKey; ratePct: number; count: number; source: ValueSource }> }>;
  establishment: { counts: RowCounts; groupsNeeded: number; approvedGroups: number; proposedNew: number; keptNew: number;
                   rooms: number | null; roomShortfall: number };
  findings: Finding[]; byDiagnosis: DiagnosisGroup[]; proposedGroups: ProposedGroup[];
}
```

```ts
// schemas/educational-organization.ts
export const organizationStationSchema: z.ZodEnum<['T1', 'T1T2']>;
export const rowKeySchema;                       // /^[0-9A-Z]+\|[A-Z]*\|[A-Z_]*$/
export const organizationSettingsBodySchema;     // exactly spec §5.11, with the two feeder refinements
export type OrganizationSettingsBody = z.infer<typeof organizationSettingsBodySchema>;
export const organizationSettingsUpsertSchema;   // { body, version?: number }
export interface OrganizationSettingsView { body: OrganizationSettingsBody; version: number; updatedAt: string | null }
export const organizationOverrideInputSchema;    // discriminated on kind:
//   { kind: 'STUDENT_STATUS', station, studentId, status: 'PASS'|'REPEAT'|'LEAVE', reasonAr }
//   { kind: 'CELL', station, rowKey, field: 'headcount'|'groupsNeeded', value: int ≥ 0, reasonAr }
//   { kind: 'GROUP_REQUEST', station, rowKey, decision: 'MODIFIED'|'REJECTED', value: int ≥ 0 | null, reasonAr }
//   reasonAr: trim, 1..500 ; value required for CELL and MODIFIED, null for REJECTED
export type OrganizationOverride = z.infer<typeof organizationOverrideInputSchema>;
export const organizationQuerySchema;            // { station, run?: 'true'|'false'|'1'|'0' }
export const organizationSaveSchema;             // { station }
export type OrganizationReadinessCode = 'NO_ENROLLMENTS' | 'NO_TERM_GRADES' | 'STUDENTS_WITHOUT_AVERAGE' | 'RULES_INCOMPLETE'
  | 'FLOWS_NOT_100' | 'FLOW_TO_CLOSED_ROW' | 'NO_FEEDERS' | 'NO_RULES' | 'PAST_YEAR_HISTORY_ONLY';
export interface OrganizationReadinessItem { code: OrganizationReadinessCode; level: 'BLOCKING' | 'WARNING' | 'OK'; count?: number; fixHref?: string }
export interface OrganizationSnapshotSummary { id: number; savedAt: string; headcount: number; groupsNeeded: number; proposedNew: number; findingsCount: number }
export interface OrganizationResponse {
  station: OrganizationStation; readiness: OrganizationReadinessItem[]; result: OrganizationResult | null;
  saved: { savedAt: string; stale: boolean } | null;
  rules: Array<{ id: number; target: RuleTarget; textAr: string; diagnosisId: number; proposeGroup: boolean }>;
  history: OrganizationSnapshotSummary[]; diffWithPrevious: OrganizationDiff | null;
  stationComparison: OrganizationDiff | null;    // ف2 only: vs last saved ف1
  settings: OrganizationSettingsView; rows: OrganizationRow[];
  defaults: OrganizationDefaults;                // Task 5, for grey defaults + badges in the settings card
  input: OrganizationInput | null;               // set with result; lets «ماذا لو» recompute in the browser (Task 24) (call)
  handledLinks?: Record<string, { interviewId?: number; followUpId?: number }>;
}
```

- [ ] **Step 1: Write the failing tests** in `educational-organization.test.ts`:
  - `parses an empty body into the defaults`: `organizationSettingsBodySchema.parse({ general: {} })` gives `general` equal to `{ defaultMaxPerGroup: 40, minGroupSize: 20, overcrowdingTolerance: 0, rooms: null }`, and empty `rows`, `extraRows`, `feeders`, `flows`.
  - `rejects maxPerGroup 0`: a row with `maxPerGroup: 0` fails at path `['rows', '2AM||', 'maxPerGroup']`.
  - `rejects a feeder with expectedPass above registered` and `rejects toST + toL above expectedPass`: both fail on the feeder path.
  - `rejects a malformed row key`: `'2am||'` and `'2AM|ST'` both fail.
  - `override: MODIFIED needs a value, REJECTED needs null, reason is required`: three failing cases and one passing case.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared test -- educational-organization`. Expected: FAIL, the module is missing.
- [ ] **Step 3: Implement** both files exactly as in the Interfaces block, and export them from `index.ts`.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then build shared.
- [ ] **Step 5: Commit.** `feat(shared): educational organization contract and settings schema`

---

## Task 3: Rows and transitions

**Files:**
- Create: `packages/shared/src/domain/educational-organization/rows.ts`, `transitions.ts`
- Test: `rows.test.ts`, `transitions.test.ts` (same folder)

**Interfaces:**
- Consumes: `OrganizationRow`, `RowKey` (Task 2); `levels`/`specialties` shapes passed in as plain data.
- Produces:
  - `rowKey(levelCode: string, streamCode: string | null, specialtyCode: string | null): RowKey`
  - `parseRowKey(key: RowKey): { levelCode: string; streamCode: string | null; specialtyCode: string | null }`
  - `buildOrganizationRows(params: { schoolType: 'MIDDLE' | 'SECONDARY'; levels: Array<{ code: string; orderIndex: number; nameAr: string }>; streams: Array<{ code: string; nameAr: string }>; specialties: Array<{ code: string; streamCode: string; nameAr: string; orderIndex: number }>; classes: Array<{ levelCode: string; streamCode: string | null; specialtyCode: string | null }>; offeredSpecialtyCodes: string[]; extraRows: RowKey[] }): OrganizationRow[]`
  - `allowedTargets(source: RowKey, rows: OrganizationRow[]): RowKey[]`
  - `nextLevelCode(levelCode: string): string | null` (1AM→2AM … 3AM→4AM, 4AM→null; 1AS→2AS, 2AS→3AS, 3AS→null)

- [ ] **Step 1: Write the failing tests.**
  - `middle: one row per level 1AM..4AM in order, keys '1AM||'…'4AM||'`. `isEntryLevel` is true only for 1AM, and `isTopLevel` only for 4AM.
  - `secondary: 1AS has ST and L; 2AS/3AS have SE, M, GE, LP and one row per offered specialty of TM and LE, with no bare TM/LE row`.
  - `an unoffered specialty with no class has no row; one with a class today has a row`.
  - `extraRows adds a row with hasClassToday false`.
  - `labels a specialty row «هندسة مدنية — تابعة لشعبة الهندسة»`.
  - `allowedTargets('1AS|ST|') = SE, M, GE and every TM specialty row present`.
  - `allowedTargets('1AS|L|') = LP and every LE specialty row present`.
  - `allowedTargets('2AS|TM|ENG_CIV') = ['3AS|TM|ENG_CIV']`.
  - `allowedTargets of a top or middle row = []`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The transition map is a constant in `transitions.ts`: `{ ST: ['SE','M','GE','TM'], L: ['LP','LE'] }`. A stream that has specialties expands to its specialty rows.
  - For 2AS → 3AS the target is the same stream and specialty.
  - Nothing is read from `orientation_options`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(shared): organization rows and stream transitions`

---

## Task 4: Classification and apportionment

**Files:**
- Create: `domain/educational-organization/apportion.ts`, `classify.ts`
- Test: `apportion.test.ts`, `classify.test.ts`

**Interfaces:**
- Produces:
  - `apportion(total: number, weights: number[]): number[]`: the largest-remainder (Hamilton) method. The result sums to `total`. Ties go to the lower index. When every weight is 0, the result is all zeros, except that `total > 0` goes entirely to index 0.
  - `classifyPromotion(p: { average: number | null; ageAtReference: number; repeatCount: number; rule: { admissionAverage: number; maxAge: number; maxRepeats: number } }): PromotionStatus`
  - `spreadUnknown(counts: { pass: number; repeat: number; leave: number; unknown: number }): { pass: number; repeat: number; leave: number }`: it splits `unknown` over the observed shares with `apportion`. When nothing is observed, the unknown students count as `repeat` **(call)**.
  - `applyExamPassRate(counts: { pass: number; repeat: number; leave: number }, ratePct: number): { pass: number; repeat: number; leave: number }`: `pass = round(total × rate / 100)`. The rest is split repeat:leave in the classified proportions (all repeat when both are 0) **(call; the spec §5.4 leaves the split open)**.

- [ ] **Step 1: Write the failing tests.**
  - `apportion(150, [84, 28, 16, 12])` toEqual `[90, 30, 17, 13]` (spec §6.3 worked example).
  - `apportion(7, [1, 1, 1])` toEqual `[3, 2, 2]`.
  - `apportion(5, [0, 0])` toEqual `[5, 0]`.
  - `apportion(0, [3, 4])` toEqual `[0, 0]`.
  - `average null → UNKNOWN, never REPEAT` (old-app defect 8).
  - `average 10 with admission 10 → PASS`.
  - `9.99 and age 17 ≤ maxAge 17 and repeats 0 < 1 → REPEAT`.
  - `9.99 and repeats 1 with maxRepeats 1 → LEAVE`.
  - `9.99 and age 18 > maxAge 17 → LEAVE`.
  - `spreadUnknown({ pass: 6, repeat: 3, leave: 1, unknown: 10 })` toEqual `{ pass: 12, repeat: 6, leave: 2 }`.
  - `spreadUnknown({ pass: 0, repeat: 0, leave: 0, unknown: 4 })` toEqual `{ pass: 0, repeat: 4, leave: 0 }`.
  - `applyExamPassRate({ pass: 50, repeat: 30, leave: 20 }, 60)` toEqual `{ pass: 60, repeat: 24, leave: 16 }`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the four functions with the signatures above.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(shared): promotion classification and largest-remainder apportionment`

---

## Task 5: Settings defaults and value sources

**Files:**
- Create: `domain/educational-organization/defaults.ts`
- Test: `defaults.test.ts`

**Interfaces:**
- Consumes: `OrganizationInput`, `OrganizationSettingsBody`, `allowedTargets`.
- Produces (types `EffectiveRowSettings`, `OrganizationDefaults` are declared in Task 2):
  ```ts
  export function resolveDefaults(input: Pick<OrganizationInput, 'rows' | 'classes' | 'students' | 'movements' | 'lastYearFlows' | 'settings'>): OrganizationDefaults;
  ```
  - `maxAge` has no default (`null`) until the official reference is settled (spec §12 Q5). A null `maxAge` raises `RULES_INCOMPLETE` in Task 8.
  - Flow defaults:
    - a typed rate wins (`MANUAL`);
    - else the share from `lastYearFlows` over the allowed targets (`DEFAULT_LAST_YEAR_FLOW`, with `historyCount/historyTotal`);
    - else for 2AS → 3AS 100% to the same row;
    - else `null` (`NONE`).
  - Last-year shares are rounded to 0.1% and then corrected so that each source totals exactly 100.0.

- [ ] **Step 1: Write the failing tests.**
  - `a row with no typed values inherits general max 40, admission 10, maxRepeats 1, approved = current groups counted from classes`, each with its `DEFAULT_*` source.
  - `typed values win and are MANUAL`.
  - `expectedIncoming/outgoing default to this year's movements`.
  - `last-year flows 84/28/16/12 of 140 give 60.0/20.0/11.4/8.6 with historyCount 84, historyTotal 140`.
  - `no history and no typed rate gives null with source NONE`.
  - `2AS → 3AS defaults to 100 to the same row`.
  - `a last-year flow to a row that no longer exists is ignored`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** `resolveDefaults`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(shared): organization settings defaults with value sources`

---

## Task 6: Projection — next-year headcount per row

**Files:**
- Create: `domain/educational-organization/project.ts`
- Test: `project.test.ts`

**Interfaces:**
- Consumes: `classifyPromotion`, `spreadUnknown`, `applyExamPassRate`, `apportion` (Task 4); `resolveDefaults` (Task 5); `allowedTargets`, `nextLevelCode` (Task 3); `computeAgeAtReferenceDate`, `ageReferenceDateForSchoolYear` (Task 1).
- Produces: `projectOrganization(input: OrganizationInput, defaults: OrganizationDefaults): { counts: Record<RowKey, RowCounts>; students: OrganizationStudentLine[] /* whyAr '' for now */; flows: OrganizationResult['flows'] }`.
  - Formula: spec §6.2.
  - Processing order: rows by `levelOrder`, so that the passers of level L−1 exist before level L is computed.
  - `UNKNOWN` is spread **per class** with `spreadUnknown` (spec §6.1: the class's observed shares). The row counts are the sum of its classes.
  - `STUDENT_STATUS` overrides replace the classified status.
  - `CELL` overrides on `headcount` replace the computed headcount after projection.
  - A closed row (`open: false`) receives nothing.
  - Entry-level `fromBelow`:
    - middle: `apportion` over the feeders of `round(expectedPass × enrolHerePct/100)` (null pct = 100);
    - secondary: `Σ toST` into `1AS|ST|` and `Σ toL` into `1AS|L|`.
  - Top level: `leavingWithPass = pass`, and they add to no row.

- [ ] **Step 1: Write the failing tests** (golden tests for spec §2.2 defects 1–5):
  - `passers of 1AS ST reach 2AS targets (defect 1)`: 150 passers with the rates of the §6.3 example give 2AS fromBelow `SE 90, M 30, GE 13` and `TM` specialties summing to 17.
  - `each target gets its own rate, not the same count (defect 2)`: the four counts are not all equal.
  - `flows sum exactly to the passers (defect 3)`: `Σ flows[from=1AS|ST|].to.count === 150`.
  - `level headcount includes arrivals (defect 4)`: Task 9's level totals are tested there. Here, the row headcount = repeat + fromBelow + arrivals − transfersOut.
  - `entry level receives feeder passers (defect 5)`: two primaries `{expectedPass: 100, enrolHerePct: 80}` and `{60, null}` give 1AM fromBelow `140`.
  - `secondary feeders: toST 120 and toL 45 land in 1AS ST and L`.
  - `a 4AM pass leaves with a pass and adds to no row`.
  - `3AS with expectedExamPassRate 60 uses applyExamPassRate`.
  - `unknown students are spread with their own class's shares (two classes with different shares give different splits), the total registered is unchanged, and they still show as UNKNOWN in students`.
  - `TRANSFERRED and REMOVED students are excluded from registered`.
  - `a STUDENT_STATUS override moves the student and his count`.
  - `a closed target row gets 0, and its rate is not redistributed` (readiness blocks that case before the run, Task 8).
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** `projectOrganization`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(shared): organization headcount projection fixing TCO005 defects 1-5`

---

## Task 7: Groups and the new-group proposal

**Files:**
- Create: `domain/educational-organization/groups.ts`
- Test: `groups.test.ts`

**Interfaces:**
- Produces:
  - `computeRowGroups(p: { headcount: number; maxPerGroup: number; tolerance: number; minGroupSize: number; currentGroups: number; approvedGroups: number; cellGroupsOverride: number | null; decision: { decision: 'MODIFIED' | 'REJECTED'; value: number | null; reasonAr: string } | null }): RowGroups`. The formulas are spec §6.6. Rules:
    - `groupsNeeded` uses `effectiveMax = maxPerGroup + tolerance`.
    - `cellGroupsOverride` replaces `groupsNeeded`.
    - No decision → `ACCEPTED` when `proposedNew > 0`, and `keptNew = proposedNew`.
    - `MODIFIED` → `keptNew = value`.
    - `REJECTED` → `keptNew = 0`.
    - `averageAfter = headcount / (approved + keptNew)`, null when the divisor is 0.
    - `smallGroup = averageAfter !== null && averageAfter < minGroupSize`.
  - `roomShortfall(p: { rooms: number | null; approvedTotal: number; keptNewTotal: number }): number`. Returns 0 when `rooms` is null.

- [ ] **Step 1: Write the failing tests** (spec §6.6 and §9):
  - `172 students, approved 4, max 40 → seatless 12, groupsNeeded 5, proposedNew 1, averageAfter 34.4`.
  - `same with tolerance 3 → proposedNew 0, seatless 0`.
  - `a newly opened row: approved 0, headcount 30, max 40 → proposedNew 1`.
  - `a surplus: approved 3, needed 2 → difference −1, proposedNew 0`.
  - `REJECTED keeps 0 new and averageAfter = headcount / approved`.
  - `MODIFIED 2 keeps 2`.
  - `headcount 0 → groupsNeeded 0, averagePerGroup null`.
  - `headcount 30, approved 2, minGroupSize 20 → smallGroup true` (the «فوج صغير» warning, spec §5.3).
  - `roomShortfall({ rooms: 20, approvedTotal: 19, keptNewTotal: 3 }) === 2`.
  - `roomShortfall({ rooms: null, … }) === 0`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** both functions.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(shared): group needs and new-group proposals`

---

## Task 8: Readiness

**Files:**
- Create: `domain/educational-organization/readiness.ts`
- Test: `readiness.test.ts`

**Interfaces:**
- Produces:
  - `organizationReadiness(c: { enrollments: number; studentsWithTermGrades: number; studentsWithoutAverage: number; rowsMissingRules: number; sourcesNot100: number; flowsToClosedRow: number; entryLevelHasFeeders: boolean; rules: number; readOnly: boolean }): OrganizationReadinessItem[]`
  - `ORGANIZATION_READINESS_AR: Record<OrganizationReadinessCode, string>` and `ORGANIZATION_READY_AR`. The wording is copied verbatim from the spec §7.1 table.
  - Levels:
    - BLOCKING: `NO_ENROLLMENTS`, `NO_TERM_GRADES`, `RULES_INCOMPLETE`, `FLOWS_NOT_100`, `FLOW_TO_CLOSED_ROW`;
    - WARNING: `STUDENTS_WITHOUT_AVERAGE`, `NO_FEEDERS`, `NO_RULES`;
    - `readOnly` returns only `[{ code: 'PAST_YEAR_HISTORY_ONLY', level: 'OK' }]`.
  - `fixHref` points to:
    - `?settings=rules`, `?settings=flows` or `?settings=feeders` for the settings gaps;
    - `/grades` for `NO_TERM_GRADES`;
    - `/classes` for `NO_ENROLLMENTS`;
    - `/admin/diagnoses` for `NO_RULES`.

- [ ] **Step 1: Write the failing tests.**
  - One case per code: the level and the count are carried.
  - `a fresh secondary year with only defaults: RULES_INCOMPLETE (maxAge null) and NO_FEEDERS, nothing else` (Review Focus 1).
  - `a stored rate to a missing or closed row → FLOW_TO_CLOSED_ROW` (Review Focus 2).
  - `readOnly → only PAST_YEAR_HISTORY_ONLY` (Review Focus 5).
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** `organizationReadiness` and the two label maps.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(shared): organization readiness`

---

## Task 9: "Why" lines and labels

**Files:**
- Create: `domain/educational-organization/why.ts`, `labels.ts`
- Test: `why.test.ts`

**Interfaces:**
- Produces:
  - `rowWhyAr(r: { row: OrganizationRow; counts: RowCounts; groups: RowGroups; flowsIn: Array<{ fromLabelAr: string; passers: number; ratePct: number; count: number }> }): string`
  - `shortfallWhyAr(r: { row: OrganizationRow; counts: RowCounts; groups: RowGroups }): string | null`. Returns null when `proposedNew === 0`.
  - `studentWhyAr(s: { stationAr: string; average: number | null; admissionAverage: number; age: number; maxAge: number; repeatCount: number; maxRepeats: number; status: PromotionStatus }): string`
  - `labels.ts`: `PROMOTION_STATUS_AR = { PASS: 'نجاح متوقع', REPEAT: 'إعادة متوقعة', LEAVE: 'مغادرة متوقعة', UNKNOWN: 'غير مصنَّف' }`, `STATION_AR = { T1: 'الفصل الأول', T1T2: 'الفصلان الأول والثاني' }`, `STATION_SHORT_AR = { T1: 'ف1', T1T2: 'ف2' }`, and `VALUE_SOURCE_AR`.

- [ ] **Step 1: Write the failing tests.** Exact strings:
  - `studentWhyAr` for 8.75 / admission 10 / age 16 / max 17 / repeats 0 / max 1 / REPEAT equals `'معدل ف1 = 8.75 < 10 · السن 16 ≤ 17 · الإعادات 0 < 1 → إعادة متوقعة'`.
  - `shortfallWhyAr` for 1AM, 172, approved 4 × 40 equals `'1AM: التعداد المتوقع 172 · المعتمد 4 أفواج × 40 = 160 · 12 تلميذًا دون مقعد → ⌈172/40⌉ = 5 → فتح فوج جديد واحد (34.4 تلميذ/فوج بعد الفتح)'`.
  - `rowWhyAr` contains `'= 70'`, `'⌈70 / 40⌉'` and `'المعتمد 3 → فائض 1'` for the §6.5 example.
  - `average null → 'لا يوجد معدل ف1 → غير مصنَّف'`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** with plain template strings. The Arabic number words for counts 1 and 2 (`فوج جديد واحد`, `فوجان جديدان`) come from `labels.ts`; ≥3 uses `N أفواج جديدة`.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(shared): organization why lines and labels`

---

## Task 10: Conditions — organization metrics in the rules engine

**Files:**
- Modify: `packages/shared/src/domain/conditions.ts`
- Modify: `packages/shared/src/schemas/analysis-rules.ts`
- Create: `domain/educational-organization/rules.ts`
- Test: `domain/conditions.test.ts` (add cases), `schemas/analysis-rules.test.ts` (create it if absent), `domain/educational-organization/rules.test.ts`

**Interfaces:**
- Produces (in `conditions.ts`):
  - New `Metric` kinds. Each has no parameter, except that `SUBJECT_AVERAGE` and `GENERAL_AVERAGE` are reused:
    - student metrics: `PROMOTION_GAP`, `EXPECTED_REPEAT`, `EXPECTED_LEAVE`, `REPEAT_COUNT`, `AGE_MARGIN`;
    - group metrics: `PROMOTION_RATE`, `REPEAT_RATE`, `LEAVE_RATE`, `UNCLASSIFIED_RATE`, `GROUP_SHORTFALL`, `SEATLESS_STUDENTS`, `AVERAGE_GROUP_SIZE`, `HEADCOUNT_CHANGE`.
  - `ORGANIZATION_ONLY_METRICS: ReadonlySet<MetricKind>` holds those 13 kinds.
  - `METRIC_BOUND_RANGE` entries, exactly the spec §6.7 ranges: gap and age −20–20 / −10–10, 0/1 flags, repeats 0–5, rates 0–100, shortfall 0–50, seatless 0–500, group size 0–60, change −100–100.
  - `MetricValues` gets an optional `organization?: Partial<Record<…13 kinds…, number | null>>`, with one `valueOf` case per kind.
  - `conditionSchema` gets the 13 literals.
  - `metricNameAr` uses the spec's Arabic names: `PROMOTION_GAP` «الفارق عن معدل الانتقال», `AGE_MARGIN` «السنوات المتبقية قبل سن الإعادة», `GROUP_SHORTFALL` «الأفواج الناقصة», …
  - `formatMetricValue`: points with 2 decimals for the gap, `٪` for rates, integers elsewhere.
- Produces (in `analysis-rules.ts`):
  - `AnalysisRuleMeta` gets an optional `targetMetrics?: Partial<Record<RuleTarget, readonly MetricKind[]>>`. `allowedMetricsForRule` returns `targetMetrics[target]` when present.
  - The `EDUCATIONAL_ORGANIZATION` entry:
    - `allowedTargets ['STUDENT','CLASS','LEVEL','STREAM']`, `supportsLevels: true`;
    - `studentMetrics`: GENERAL_AVERAGE, SUBJECT_AVERAGE and the 5 student kinds;
    - `targetMetrics.CLASS`: GENERAL_AVERAGE and the 4 rates;
    - `targetMetrics.LEVEL` and `targetMetrics.STREAM`: GENERAL_AVERAGE, the 4 rates, and the 4 next-year kinds.
- Produces (in `educational-organization/rules.ts`):
  - `evaluateOrganizationRules(p: { rules: ResolvedRule[]; students: OrganizationStudentLine[]; rows: OrganizationRowResult[]; classes: OrganizationResult['classes']; subjectsByStudent: Record<number, Record<string, number | null>>; admissionByRow: Record<RowKey, number>; maxAgeByRow: Record<RowKey, number | null>; names: Record<string, string> }): { findings: Finding[]; proposedGroups: ProposedGroup[] }`
  - Targets:
    - STUDENT uses student lines;
    - CLASS uses `classes`;
    - LEVEL uses the level aggregates;
    - STREAM is evaluated **per organization row** in secondary, labelled `row.labelAr`.
  - `rule.levelCodes` filters the targets. Unknown → no match. `whyAr` comes from the existing `whyLine`.

- [ ] **Step 1: Write the failing tests.**
  - `conditionSchema` accepts `{ metric: { kind: 'PROMOTION_GAP' }, min: { value: -1, inclusive: true }, max: { value: 0, inclusive: false } }` and rejects `GROUP_SHORTFALL` with max 51 (`BOUND_OUT_OF_RANGE`).
  - `analysisRuleInputSchema` for `EDUCATIONAL_ORGANIZATION`:
    - rejects `WISH_PROFILE` on STUDENT and `GROUP_SHORTFALL` on CLASS (`METRIC_NOT_ALLOWED`);
    - rejects target `SUBJECT` (`TARGET_NOT_ALLOWED`);
    - accepts `GROUP_SHORTFALL` on LEVEL.
  - The existing meta entries are unchanged: `allowedMetricsForRule('TERM_ANALYSIS', 'CLASS')` still equals its previous list.
  - `evaluateOrganizationRules`:
    - the gap rule −1 ≤ gap < 0 matches a student at 9.60 against 10, and not one at 10.00 or 8.90;
    - a student with no average gives unknown, so no finding;
    - a LEVEL rule `GROUP_SHORTFALL ≥ 1` matches 1AM in the 172 example;
    - a STREAM rule is evaluated on `2AS|TM|ENG_CIV` separately from `2AS|TM|ENG_ELEC`;
    - a proposeGroup rule yields one `ProposedGroup` with the matched student ids.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the changes in the three files.
- [ ] **Step 4: Run** the shared tests in full. Expected: PASS, and every pre-existing conditions and rules test stays green.
- [ ] **Step 5: Commit.** `feat(shared): organization metrics in the rules engine`

---

## Task 11: `calculateOrganization`, diff, and golden fixture

**Files:**
- Create: `domain/educational-organization/calculate.ts`, `diff.ts`, `index.ts` (folder barrel)
- Create: `domain/educational-organization/fixtures.ts` (the fixture school, test-only data exported for the api/web tests)
- Modify: `packages/shared/src/index.ts`
- Modify: `eslint.config.mjs` (the boundary rule)
- Test: `calculate.test.ts`, `diff.test.ts`

**Interfaces:**
- Produces:
  - `calculateOrganization(input: OrganizationInput): OrganizationResult`. It chains `resolveDefaults` → `projectOrganization` → `computeRowGroups` per row → the level and establishment aggregates → the why lines → `evaluateOrganizationRules` → `groupFindingsByDiagnosis`.
  - `buildOrganizationDiff(current: OrganizationResult, previous: OrganizationResult, againstLabelAr: string, againstSavedAt: string): OrganizationDiff`. It lists only the changed rows and students.
  - `organizationFixtureMiddle(): OrganizationInput` and `organizationFixtureSecondary(): OrganizationInput`.
- ESLint: add a `files: ['packages/shared/src/domain/educational-organization/**', 'apps/api/src/analyses/educational-organization/**', 'apps/web/src/app/(app)/analyses/educational-organization/**']` block. Its `no-restricted-imports` patterns forbid:
  - `**/pre-orientation/**`, `**/progressive-orientation/**`, `**/term-analysis/**`, `**/past-schooling/**`;
  - `**/orientation/**` and `@/app/(app)/orientation/**`.
  - Message: `Educational organization is independent of every other analysis (spec core decision).`

- [ ] **Step 1: Write the failing tests.**
  - Middle fixture:
    - level totals = Σ rows for every count;
    - `establishment.proposedNew` equals the sum over rows;
    - every student appears exactly once;
    - registered = Σ classes;
    - running twice on the same input gives deep-equal results (purity).
  - Secondary fixture:
    - specialties are separate rows;
    - for each source, `Σ flows.to.count === passers`;
    - `byDiagnosis`, `findings` and `proposedGroups` are present with the seeded-like rules from the fixture.
  - Overrides:
    - CELL `headcount` replaces the value, sets `cellOverridden`, and the level total follows;
    - GROUP_REQUEST REJECTED gives `keptNew 0` and `AVERAGE_GROUP_SIZE` > max, so the overcrowding rule matches (spec §6.7 rule 7).
  - `buildOrganizationDiff` lists only the changed rows and students.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the files and the ESLint block.
- [ ] **Step 4: Verify.** Run the shared tests, then `pnpm --filter @oriachad/shared lint` and `typecheck`. Expected: PASS. Then build shared.
- [ ] **Step 5: Commit.** `feat(shared): calculateOrganization, diff and independence lint boundary`

---

## Task 12: Card part `EDUCATIONAL_ORGANIZATION`

**Files:**
- Create: `packages/shared/src/domain/analysis-cards/organization-part.ts`
- Modify: `packages/shared/src/schemas/analysis-cards.ts` (part data types, and `CardComputeInput.organization?: Partial<Record<OrganizationStation, OrganizationResult>>`)
- Modify: `packages/shared/src/domain/analysis-cards/calculate.ts` (register it in `CARD_PART_PRODUCERS`)
- Modify: `docs/analyses/adding-an-analysis.md` (a row in the registered-parts table)
- Test: `domain/analysis-cards/organization-part.test.ts`

**Interfaces:**
- Produces: `organizationPart: CardPartProducer` with:
  - `key: 'EDUCATIONAL_ORGANIZATION'`, `titleAr: 'التنظيم التربوي'`, `order: 6`;
  - scopes `STUDENT, CLASS, LEVEL, STREAM, ESTABLISHMENT`.
  - `OrganizationPartData` is one entry per saved station (latest first) with the spec §8.1 content:
    - student status + why + override;
    - class counts and %;
    - level/stream headcount, groups, average, shortfall, new groups;
    - establishment totals + rooms.
  - It reads only `input.organization`. Levels and streams map to card ids through `input.classes` (`levelId`, `streamId`). A specialty row rolls up into its stream id.
- [ ] **Step 1: Write the failing tests.**
  - No `organization` input → `{}`.
  - A saved T1 → the student card shows `'إعادة متوقعة'` and its why line.
  - The level card has `proposedNew`.
  - The stream card sums its specialty rows.
  - An entity absent from the snapshot gets no part.
  - Every value with nothing to average is null, never NaN.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the producer, register it, and update the doc table.
- [ ] **Step 4: Run** the shared tests. Expected: PASS. Then build shared.
- [ ] **Step 5: Commit.** `feat(shared): educational organization card part`

---

## Task 13: Minutes and group-request view builders

**Files:**
- Create: `domain/educational-organization/report.ts`
- Test: `report.test.ts`

**Interfaces:**
- Produces:
  - `export interface OrganizationDocMeta { wilayaAr: string; establishmentNameAr: string; nextSchoolYearLabel: string; station: OrganizationStation; savedAt: string; adviserNameAr: string }`
  - `buildOrganizationMinutes(result: OrganizationResult, meta: OrganizationDocMeta): OrganizationMinutesView`. It holds:
    - the table of spec §7.2 per level/row;
    - the totals;
    - the diagnoses summary **per level as counts** (spec §6.7);
    - the overrides with their reasons.
  - `buildGroupRequest(result: OrganizationResult, meta: OrganizationDocMeta): GroupRequestView | null`. It returns null when no row has `keptNew > 0`. The view holds:
    - header fields;
    - subject: `'طلب فتح أفواج تربوية إضافية بعنوان السنة الدراسية ' + nextSchoolYearLabel`;
    - the generated opening paragraph (spec §7.3 item 3, with «نتائج الفصل الأول» or «نتائج الفصلين الأول والثاني» by station);
    - rows of the spec §7.3 item 4 using `keptNew`, plus the reason when MODIFIED;
    - totals and the room situation;
    - an empty `noteAr` for the studio;
    - signatures `['مستشار التوجيه', 'مدير المؤسسة']`.
- [ ] **Step 1: Write the failing tests.**
  - The request lists only shortfall rows and uses `keptNew`.
  - REJECTED rows are absent.
  - Null when nothing is kept.
  - The T1T2 paragraph says «الفصلين».
  - The minutes' diagnoses are counts per level, with no student names.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** both builders.
- [ ] **Step 4: Run** the tests. Expected: PASS. Then build shared, and run the shared DoD in full.
- [ ] **Step 5: Commit.** `feat(shared): organization minutes and group request views`

---

## Task 14: Database tables and migration

**Files:**
- Create: `apps/api/src/db/schema/educational-organization.ts`
- Modify: `apps/api/src/db/schema/index.ts`
- Generated: `apps/api/src/db/migrations/00NN_*.sql` and `meta/*` (via `pnpm db:generate`)

**Interfaces:**
- Produces (drizzle tables, `snake_case`):
  - `organizationSettings`: `id`, `adviserId` → users cascade, `schoolYearId` → school_years cascade, `body jsonb<OrganizationSettingsBody>`, `version int default 1`, `updatedAt`. Unique on (adviser, year).
  - `organizationSnapshots`: `id`, `adviserId`, `schoolYearId`, `station varchar(10)<OrganizationStation>`, `savedAt timestamptz`, `inputsVersion timestamptz null`, `payload jsonb<{ result: OrganizationResult; resolved: ResolvedRule[]; settings: OrganizationSettingsBody }>`. Unique on (adviser, year, station).
  - `organizationSnapshotHistory`: same columns, no unique, with an index on (adviser, year, station, savedAt).
  - `organizationOverrides`: `id`, `adviserId`, `schoolYearId`, `station`, `kind varchar(15)`, `studentId int null` → students cascade, `rowKey varchar(40) null`, `field varchar(20) null`, `value int null`, `decision varchar(10) null`, `reasonAr text not null`, `updatedAt`. Unique on (adviser, year, station, kind, studentId, rowKey), with `NULLS NOT DISTINCT`.
  - No foreign key to any other analysis's tables.
- [ ] **Step 1: Write** the schema file and export it from `index.ts`.
- [ ] **Step 2: Generate.** Run `pnpm db:generate`. Expected: one new SQL file that only creates these four tables and their indexes. Inspect it.
- [ ] **Step 3: Migrate and seed.** Run `pnpm db:up && pnpm db:migrate && pnpm db:seed`. Expected: exit 0.
- [ ] **Step 4: Verify.** Run the api DoD. Expected: green.
- [ ] **Step 5: Commit.** `feat(api): educational organization tables`

---

## Task 15: Repository and input loader

**Files:**
- Create: `apps/api/src/analyses/educational-organization/organization.repository.ts`
- Create: `apps/api/src/analyses/educational-organization/organization-inputs.service.ts`
- Test: `organization-inputs.service.test.ts`

**Interfaces:**
- Produces (repository, every method takes `(executor, scope, …)` like `TermAnalysisRepository`):
  - Settings: `findSettings`, `upsertSettings(executor, scope, body, expectedVersion?: number): Promise<OrganizationSettingsView>`. A version mismatch throws `AppError(ErrorCode.CONFLICT)`.
  - Curriculum and school: `findSchoolType`, `listLevels`, `listStreams`, `listSpecialties`, `listOfferedSpecialtyCodes`.
  - Year data: `listClasses`, `listEnrollmentsWithStudents`, `listStationMarks(station)`, `listStoredAverages(station)`, `countMovements` (this year: arrivals = `enrolledOn` after the year start; transfers out = `status TRANSFERRED`).
  - `listLastYearFlows`: the join of the previous year's enrollment and the current one for the same student and adviser, where the level moved up exactly one.
  - Overrides: `listOverrides(station)`, `upsertOverride`, `deleteOverride`.
  - Snapshots: `loadSnapshot`, `saveSnapshot` (upsert + history insert), `listSnapshotHistory`.
  - Versions: `inputsVersion(station)`: the max `updated_at` over grades, enrollments, settings and overrides.
  - Documents: `findEstablishmentMeta` (wilaya, name).
  - Every query filters on `scope.adviserId` and `scope.yearId`.
- Produces (service): `OrganizationInputsService.load(scope: OwnerScope, station: OrganizationStation): Promise<{ input: OrganizationInput; counts: Parameters<typeof organizationReadiness>[0] }>`.
  - The station average comes from the existing generic `resolveTermAverage` per term. T1T2 is the mean of the available T1 and T2 values; a student with neither gets `null`.
  - Rules come from `RulesService.activeFor('EDUCATIONAL_ORGANIZATION', schoolType)`, resolved the same way `TermAnalysisService.resolveRules` does. That logic is copied into the service, not imported from term-analysis.
- [ ] **Step 1: Write the failing tests** (mocked repository, like `progressive-documents.service.test.ts`):
  - `builds rows, students with station averages, movements and last-year flows into OrganizationInput`.
  - `T1T2 averages T1 and T2, a single available term is used as is, none gives null`.
  - `counts feed readiness: studentsWithoutAverage, rowsMissingRules, sourcesNot100, flowsToClosedRow`.
  - `passes scope to every repository call` (tenant scoping).
- [ ] **Step 2: Run** `pnpm --filter @oriachad/api test -- organization-inputs`. Expected: FAIL.
- [ ] **Step 3: Implement** the repository and the service.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(api): organization repository and input loader`

---

## Task 16: Settings endpoints

**Files:**
- Create: `organization-settings.service.ts`, `organization.controller.ts` (the settings routes first)
- Modify: `apps/api/src/analyses/analyses.module.ts` (register the controller and the providers)
- Test: `organization-settings.service.test.ts`

**Interfaces:**
- Routes (controller `@AdviserScoped() @Controller('analyses/educational-organization')`; validate with `ZodValidationPipe`):
  - `GET settings` (`@AllowPreviousYear`) → `OrganizationSettingsView`;
  - `PUT settings` body `organizationSettingsUpsertSchema` → `OrganizationSettingsView`. 409 on a version mismatch; refused in a read-only year.
- Service: `OrganizationSettingsService.get(scope)` and `.save(scope, input)`. When nothing is stored for the year, `get` prefills `feeders` with last year's feeder **names only** (counts 0, new uuids), from the organization's own settings of the previous year (spec §5.6). The save runs in `UnitOfWork`, then emits `DomainEvent.SCREEN_MUTATED` with route `/analyses/educational-organization`.
- [ ] **Step 1: Write the failing tests.**
  - `get returns the parsed defaults when nothing is stored (version 0, updatedAt null)`.
  - `get prefills last year's feeder names with zero counts when this year has no settings`.
  - `save with a stale version → CONFLICT` (Review Focus 4).
  - `save rejects toST + toL > expectedPass through the schema` (Review Focus 3).
  - `read-only scope → FORBIDDEN`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the service, the routes and the module registration.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(api): organization settings endpoints`

---

## Task 17: Compute, overrides and save + history

**Files:**
- Create: `organization.service.ts`, `organization-save.service.ts`
- Modify: `organization.controller.ts`
- Test: `organization.service.test.ts`, `organization-save.service.test.ts`

**Interfaces:**
- Routes:
  - `GET /` (`@AllowPreviousYear`), query `organizationQuerySchema` → `OrganizationResponse`. `run=false` gives readiness only, like the term analysis.
  - `PUT overrides` body `organizationOverrideInputSchema` → `OrganizationResponse`, recomputed with `run=true`.
  - `DELETE overrides`, query `{ station, kind, studentId?, rowKey? }` → `OrganizationResponse`.
  - `POST save` body `organizationSaveSchema` → `{ savedAt: string }`, status 201.
- `OrganizationService.compute(scope, station, shouldRun): Promise<{ response: OrganizationResponse; resolved: ResolvedRule[] }>`. It mirrors `TermAnalysisService.compute`:
  - read-only → the saved snapshot only, `PAST_YEAR_HISTORY_ONLY`;
  - `stale = snapshot.inputsVersion < repo.inputsVersion(station)`;
  - `history` and `diffWithPrevious` from the history rows;
  - `stationComparison`: on T1T2, the diff against the last saved T1 snapshot labelled `'الفصل الأول'`; otherwise null;
  - `handledLinks` from the casework repositories, like the term analysis.
  - `input` is the loaded `OrganizationInput` whenever `result` is set; otherwise null.
- `OrganizationSaveService.save(scope, station)` mirrors `TermAnalysisSaveService.save`:
  - throws CONFLICT when readiness blocks;
  - in one transaction: `saveSnapshot` (current + history) and `completions.upsertCompletion(tx, scope, AnalysisCode.EDUCATIONAL_ORGANIZATION, null)`. The reference-card step has no term **(call)**;
  - after the transaction: `cards.compute(scope)`, then emits `ANALYSIS_SAVED` and `SCREEN_MUTATED`.
- [ ] **Step 1: Write the failing tests.**
  - `run=false returns readiness and a null result`.
  - `a blocking readiness returns a null result even with run=true`.
  - `run=true returns calculateOrganization's result for the loaded input`.
  - `read-only year returns the saved snapshot, never recomputes, and save/overrides are refused` (Review Focus 5).
  - `stale is true when inputsVersion moved after the save`.
  - `T1T2 carries stationComparison against the saved T1; T1 carries null`.
  - `save writes the snapshot, the history row and the completion in one UnitOfWork, then refreshes the cards`.
  - `save with a blocking readiness → CONFLICT`.
  - `a re-run after save does not change the stored snapshot` (no write outside `save`).
  - `PUT overrides with MODIFIED and no value → 400`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** both services and the routes.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(api): organization compute, overrides and save with history`

---

## Task 18: Actions on findings and the Excel export

**Files:**
- Create: `organization-actions.service.ts`, `organization-export.service.ts`
- Modify: `organization.controller.ts`
- Test: `organization-actions.service.test.ts`

**Interfaces:**
- Routes: `POST groups`, `POST interviews`, `POST follow-ups`. Their bodies are the term analysis's shapes with `station` instead of `term`. Add `organizationGroupSchema`, `organizationInterviewSchema` and `organizationFollowUpSchema` to the shared schema file.
- `GET export.xlsx?station=` sends `organization-${station}.xlsx`.
- The actions service reads the **saved** snapshot's `resolved` rules and findings, and calls the casework services the same way `TermAnalysisActionsService` does, through `CaseworkModule` providers. It never imports term-analysis code.
- The export has three sheets: the organization table (spec §7.2 columns), the students, and the flows. It uses the same xlsx library as `term-analysis-export.service.ts`.
- [ ] **Step 1: Write the failing tests.**
  - `acceptGroup without a saved snapshot → CONFLICT («احفظ النتيجة أولا»)`.
  - `acceptGroup creates a guidance group with the rule's proposed students`.
  - `planInterview is idempotent on clientSubmissionId (201 then 200)`.
  - `createFollowUp returns the existing open one (200)`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** both services and the routes.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(api): organization finding actions and Excel export`

---

## Task 19: Documents — minutes and group request templates

**Files:**
- Create: `apps/api/src/typst/templates/organization-minutes.typ`, `organization-group-request.typ`
- Create: `organization-documents.service.ts`
- Modify: `organization.controller.ts`
- Modify: `apps/api/src/typst/typst.service.ts` (add both names to `DOCUMENT_TEMPLATES`)
- Test: `organization-documents.test.ts` (render pattern of `pre-orientation-minutes.test.ts`), `typst-templates-suite.test.ts` (add both)

**Interfaces:**
- Routes (`@AllowPreviousYear`):
  - `GET minutes/data?station=` → `{ minutes: OrganizationMinutesView }`. 409 when never saved.
  - `GET group-request/data?station=` → `{ request: GroupRequestView }`. 409 when never saved; 404 when the saved snapshot has no kept new group.
- The service builds the views with `buildOrganizationMinutes` / `buildGroupRequest` from the **last saved snapshot**, and `findEstablishmentMeta` for the wilaya and name.
- [ ] **Step 1: Write the failing tests** with `renderPdfText`:
  - the minutes print «محضر إجراء عملية التنظيم التربوي», a level row and its proposed new groups;
  - the request prints «مديرية التربية لولاية <wilaya>», «طلب فتح أفواج تربوية إضافية», the 1AM row with «1», and both signatures;
  - the request is never built from an unsaved run;
  - `group-request/data` gives 404 when nothing is kept.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** both templates (with `doc-theme.typ`/`oria.typ`, like `term-analysis-report.typ`), the service and the routes.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(api): organization minutes and group request documents`

---

## Task 20: Cards loader and seeded rules

**Files:**
- Modify: `apps/api/src/analyses/cards/analysis-cards.repository.ts` (`listOrganizationResults(executor, scope)` reads `organization_snapshots`)
- Modify: `apps/api/src/analyses/cards/analysis-cards.service.ts` (pass `organization` into `CardComputeInput`)
- Modify: `apps/api/src/db/seeds/analysis-rules.ts` (add `'EDUCATIONAL_ORGANIZATION'` to `SeedRuleDef['analysis']`, to the seeding loop, the diagnoses and the 8 rules of spec §6.7)
- Test: `apps/api/src/db/seeds/analysis-rules.test.ts` (create it if absent; a pure check of `DEFAULT_RULES` exported for the test)

**Interfaces:**
- The new `DIAGNOSES` keys use categories «التحصيل الدراسي» and «التنظيم التربوي». Their `titleAr` values are the spec §6.7 titles, verbatim:
  - `orgPromotionThreshold`: «على عتبة الانتقال»;
  - `orgLeaveRisk`: «خطر التسرب»;
  - `orgSecondRepeat`: «إعادة متكررة متوقعة»;
  - `orgLastRepeat`: «آخر فرصة للإعادة»;
  - `orgClassRepeatRate`: «نسبة إعادة مرتفعة في القسم»;
  - `orgGroupShortfall`: «عجز في الأفواج»;
  - `orgOvercrowding`: «اكتظاظ متوقع»;
  - `orgMissingGrades`: «نقص في النقاط».
- The 8 rules use exactly the spec §6.7 bounds and `proposeGroup` values. LEVEL/STREAM rules are seeded once per target.
- [ ] **Step 1: Write the failing tests.**
  - `every EDUCATIONAL_ORGANIZATION default rule passes analysisRuleInputSchema`.
  - `there are 8 rule definitions (10 rows with LEVEL+STREAM duplicates) and the right proposeGroup flags`.
  - `cards service passes saved organization snapshots by station`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the loader, the service wiring and the seed entries.
- [ ] **Step 4: Verify.** Run `pnpm db:seed` on a fresh database. Expected: the rules are created once, and a second run creates nothing. Then the api DoD: green.
- [ ] **Step 5: Commit.** `feat(api): organization card snapshots and default rules`

---

## Task 21: Move the generic analysis UI to `components/analyses/` (behavior-preserving)

**Files:**
- Create: `apps/web/src/components/analyses/SegmentedSwitch.tsx` (from `TermSwitch`)
- Create: `apps/web/src/components/analyses/AnalysisReadinessBanner.tsx` (from `TermReadinessBanner`, generic over the code type)
- Create: `apps/web/src/components/analyses/SnapshotHistoryModalButton.tsx` (generic over the summary row and the diff renderer)
- Create: `apps/web/src/components/analyses/AnalysisTabs.tsx` (the tab strip markup from `page.tsx`)
- Create: `apps/web/src/components/analyses/DiagnosesPanel.tsx`. Its prop `result` becomes `Pick<{ findings: Finding[]; byDiagnosis: DiagnosisGroup[]; proposedGroups: ProposedGroup[] }, 'findings' | 'byDiagnosis' | 'proposedGroups'>`.
- Modify: `apps/web/src/app/(app)/analyses/term-analysis/page.tsx` and its components (import from the new place, and delete the moved originals)
- Test: `apps/web/src/app/(app)/analyses/term-analysis/term-analysis.test.tsx` (must stay green unchanged), plus a small `components/analyses/SegmentedSwitch.test.tsx`

**Interfaces:**
- Produces:
  - `SegmentedSwitch<T extends string>({ value, options: ReadonlyArray<{ key: T; label: string }>, onChange, ariaLabel })`
  - `AnalysisReadinessBanner<C extends string>({ items, problemAr, okAr })`
  - `SnapshotHistoryModalButton<S>({ history, renderRow, diffNode })`
  - `AnalysisTabs<K extends string>({ tabs, value, onChange, ariaLabel, children })`
  - `DiagnosesPanel`, with the props unchanged except `result`.
- [ ] **Step 1: Write** `SegmentedSwitch.test.tsx`: `aria-pressed` follows the value, and a click calls `onChange` with the key.
- [ ] **Step 2: Move** the components, migrate the term analysis imports, and grep that the old paths have zero references.
- [ ] **Step 3: Verify.** Run the web DoD. Expected: green, and `term-analysis.test.tsx` passes **with no edit to its assertions**.
- [ ] **Step 4: Commit.** `refactor(web): move generic analysis UI to components/analyses`

---

## Task 22: Web service and hook

**Files:**
- Create: `apps/web/src/services/educational-organization.service.ts`
- Create: `apps/web/src/app/(app)/analyses/educational-organization/use-educational-organization.ts`
- Test: `apps/web/src/services/educational-organization.service.test.ts`

**Interfaces:**
- Produces: `educationalOrganizationService = { get(station, run = false), getSettings(), saveSettings(input), putOverride(input), deleteOverride(params), save(station), acceptGroup(station, ruleId), planInterview(input), createFollowUp(input), exportXlsx(station): Promise<Blob> }`. Each one uses `apiFetch`, with the paths of Tasks 16–19.
- Hook: `useEducationalOrganization(station)` returns `{ data, loading, running, error, busy, message, dismissMessage, analyze, save, saveSettings, putOverride, deleteOverride, acceptGroup, planInterview, createFollowUp, exportExcel }`. It has the same semantics as `useTermAnalysis`:
  - it loads with `run=false` on mount and on a station change;
  - `analyze` uses `run=true`;
  - after `save`, it reloads with the last run state.
  - `saveSettings` on 409 reloads the settings and sets `message` to «تغيّرت الإعدادات في نافذة أخرى — تم تحميل آخر نسخة» (Review Focus 4).
- [ ] **Step 1: Write the failing tests** (mock `apiFetch`):
  - paths and methods per function;
  - `exportXlsx` hits `/api/analyses/educational-organization/export.xlsx?station=T1`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the service and the hook.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(web): educational organization service and hook`

---

## Task 23: Page shell — header, toolbar, readiness, summary

**Files:**
- Create: `apps/web/src/app/(app)/analyses/educational-organization/page.tsx`
- Create: `components/SummaryTiles.tsx`, `components/OverviewCard.tsx`, `components/StationComparisonCard.tsx` (same folder)
- Modify: `apps/web/src/app/(app)/analyses/page.tsx` (the «التنظيم التربوي» entry: `href: '/analyses/educational-organization'`, `available: true`)
- Test: `apps/web/src/app/(app)/analyses/educational-organization/educational-organization.test.tsx`

**Interfaces:**
- Consumes: the hook (Task 22), the generic UI (Task 21), and the labels (Tasks 8–9). The fixtures come from `organizationFixtureMiddle()` run through `calculateOrganization`, so the mocks have the contract shape.
- The page follows spec §7.1 exactly:
  - breadcrumbs `[{ label: 'التحليلات', href: '/analyses' }, { label: 'التنظيم التربوي' }]`;
  - subtitle «تقدير تعداد السنة القادمة وعدد الأفواج لكل مستوى وشعبة، مع سبب كل رقم.»;
  - header actions in the order of the §7.1 table, with their show conditions;
  - toolbar: `SegmentedSwitch` with the options «الفصل الأول» / «الفصلان الأول والثاني» kept in `?station=`, the level select, the «نطاق العرض» badge, and the run button with its three labels;
  - then the stale notice, the readiness banner, the empty state (exact copy from §7.1 item 5), the skeletons, the tiles, the overview and the comparison.
- [ ] **Step 1: Write the failing tests** (model: `term-analysis.test.tsx`):
  - `shows readiness before running; the run button triggers run=true only on click`.
  - `a blocking readiness disables run and save and shows «إصلاح» links`.
  - `print and request buttons are hidden until saved; request hidden when the saved snapshot has no kept new group` (spec §9 UI).
  - `switching station writes ?station=T1T2 without auto-running; the comparison card shows on T1T2 only`.
  - `the level filter changes the tiles and shows «نطاق العرض»`.
  - `stale notice «تغيّرت المعطيات بعد آخر حفظ — احفظ النتيجة من جديد» shows when saved.stale`.
  - `past year: no save, no run, the saved copy only` (Review Focus 5).
  - `the analyses hub links to /analyses/educational-organization`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the page, the three components and the hub entry.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(web): educational organization page shell`

---

## Task 24: Settings card and «ماذا لو»

**Files:**
- Create: `apps/web/src/app/(app)/analyses/educational-organization/components/OrganizationSettingsCard.tsx`
- Create: `components/settings/GeneralSection.tsx`, `RulesSection.tsx`, `GroupsSection.tsx`, `FeedersSection.tsx`, `MovementsSection.tsx`, `FlowsSection.tsx`
- Test: `components/OrganizationSettingsCard.test.tsx`

**Interfaces:**
- Consumes: `response.settings`, `response.rows`, `response.defaults`, `saveSettings`.
- Behaviour (spec §5):
  - the shape of `PreOrientationSettingsForm` (collapsible card, `NumberField` with label + unit, one «حفظ الإعدادات»);
  - defaults in grey with a `VALUE_SOURCE_AR` badge; typed values get «يدوي» and «رجوع للافتراضي», which sets the field to `null`;
  - a counter per section header;
  - «تطبيق على كل صفوف المستوى» in the rules section;
  - the feeders table varies by school type;
  - the flows matrix (secondary only) has the live «المجموع 100٪ ✓ / 95٪ ✗» indicator and disables closed targets;
  - collapsed when readiness has no settings gap; opened and scrolled to the section named by `?settings=`;
  - disabled in a read-only year.
- «ماذا لو»: a toolbar toggle. While it is on, edits are not saved; the page recomputes with `calculateOrganization(response-derived input with the edited settings)` in the browser and passes `previous` to the organization table for the «الفرق» column. «اعتماد في الإعدادات» saves, then runs. It uses `response.input` (Task 2; filled by Task 17 whenever `result` is set) **(call)**.
- «فتح شعبة/تخصص السنة القادمة» (rows section) adds a row key to `extraRows` from the allowed level × stream/specialty catalogue.
- [ ] **Step 1: Write the failing tests.**
  - `a default shows grey with «من الأقسام»; typing marks «يدوي»; «رجوع للافتراضي» sends null`.
  - `flows indicator shows «95٪ ✗» until the source totals 100`.
  - `a feeder row with toST + toL > expectedPass shows the field error and does not submit`.
  - `?settings=flows opens the card on the flows section`.
  - `«فتح شعبة/تخصص السنة القادمة» adds the row key to extraRows and the row appears with no current groups`.
  - `what-if: changing max per group to 38 shows a «الفرق» column without calling saveSettings; «اعتماد في الإعدادات» calls saveSettings then analyze`.
  - `409 on save shows the reload message` (Review Focus 4).
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the card, its six sections and the «ماذا لو» toggle.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(web): organization settings card and what-if`

---

## Task 25: Tabs — organization table, new groups, classes, students, flows, diagnoses

**Files:**
- Create: `components/OrganizationTable.tsx`, `components/RowWhyPanel.tsx`, `components/NewGroupsTab.tsx`, `components/ClassesTab.tsx`, `components/StudentsTab.tsx`, `components/FlowsTab.tsx` (same folder)
- Modify: `page.tsx` (`AnalysisTabs` with the six tabs of spec §7.1, `?tab=`, icons `Building2`, `SquarePlus`, `School`, `Users`, `GitFork`, `Stethoscope`)
- Test: `components/OrganizationTable.test.tsx`, `components/NewGroupsTab.test.tsx`, and additions to `educational-organization.test.tsx`

**Interfaces:**
- `OrganizationTable({ result, previous?: OrganizationResult, levelFilter, onOpenRow })`:
  - the columns and Arabic headers of spec §7.2, with a level heading row carrying the totals;
  - sub-tabs «المستويات» / «الشعب والتخصصات» (secondary);
  - the red/amber/green dots legend; «يدوي» marks overridden cells; a «الفرق» column when `previous` is set.
- `RowWhyPanel`: a side panel with `whyAr` and `shortfallWhyAr`, the students behind the row, and a cell override form (headcount / groups, mandatory reason) → `putOverride`.
- `NewGroupsTab`: one line per row with `proposedNew > 0`, with the decision قبول / تعديل / رفض. Modify and reject require a reason; they call `putOverride(GROUP_REQUEST)`, and «قبول» deletes the override. The empty state is «الأفواج المعتمدة كافية».
- `ClassesTab`: a click calls `onSelectClass` → the students tab filtered, as in the term analysis.
- `StudentsTab`:
  - search «ابحث عن تلميذ أو قسم»;
  - status filter;
  - columns: average, age, repeats, status (`PROMOTION_STATUS_AR`) and why;
  - row menu → status override with a reason.
- `FlowsTab`: per source, the passers and the split (count, %, source badge).
- The diagnoses tab uses the moved `DiagnosesPanel` with `canAct = Boolean(saved) && !historyOnly`.
- [ ] **Step 1: Write the failing tests.**
  - `the 1AM shortfall row is red, and its panel shows the exact shortfall why line from Task 9`.
  - `a level heading shows totals equal to its rows`.
  - `reject without a reason is refused; with a reason it calls putOverride GROUP_REQUEST REJECTED`.
  - `a class click opens the students tab filtered on it`.
  - `a status override from the students tab calls putOverride STUDENT_STATUS`.
  - `the flows tab is absent in middle school`.
  - `diagnoses actions need a saved result («احفظ النتيجة أولا»)`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the six components and the tab wiring.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(web): organization result tabs`

---

## Task 26: Card renderer, document links, Excel

**Files:**
- Modify: `apps/web/src/components/analyses/cards/part-renderers.tsx` (`renderOrganizationPart`, registered under `EDUCATIONAL_ORGANIZATION`)
- Modify: `page.tsx` (header links: `studioUrl('organization-minutes', '/analyses/educational-organization/minutes/data?station=…', 'محضر التنظيم التربوي (<STATION_SHORT_AR>)', '/analyses/educational-organization?station=…')` and `studioUrl('organization-group-request', '/analyses/educational-organization/group-request/data?station=…', 'طلب فتح أفواج جديدة (<STATION_SHORT_AR>)', …)`; the Excel button → `exportXlsx` + `downloadBlob`)
- Test: `apps/web/src/components/analyses/cards/part-renderers.test.tsx` (add cases), additions to `educational-organization.test.tsx`

- [ ] **Step 1: Write the failing tests.**
  - The renderer shows the student status and why line, and level groups with the new groups.
  - Malformed data gives the empty message and no throw.
  - The print and request links have the exact `studioUrl` targets.
  - Excel downloads `organization-T1.xlsx`.
- [ ] **Step 2: Run** the tests. Expected: FAIL.
- [ ] **Step 3: Implement** the renderer, the two studio links and the Excel button.
- [ ] **Step 4: Run** the tests. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(web): organization card part renderer and documents`

---

## Task 27: Definition of Done

- [ ] **Step 1: Run DoD for all three packages.** `pnpm --filter @oriachad/shared build`, then the DoD for shared, api and web. Expected: all exit 0, with counts ≥ the Task 0 baseline.
- [ ] **Step 2: Check the independence.**
  - `grep -rnE "pre-orientation|progressive|term-analysis|past-schooling|/orientation/" packages/shared/src/domain/educational-organization apps/api/src/analyses/educational-organization "apps/web/src/app/(app)/analyses/educational-organization"`. Expected: no import lines.
  - The ESLint block from Task 11 passes.
- [ ] **Step 3: Run in the app.** Start the dev servers via `.claude/launch.json` and open `/analyses/educational-organization` with a seeded middle-school adviser. Then:
  - readiness → settings → run;
  - a shortfall row → save;
  - the minutes and the request open in the documents studio;
  - the student card shows the organization part.

  Take a screenshot as proof.
- [ ] **Step 4: Report.** List what changed, the command outputs, what was not verified, the deferred feeder Excel import (spec §5.6 is a **(call)**, so it is not built here), and the calls marked **(call)** in this plan:
  - the exam-rate split;
  - unknown students with no observed share → repeat;
  - `maxAge` with no default;
  - completion with a null term;
  - `input` in the response for what-if.
