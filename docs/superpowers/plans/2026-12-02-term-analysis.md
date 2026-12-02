# Term Analysis (TERM_ANALYSIS) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give advisers a live term-results analysis (T1, T2, T3, annual) with readiness checks, statistics from school to student, explained diagnoses, a saved dated copy, and actions (group, interview) — replacing the old TCE003/TCE004 scripts.

**Architecture:** A pure `calculateTermAnalysis(input, rules, options)` in `packages/shared/src/domain/term-analysis/` does all the math and rule evaluation; an API feature module `apps/api/src/analyses/term-analysis/` loads data in a few batched queries, calls it, and saves copies; a page `apps/web/src/app/(app)/analyses/term-analysis/` shows readiness → summary → details. It mirrors the existing past-schooling module (same rule engine, findings, group/interview actions, completions).

**Tech Stack:** TypeScript, Zod, Vitest; NestJS 10 + Drizzle (Postgres / PGlite in tests); Next.js App Router + React + Tailwind (RTL).

**Spec:** [`docs/analyses/term-analysis-scenario.md`](../../analyses/term-analysis-scenario.md) (sections 4–9 and the decisions D1–D4, D7–D9 at its end). Also binding: [`AGENTS.md`](../../../AGENTS.md), [`docs/analyses/adding-an-analysis.md`](../../analyses/adding-an-analysis.md), `.claude/skills/clean-code-{backend,frontend}/SKILL.md`.

## Global Constraints

- A missing or absent mark or average is **never counted as 0**: it is left out and counted apart (spec §5).
- Term average per student = `resolveTermAverage(stored, weightedTermAverage(curriculum, marks))` from `packages/shared/src/domain/term-average.ts` (D1).
- Annual average = **always (T1 + T2 + T3) / 3** of the three resolved term averages; null if any is null; an imported «المعدل السنوي» is ignored (D3). Annual subject mark = mean of the three term marks, null unless all three exist.
- Pass = average ≥ 10. The below-10 group is labelled **«أقل من 10»** (D2); «المستدركون» is not used anywhere.
- Bands = `GRADE_BANDS` keys from `packages/shared/src/schemas/analysis-cards.ts`, but intervals are **`[min, max[`** with 20 in the top band (D4). Do **not** use `bandOf` (it puts 10 in `lt_10`).
- Ranks are competition ranks (1, 2, 2, 4), only among students/classes/subjects with a value.
- Previous term: T2 → T1, T3 → T2; T1 and ANNUAL have none (progress = null).
- One rule set for all terms, evaluated on the selected term's values (D7). Metrics: `GENERAL_AVERAGE` (labelled «معدل الفصل» in this analysis), `SUBJECT_AVERAGE`, `PROGRESS`, `PASS_RATE` (D8; pass rate refused on STUDENT rules). Optional `levelCodes` per rule, empty = every level (D9).
- Mismatch tolerance between official and computed average: `AVERAGE_MISMATCH_TOLERANCE` (0.05).
- Saved copies: **latest per (adviser, year, term)** — D5 is not decided; history is a later additive migration.
- Past years are history only: no calculation, only the saved copy (spec §4.7).
- Every query is owner-scoped; controllers delegate to one service method; multi-row writes in one Unit of Work (backend skill §3, §5, §7). `apiFetch` only in `apps/web/src/services/**` (frontend skill).
- Definition of Done per package touched (AGENTS.md §3); rebuild shared (`pnpm --filter @oriachad/shared build`) before checking api/web. No new suppressions, no `as any`, no skipped tests.
- Known pre-existing failures to ignore (counts must not grow): shared 6 (`dev-todos`, `help-keys`), api 14 (`dev-todos.service`, `dashboard`, `help`) + 4 typecheck errors in `typst-templates-suite.test.ts`, web 1 (`transition-all` audit).

## Review Focus

1. **A class with no curriculum rows** (seed missing for a level/stream): computed average must be null, an imported official average still used — test in Task 3.
2. **A term with averages but no subject marks** (sheet with only «معدل الفصل»): class/school stats come from the averages; subject stats are empty, not NaN — test in Task 3.
3. **A student without a value for the term** (leaver 140 in T2, or no sheet row): excluded from every denominator and listed in `excluded.noAverage`, never 0 — golden test in Task 3.
4. **Ties** (4AM1 T1 has two students at 12.2609): both get the same rank and the next rank skips — golden test in Task 3.
5. **Rules that cannot be evaluated** (`PROGRESS` in T1/annual, `PASS_RATE` on a class with no averages): condition unknown → no finding, no crash — test in Task 4.

---

## File Structure

| File | Responsibility |
|---|---|
| `packages/shared/src/domain/conditions.ts` *(done)* | Metric union incl. `PROGRESS`, `PASS_RATE`; per-metric bound ranges; labels |
| `packages/shared/src/domain/findings.ts` *(done)* | `RuleTarget`, `ResolvedRule` (+`levelCodes`), `Finding`, `DiagnosisGroup`, `ProposedGroup`, `whyLine`, `groupFindingsByDiagnosis` |
| `packages/shared/src/domain/term-analysis/stats.ts` | `termBandOf`, `bandCounts`, `competitionRanks`, `mean` |
| `packages/shared/src/domain/term-analysis/types.ts` | Input/result/options types |
| `packages/shared/src/domain/term-analysis/calculate.ts` | `calculateTermAnalysis` (statistics + rules) |
| `packages/shared/src/domain/term-analysis/rules.ts` | Metric values per target + rule evaluation → findings |
| `packages/shared/src/domain/term-analysis/readiness.ts` | `termAnalysisReadiness`, `TERM_READINESS_AR` |
| `packages/shared/src/schemas/term-analysis.ts` | Request schemas + `TermAnalysisResponse` |
| `packages/fixtures/src/term-analysis.golden.test.ts` | Golden tests on the fixture school |
| `apps/api/src/db/schema/analyses.ts` + migration | `analysis_rules.level_codes`, `term_analysis_snapshots` |
| `apps/api/src/analyses/term-analysis/term-analysis.{repository,service,controller}.ts` | Load, compute, save, actions |
| `apps/web/src/services/analyses.service.ts` | `termAnalysis*` functions |
| `apps/web/src/app/(app)/analyses/term-analysis/page.tsx` + components | Readiness → summary → details |
| `apps/web/src/app/(admin)/admin/diagnoses/[id]/rules/components/RuleFormDialog.tsx`, `apps/web/src/components/analyses/ConditionEditor.tsx` | Level filter + new metrics in the admin rule form |

---

### Task 1: New metrics and shared findings module — ALREADY IN THE WORKING TREE

**Files:** `packages/shared/src/domain/conditions.ts`, `packages/shared/src/domain/findings.ts`, `packages/shared/src/domain/past-schooling/calculate.ts` (now imports from findings and re-exports `Finding`, `ResolvedRule`, `RuleTarget`), `packages/shared/src/schemas/analysis-rules.ts` (`METRIC_NOT_ALLOWED` refinement), `packages/shared/src/index.ts`.

**Interfaces (produced):**
- `type Metric = {kind:'SUBJECT_AVERAGE';subject} | {kind:'GENERAL_AVERAGE'} | {kind:'PROGRESS';subject?} | {kind:'PASS_RATE';subject?}`
- `interface MetricValues { subjects; general; progress?: {general; subjects}; passRate?: {general; subjects} }`
- `METRIC_BOUND_RANGE`, `TERM_ONLY_METRICS`, `formatMetricValue(metric, value)`, `metricNameAr(metric, names, { generalAr? })`, `formatCondition/formatRule(…, opts)`
- `whyLine(rule, values, names, opts)`, `groupFindingsByDiagnosis(findings): DiagnosisGroup[]`, `ResolvedRule.levelCodes?: string[]`

- [ ] **Step 1: Add the missing tests to `packages/shared/src/domain/conditions.test.ts`**

```ts
it('PROGRESS and PASS_RATE read their own values; absent = unknown', () => {
  const v: MetricValues = { subjects: {}, general: 12, progress: { general: -2.5, subjects: { MATH: 1 } }, passRate: { general: 40, subjects: {} } };
  expect(evaluateCondition({ metric: { kind: 'PROGRESS' }, max: { value: -2, inclusive: true } }, v)).toBe(true);
  expect(evaluateCondition({ metric: { kind: 'PROGRESS', subject: 'MATH' }, min: { value: 0, inclusive: false } }, v)).toBe(true);
  expect(evaluateCondition({ metric: { kind: 'PASS_RATE' }, max: { value: 50, inclusive: false } }, v)).toBe(true);
  expect(evaluateCondition({ metric: { kind: 'PROGRESS' }, max: { value: -2, inclusive: true } }, { subjects: {}, general: 12 })).toBeNull();
});
it('bounds are checked against each metric range', () => {
  expect(conditionSchema.safeParse({ metric: { kind: 'PROGRESS' }, max: { value: -3, inclusive: true } }).success).toBe(true);
  expect(conditionSchema.safeParse({ metric: { kind: 'PASS_RATE' }, max: { value: 60, inclusive: false } }).success).toBe(true);
  expect(conditionSchema.safeParse({ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 21, inclusive: false } }).success).toBe(false);
});
it('labels and formats the new metrics', () => {
  expect(formatCondition({ metric: { kind: 'PASS_RATE' }, max: { value: 50, inclusive: false } }, {})).toBe('نسبة النجاح < 50%');
  expect(formatCondition({ metric: { kind: 'GENERAL_AVERAGE' }, max: { value: 10, inclusive: false } }, {}, { generalAr: 'معدل الفصل' })).toBe('معدل الفصل < 10');
  expect(formatMetricValue({ kind: 'PROGRESS' }, -2)).toBe('-2.00');
});
```

And to `packages/shared/src/schemas/analysis-rules.test.ts` (create): `PROGRESS` in a `PAST_SCHOOLING` rule and `PASS_RATE` in a `STUDENT` rule fail with message `METRIC_NOT_ALLOWED`; `PASS_RATE` in a `TERM_ANALYSIS` `CLASS` rule passes.

- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared exec vitest run src/domain src/schemas` — Expected: only the 4 pre-existing `dev-todos` failures; past-schooling and analysis-cards tests pass unchanged.
- [ ] **Step 3: Commit** `feat(shared): progress and pass-rate rule metrics, shared findings module` (stage only the files listed above + tests; leave unrelated uncommitted work alone).

---

### Task 2: Statistics helpers and term-analysis types

**Files:**
- Create: `packages/shared/src/domain/term-analysis/stats.ts`, `packages/shared/src/domain/term-analysis/types.ts`
- Test: `packages/shared/src/domain/term-analysis/stats.test.ts`

**Interfaces (produced):**
- `termBandOf(value: number): BandKey` — `[min, max[`, 20 → `'18_20'`
- `bandCounts(values: number[]): Record<BandKey, { count: number; pct: number }>` — pct sums to 100 (or all 0 when empty)
- `competitionRanks<K>(items: Array<{ key: K; value: number | null }>): Map<K, number>` — descending, ties share, null not ranked
- `mean(values: number[]): number | null`
- Types in `types.ts`:

```ts
export type TermKey = 'T1' | 'T2' | 'T3' | 'ANNUAL';
export interface TermAnalysisInput {
  term: TermKey;
  subjectNamesAr: Record<string, string>;
  classes: Array<{ id: number; code: string; levelCode: string; streamCode: string | null }>;
  /** Key `${levelCode}|${streamCode ?? ''}` → subjects with coefficients. */
  curriculum: Record<string, Array<{ code: string; coefficient: number }>>;
  students: Array<{
    id: number; nameAr: string; classId: number; sex: 'M' | 'F'; repeating: boolean;
    marks: Partial<Record<'T1' | 'T2' | 'T3', Record<string, number | null>>>;
    storedAverages: Partial<Record<'T1' | 'T2' | 'T3', StoredTermAverage>>;
  }>;
  professorClasses: Array<{ professorId: number; nameAr: string; subjectCode: string; classIds: number[] }>;
}
export interface TermAnalysisOptions { progressThreshold: number } // default 2
export type BandCounts = Record<BandKey, { count: number; pct: number }>;
export interface GroupStats {
  headcount: number; withAverage: number; average: number | null; highest: number | null; lowest: number | null;
  passCount: number; passRate: number | null; below10Count: number; repeaters: number; bands: BandCounts;
  previousAverage: number | null; progress: number | null;
}
export interface SubjectStats {
  subjectCode: string; nameAr: string; levelCode: string | null; // null = school-wide
  count: number; mean: number | null; passRate: number | null; bands: BandCounts;
  rankInLevel: number | null; previousMean: number | null; progress: number | null;
}
export interface StudentLine {
  studentId: number; nameAr: string; classId: number;
  average: number | null; source: TermAverageSource | null; complete: boolean; computed: number | null; mismatch: boolean;
  previousAverage: number | null; progress: number | null;
  ranks: { class: number | null; level: number | null; stream: number | null; school: number | null };
  marks: Array<{ subjectCode: string; mark: number | null; previous: number | null; delta: number | null }>;
}
export interface StudentDelta { studentId: number; nameAr: string; classId: number; previous: number; current: number; delta: number }
export interface TermAnalysisResult {
  term: TermKey;
  establishment: GroupStats & { byGender: Record<'M' | 'F', GroupStats> };
  levels: Array<GroupStats & { levelCode: string }>;
  streams: Array<GroupStats & { levelCode: string; streamCode: string; rankInLevel: number | null }>;
  classes: Array<GroupStats & { classId: number; code: string; levelCode: string; rankInLevel: number | null }>;
  subjects: SubjectStats[];
  students: StudentLine[];
  progress: { declined: StudentDelta[]; improved: StudentDelta[] } | null; // null in T1 / ANNUAL
  mismatches: Array<{ studentId: number; nameAr: string; official: number; computed: number }>;
  excluded: { noAverage: number[]; incompleteAverage: number[] };
  findings: Finding[]; byDiagnosis: DiagnosisGroup[]; proposedGroups: ProposedGroup[];
}
```

- [ ] **Step 1: Write failing tests** in `stats.test.ts`:
  - `termBandOf(10)` → `'10_12'`; `termBandOf(9.99)` → `'lt_10'`; `termBandOf(12)` → `'12_14'`; `termBandOf(20)` → `'18_20'`; `termBandOf(0)` → `'lt_10'`.
  - `bandCounts([9, 10, 12, 20])`: `lt_10`, `10_12`, `12_14`, `18_20` each `{count:1,pct:25}`; `bandCounts([])` all `{0,0}`.
  - `competitionRanks([{key:'a',value:12},{key:'b',value:14},{key:'c',value:12},{key:'d',value:10},{key:'e',value:null}])` → b 1, a 2, c 2, d 4, `e` absent.
  - `mean([])` → `null`; `mean([10, 13])` → `11.5`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared exec vitest run src/domain/term-analysis/stats.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `stats.ts` and `types.ts` with the signatures above.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(shared): term-analysis statistics helpers and types`.

---

### Task 3: `calculateTermAnalysis` — statistics

**Files:**
- Create: `packages/shared/src/domain/term-analysis/calculate.ts`; export the folder's modules from `packages/shared/src/index.ts`
- Test: `packages/shared/src/domain/term-analysis/calculate.test.ts`, `packages/fixtures/src/term-analysis.golden.test.ts`

**Interfaces:**
- Consumes: Task 2 helpers/types; `weightedTermAverage`, `resolveTermAverage`, `isAverageMismatch` (term-average.ts).
- Produces: `calculateTermAnalysis(input: TermAnalysisInput, rules: ResolvedRule[], options?: Partial<TermAnalysisOptions>): TermAnalysisResult`. In this task `rules` is accepted and `findings`/`byDiagnosis`/`proposedGroups` are `[]`; Task 4 fills them.

Rules for the body (from Global Constraints): per student value for `term` (T1–T3 resolved; ANNUAL per D3); `previous` per the term map; group stats over students with a value; `repeaters` counts headcount (all students of the group); stream groups only for classes with `streamCode`; `subjects` = one entry per (subject, level) for the level's curriculum, plus one school-wide entry per subject (`levelCode: null`, no rank); subject `passRate` = % marks ≥ 10; `progress` lists use `|delta| ≥ options.progressThreshold` (declined: delta ≤ −threshold, sorted most negative first; improved: delta ≥ threshold).

- [ ] **Step 1: Write failing unit tests** in `calculate.test.ts` with a hand-built 1-level, 2-class input (subjects MATH coef 4, AR coef 5):
  - `'a student with no value is excluded, never 0'`: class average = mean of the others; `excluded.noAverage` contains the id; `withAverage` = headcount − 1.
  - `'the official average wins and a gap above 0.05 is a mismatch'`: stored `{value: 15, source:'IMPORTED'}` vs computed 11 → `students[i].average === 15`, `mismatches` has `{official:15, computed:11}`.
  - `'an incomplete computed average is not used'`: one subject missing, nothing stored → `average === null`, id in `excluded.incompleteAverage`.
  - `'a class with no curriculum still uses stored averages'` (Review Focus 1).
  - `'averages without marks give class stats and empty subject stats'` (Review Focus 2): stored averages 12 and 14, no marks → class `average === 13`, `passCount === 2`; `subjects.every(s => s.mean === null && s.count === 0 && s.passRate === null)`.
  - `'below 10 and pass are complementary'`: averages 9.99 and 10 → `passCount 1`, `below10Count 1`, bands `lt_10` 1 and `10_12` 1.
  - `'ANNUAL is the mean of three terms and null if one is missing'`.
  - `'T1 and ANNUAL have no progress'`: `result.progress === null`, every `students[].progress === null`.
  - `'T2 progress lists use the threshold'`: deltas −2.5, −1, +2 with threshold 2 → declined `[−2.5]`, improved `[+2]`.
- [ ] **Step 2: Write golden tests** in `packages/fixtures/src/term-analysis.golden.test.ts` (build `TermAnalysisInput` from `goldenSchool`: curriculum key `'4AM|'`/`'3AM|'` → `goldenSchool.subjects`; no stored averages):
  - T1: student 120 has `average === null` and is in `excluded.incompleteAverage` (missing MATH T1); `establishment.withAverage === 59`; `establishment.average` ≈ `11.9934` (4 dp); class 4AM1 `withAverage 14`, average ≈ `12.0186`; `below10Count === 0`; band pcts of every group sum to 100 (±0.01).
  - T1 ties (Review Focus 4): in 4AM1 the two students at ≈ 12.2609 share a class rank and the next rank skips one.
  - T2: student 140 (leaver) in `excluded.noAverage` (Review Focus 3); student 120 average ≈ `11.9565`; student 121 progress ≈ `+0.4783`.
  - ANNUAL: student 121 average ≈ `12.3623`; student 140 `null`.
  - School-wide MATH T1: `count 59`, `mean` ≈ `12.1017`, `passRate` ≈ `71.19`.
- [ ] **Step 3: Run** `pnpm --filter @oriachad/shared exec vitest run src/domain/term-analysis` and `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/fixtures test` — Expected: FAIL.
- [ ] **Step 4: Implement** `calculateTermAnalysis` (statistics only). Keep each helper ≤ 40 lines: `studentValues()`, `groupStats()`, `subjectStats()`, `progressLists()`.
- [ ] **Step 5: Run** both commands — Expected: PASS.
- [ ] **Step 6: Commit** `feat(shared): term-analysis statistics (T1–T3, annual) with golden tests`.

---

### Task 4: Rule evaluation in the term analysis

**Files:**
- Create: `packages/shared/src/domain/term-analysis/rules.ts`
- Modify: `packages/shared/src/domain/term-analysis/calculate.ts` (call it, fill `findings`, `byDiagnosis`, `proposedGroups`)
- Test: `packages/shared/src/domain/term-analysis/rules.test.ts`

**Interfaces:**
- Produces: `evaluateTermRules(ctx: TermRuleContext, rules: ResolvedRule[], names: Record<string,string>): { findings: Finding[]; proposedGroups: ProposedGroup[] }` where `TermRuleContext` carries the per-student values and groups computed in Task 3 (define it in `rules.ts`; `calculate.ts` builds it).
- Metric values per target exactly as the spec table "What each kind of rule can test": STUDENT → `general` = term average, `subjects` = term marks, `progress` = deltas, no `passRate`; CLASS/LEVEL/STREAM → means, `progress.general` = mean of deltas over students with both values, `passRate` = %; SUBJECT → school-wide per subject named in the rule (like past schooling); PROFESSOR → students of `professorClasses.classIds`, only conditions on its own `subjectCode`.
- `whyLine(…, { generalAr: 'معدل الفصل' })`. One proposed group per STUDENT rule with `proposeGroup`. `rule.levelCodes` non-empty → only students/groups of those levels (SUBJECT target: students of those levels).

- [ ] **Step 1: Write failing tests:**
  - `'a student rule on the term average and a subject explains itself'`: rule «معدل الفصل < 10» AND «الرياضيات < 8» on a student with 8.4 / 6 → one finding, `whyAr === 'معدل الفصل 8.40 ✓ (معدل الفصل < 10) و الرياضيات 6.00 ✓ (الرياضيات < 8)'`.
  - `'a class pass-rate rule'`: class with 1 of 4 at ≥ 10, rule `PASS_RATE < 50` → finding on CLASS with value 25.
  - `'progress rule in T2 matches a drop; in T1 it is unknown'` (Review Focus 5).
  - `'pass rate on a class with no averages is unknown, no finding'` (Review Focus 5).
  - `'levelCodes limits the rule'`: rule with `levelCodes: ['4AM']` never produces a finding on a 3AM student.
  - `'two group rules give two groups'`: two STUDENT rules with `proposeGroup` matching overlapping students → two `proposedGroups` with their own `ruleId`.
  - `'a professor rule uses only their classes and subject'`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared exec vitest run src/domain/term-analysis/rules.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `rules.ts`; wire into `calculateTermAnalysis`; `byDiagnosis = groupFindingsByDiagnosis(findings)`.
- [ ] **Step 4: Run** the term-analysis tests and the fixtures tests — Expected: PASS.
- [ ] **Step 5: Commit** `feat(shared): term-analysis diagnosis rules with progress, pass rate and level scope`.

---

### Task 5: Readiness and API contract types

**Files:**
- Create: `packages/shared/src/domain/term-analysis/readiness.ts`, `packages/shared/src/schemas/term-analysis.ts`
- Test: `packages/shared/src/domain/term-analysis/readiness.test.ts`

**Interfaces (produced):**

```ts
export type TermReadinessCode =
  | 'NO_ENROLLMENTS' | 'NO_TERM_GRADES' | 'INCOMPLETE_CLASSES' | 'STUDENTS_WITHOUT_AVERAGE'
  | 'TERM_NOT_LOCKED' | 'NO_RULES' | 'NO_PREVIOUS_TERM' | 'ANNUAL_NEEDS_ALL_TERMS'
  | 'AVERAGE_MISMATCH' | 'PAST_YEAR_HISTORY_ONLY';
export interface TermReadinessItem { code: TermReadinessCode; level: 'BLOCKING' | 'WARNING' | 'OK'; count?: number; detailAr?: string[]; fixHref?: string }
export interface TermAnalysisCounts {
  term: TermKey; enrolled: number; studentsWithTermData: number;
  incompleteClasses: Array<{ classCode: string; missingSubjectsAr: string[] }>;
  studentsWithoutAverage: number; termLocked: boolean; rules: number;
  studentsWithPreviousTermData: number; termsWithoutData: Array<'T1' | 'T2' | 'T3'>; mismatches: number;
}
export function termAnalysisReadiness(c: TermAnalysisCounts): TermReadinessItem[];
export const TERM_READINESS_AR: Record<TermReadinessCode, string>;
// schemas/term-analysis.ts
export const termKeySchema = z.enum(['T1', 'T2', 'T3', 'ANNUAL']);
export const termAnalysisQuerySchema = z.object({ term: termKeySchema.default('T1') });
export const termAnalysisSaveSchema = z.object({ term: termKeySchema });
export const termAnalysisGroupSchema = z.object({ term: termKeySchema, ruleId: z.number().int().positive() });
export const termAnalysisInterviewSchema = termAnalysisGroupSchema.extend({ studentId: z.number().int().positive() });
export interface TermAnalysisResponse {
  term: TermKey; readiness: TermReadinessItem[]; result: TermAnalysisResult | null;
  saved: { savedAt: string; stale: boolean } | null;
  rules: Array<{ id: number; target: RuleTarget; textAr: string; diagnosisId: number; proposeGroup: boolean }>;
}
```

Levels: `NO_ENROLLMENTS`, `NO_TERM_GRADES` (T1–T3) and `ANNUAL_NEEDS_ALL_TERMS` (when `termsWithoutData` non-empty) are BLOCKING; the rest WARNING; `NO_PREVIOUS_TERM` only for T2/T3 when `studentsWithPreviousTermData === 0`. Arabic copy and fix links as in spec §4.3 (`/data/students`, `/data/grades/import`, `/data/grades`). `PAST_YEAR_HISTORY_ONLY` is added by the service, not by this function.

- [ ] **Step 1: Write failing tests** for each code's trigger and level (one `it` per code), plus `'T1 never reports NO_PREVIOUS_TERM'`.
- [ ] **Step 2: Run** `pnpm --filter @oriachad/shared exec vitest run src/domain/term-analysis/readiness.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; export both files from `index.ts`.
- [ ] **Step 4: Run** — Expected: PASS. Then the full shared DoD (typecheck, lint, test) and `pnpm --filter @oriachad/shared build`.
- [ ] **Step 5: Commit** `feat(shared): term-analysis readiness and API contract`.

---

### Task 6: Rule level scope (D9) in the database and API

**Files:**
- Modify: `apps/api/src/db/schema/analyses.ts` (`analysisRules.levelCodes: jsonb('level_codes').$type<string[]>().notNull().default([])`), generate the migration with `pnpm --filter @oriachad/api db:generate` and read it (must be one `ALTER TABLE … ADD COLUMN … DEFAULT '[]'::jsonb NOT NULL`).
- Modify: `packages/shared/src/schemas/analysis-rules.ts` (`levelCodes: z.array(z.string().min(2).max(4)).max(10).default([])` on input; `levelCodes: string[]` on `AnalysisRuleView`), `apps/api/src/analyses/rules.repository.ts` (insert/update/view mapping field by field).
- Test: `apps/api/test/analysis-rules.e2e.test.ts` (extend).

- [ ] **Step 1: Write failing e2e tests:** creating a `TERM_ANALYSIS` rule with `levelCodes: ['4AM']` returns it in the list with `levelCodes ['4AM']`; a `PAST_SCHOOLING` rule with a `PROGRESS` condition → 400; a `TERM_ANALYSIS` `STUDENT` rule with `PASS_RATE` → 400.
- [ ] **Step 2: Run** `cd apps/api && npx vitest run test/analysis-rules.e2e.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** schema, migration, repository mapping.
- [ ] **Step 4: Run** — Expected: PASS; past-schooling e2e still passes.
- [ ] **Step 5: Commit** `feat(api): optional level scope on analysis rules`.

---

### Task 7: Admin rule form — new metrics and level filter

**Files:**
- Modify: `apps/web/src/components/analyses/ConditionEditor.tsx` (new prop `analysis: string`; metric select offers `PROGRESS` (general or per subject) and `PASS_RATE` only when `analysis === 'TERM_ANALYSIS'`; number inputs take `METRIC_BOUND_RANGE[kind]` for `min`/`max` and show the unit «نقطة» / «%»), `apps/web/src/app/(admin)/admin/diagnoses/[id]/rules/components/RuleFormDialog.tsx` (levels multi-select of the selected school type's levels, sends `levelCodes`; passes `analysis`).
- Test: `apps/web/src/components/analyses/ConditionEditor.test.tsx` (create or extend), `RuleFormDialog` test next to it.

- [ ] **Step 1: Write failing tests:** with `analysis="PAST_SCHOOLING"` the metric select has no «نسبة النجاح» option; with `TERM_ANALYSIS` it does and choosing it sets `max` input `max="100"`; saving a rule with levels 4AM sends `levelCodes: ['4AM']` to `analysisRulesService.create`.
- [ ] **Step 2: Run** `cd apps/web && npx vitest run src/components/analyses "src/app/(admin)/admin/diagnoses"` — Expected: FAIL.
- [ ] **Step 3: Implement.** Use the existing `ConditionEditor` layout; no new design-system components.
- [ ] **Step 4: Run** — Expected: PASS; web typecheck + lint clean.
- [ ] **Step 5: Commit** `feat(web): term-analysis metrics and level scope in the admin rule form`.

---

### Task 8: API — live term analysis (GET) with readiness

**Files:**
- Create: `apps/api/src/analyses/term-analysis/term-analysis.repository.ts`, `term-analysis.service.ts`, `term-analysis.controller.ts`; register in `apps/api/src/analyses/analyses.module.ts`
- Test: `apps/api/test/term-analysis.e2e.test.ts`

**Interfaces:**
- Repository (all owner-scoped, `executor` first): `listClassesWithCurriculum(executor, scope)` → classes + curriculum rows (one query each); `listActiveStudents(executor, scope)` (id, fullName, classId, sex, repeating); `listMarks(executor, scope, terms: Term[], studentIds)`; `listTermAverages(executor, scope, terms, studentIds)`; `listCurrentProfessorClasses(executor, scope)`; `isLocked(executor, scope, term)`; `gradesVersion(executor, scope, term): Promise<Date | null>` (max `updated_at` over `grades` and `term_averages` of the term; ANNUAL = over all terms).
- Service: `get(scope: OwnerScope, term: TermKey): Promise<TermAnalysisResponse & { resolved?: ResolvedRule[] }>` — rules via `RulesService.activeFor('TERM_ANALYSIS', schoolType)`, rule text with `formatRule(r, names, { generalAr: 'معدل الفصل' })`, diagnoses via `DiagnosesService.snapshot`; computes live unless `scope.readOnly` (then returns the saved copy only with `PAST_YEAR_HISTORY_ONLY`); returns `result: null` when readiness blocks.
- Controller: `GET /analyses/term-analysis?term=` with `@AllowPreviousYear()`, `ZodValidationPipe(termAnalysisQuerySchema)`.

- [ ] **Step 1: Write failing e2e tests** (seed golden students + grades via the import endpoints as in `test/term-averages.e2e.test.ts`):
  - no grades for T1 → `readiness` has `NO_TERM_GRADES` BLOCKING and `result === null`;
  - after importing T1 for 4AM1 only → `INCOMPLETE_CLASSES` WARNING lists the other classes; `result.classes` has 4AM1 stats;
  - a TERM_ANALYSIS student rule → `result.findings[0].whyAr` starts with `'معدل الفصل'`;
  - adviser B gets only their own (empty) analysis — never adviser A's students;
  - `term=T4` → 400.
- [ ] **Step 2: Run** `cd apps/api && npx vitest run test/term-analysis.e2e.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** repository, service, controller (controller ≤ 10 lines per method; no Drizzle import).
- [ ] **Step 4: Run** — Expected: PASS. Full api DoD.
- [ ] **Step 5: Commit** `feat(api): live term analysis with readiness`.

---

### Task 9: API — save the result, completion, stale notice

**Files:**
- Modify: `apps/api/src/db/schema/analyses.ts` (`termAnalysisSnapshots`: `adviser_id`, `school_year_id`, `term varchar(10)`, `saved_at timestamptz`, `grades_version timestamptz null`, `payload jsonb $type<{ result: TermAnalysisResult; resolved: ResolvedRule[] }>`; unique `(adviser_id, school_year_id, term)`), migration via `db:generate` (read it: one `CREATE TABLE` + FKs + unique).
- Modify: term-analysis repository/service/controller.
- Test: extend `apps/api/test/term-analysis.e2e.test.ts`.

**Interfaces:**
- `POST /analyses/term-analysis/save` body `termAnalysisSaveSchema` → `201 { savedAt }`; in one Unit of Work: upsert snapshot + `AnalysisCompletionsRepository.upsertCompletion(tx, scope, 'TERM_ANALYSIS', term === 'ANNUAL' ? null : term)`; after commit emit `ANALYSIS_SAVED` and `SCREEN_MUTATED` (route `/analyses`) like past schooling. Refused (409 `CONFLICT`) when readiness blocks.
- `GET` returns `saved: { savedAt, stale }` where `stale = gradesVersion(now) > snapshot.grades_version`.

- [ ] **Step 1: Write failing tests:** save → completion makes an `OPEN_ANALYSIS` step with target `TERM_ANALYSIS?term=T1` complete (see `test/auto-step-completion.e2e.test.ts` for the pattern); typing a new average after saving → `saved.stale === true`; saving twice keeps one row; a past (read-only) year returns the saved `result` and `PAST_YEAR_HISTORY_ONLY`, and `POST save` → 403.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): save term-analysis result and complete its task step`.

---

### Task 10: API — actions from the saved result

**Files:** term-analysis service/controller; test file as above.

**Interfaces:**
- `POST /analyses/term-analysis/groups` (`termAnalysisGroupSchema`) → `GroupView`, via `GroupsService.upsertForRule(tx, scope, { sourceRef: \`TERM_ANALYSIS:${yearId}:${term}\`, ruleKey: String(ruleId), nameAr, studentIds })` + diagnosis link, mirroring `PastSchoolingService.acceptGroup`.
- `POST /analyses/term-analysis/interviews` (`termAnalysisInterviewSchema`) → `InterviewView`, mirroring `planInterview`.
- Both read the **saved** copy for that term; no saved copy or unknown rule/student → 404.

- [ ] **Step 1: Write failing tests:** accept group twice → one group, same id (idempotent); interview for a student not in that rule's findings → 404; adviser B with A's ruleId → 404.
- [ ] **Step 2: Run** — Expected: FAIL. **Step 3: Implement.** **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): groups and interviews from term-analysis findings`.

---

### Task 11: Web — term-analysis page

**Files:**
- Modify: `apps/web/src/services/analyses.service.ts` (`termAnalysis(term)`, `saveTermAnalysis(term)`, `acceptTermGroup(input)`, `planTermInterview(input)` — inputs/outputs are the shared types), `packages/shared/src/menu.ts` (`'term-analysis': '/analyses/term-analysis'` in the adviser `ROUTES`)
- Create: `apps/web/src/app/(app)/analyses/term-analysis/page.tsx` and, next to it, `TermSwitch.tsx`, `ReadinessBlock.tsx` (reuse the past-schooling readiness rendering if it is a component; else extract it there first), `SummaryTiles.tsx`, `ClassesTable.tsx`, `SubjectsTable.tsx`, `StudentsTable.tsx`, `DiagnosesPanel.tsx`, `ProgressLists.tsx`
- Test: `apps/web/src/app/(app)/analyses/term-analysis/term-analysis.test.tsx`

Copy (Arabic, exact): title «تحليل نتائج الفصل»; terms «الفصل الأول» «الفصل الثاني» «الفصل الثالث» «السنوي»; tiles «عدد التلاميذ» «معدل المؤسسة» «نسبة النجاح» «المعيدون» «أقل من 10» «أعلى معدل» «أدنى معدل» «المشخَّصون»; button «حفظ النتيجة»; stale notice «تغيّرت النقاط بعد آخر حفظ — احفظ النتيجة من جديد»; every tile shows its denominator («945 من 948»). Term in the URL (`?term=`), default T1. Tabs: الأقسام، المواد، التلاميذ، التشخيصات، التطور (التطور hidden in T1/annual).

- [ ] **Step 1: Write failing tests** (mock `@/lib/api` with responses shaped exactly like `TermAnalysisResponse`):
  - blocking readiness → readiness list shown, no tiles, «حفظ النتيجة» disabled;
  - a result → «أقل من 10» tile shows `below10Count` and «من» denominator; no text «المستدركون» anywhere;
  - switching to «الفصل الثاني» requests `/analyses/term-analysis?term=T2` and shows the التطور tab; T1 hides it;
  - «حفظ النتيجة» posts `{ term: 'T1' }` to `/analyses/term-analysis/save`;
  - a finding's `whyAr` is rendered; «إنشاء فوج» posts `{ term, ruleId }` to `/analyses/term-analysis/groups`;
  - `saved.stale` shows the stale notice.
- [ ] **Step 2: Run** `cd apps/web && npx vitest run "src/app/(app)/analyses/term-analysis"` — Expected: FAIL.
- [ ] **Step 3: Implement.** Page ≤ 250 lines (orchestration only); loading / empty / error states; RTL logical classes; buttons are `<button>`.
- [ ] **Step 4: Run** — Expected: PASS. Full web DoD; then open `/analyses/term-analysis` in the browser pane against the dev servers (API must have run `db:migrate`), check T1/T2 and the save button, screenshot.
- [ ] **Step 5: Commit** `feat(web): term-analysis page`.

---

## Out of scope (separate plans)

- Official Typst report and Excel export (spec §4.7 steps 2–3; plan slice 9).
- `TERM_RESULTS` card part and the `GRADES` part fix (spec §6.2; slice 10) — also decide then whether cards' `bandOf` moves to `[min, max[`.
- Review cards from findings; year-over-year comparison (slice 12).
- Saved-copy history and diff with the previous save (D5).
