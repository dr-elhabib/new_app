# Term results analysis (TERM_ANALYSIS): the full scenario, from the old app to the new one

> **Sources.** This is based on the old Oriachad code (`TCE003Script.java`, `TCE004Script.java`, their repositories,
> and the `TCE003ScriptReport.tsx` report) and its docs (`oriachad/docs/scripts/TCE003.md`, `TCE004.md`,
> `ENGINE-REVIEW.md`). It is compared with what actually exists in `newversion` as of 2026-12-02.
> In the work plan this is task **3.6** (`Oriachad2-subtasks.md`). The code `AnalysisCode.TERM_ANALYSIS` already exists.

---

## 1. Summary

- **Old app:** the analysis was **two near-identical scripts**: TCE003 for term 1 and TCE004 for term 2, about
  1,300 lines each. They could only be run from a hidden step inside a task. They wrote their results to their own
  tables, and the cards and the report read those tables back.
- **New app:** it becomes **one analysis with a term parameter** (`T1` / `T2` / `T3` / `ANNUAL`):
  - It is calculated live, on request, by a pure function in `@oriachad/shared`.
  - Its page has three blocks: **readiness → summary → details**.
  - "Save result" stores a dated copy, and the official report is built from that copy.
  - Its student lists turn into actions: a guidance group, interviews, review cards.
- **Two gaps must be closed before any code is written:**
  1. The term general average is not stored in the new app: the import skips the "معدل ت 1" column.
  2. The existing `GRADES` card part computes the general average as a plain mean, with no coefficients, and it
     mixes all three terms.

---

## 2. The scenario in the old app, as the code does it

### 2.1 The adviser's path

1. Data entry → Results: pick the year, then the term, then the class. Import the Ministry digitisation file
   (`.xlsx`) or type the grades by hand.
2. Open the results-analysis technical card in the year program, then execute the "action" linked to the script.
   - There is no standalone "Run" button.
   - Re-running after fixing a grade means re-opening the task, which the UI does not allow.
3. After the run, read the cards (`/cards/student|classe|level|subject|speciality|establishment`) and print the
   report at `/documnets/scripts/reports/tce003`.

### 2.2 What `run()` does (TCE003)

| Step | Details |
|---|---|
| 1. Setup | Load the establishment, the current year, the previous year and the user. Levels: 1–4 middle, or 1–3 secondary |
| 2. Conditions | Load the admin conditions for each target: student, class, level, subject, stream. A `TCE003Condition` is a threshold, an operator, a list of subjects and a diagnosis-catalogue entry |
| 3. Clear | Delete this adviser's results for this year, so a re-run is safe |
| 4. For each level → class → student | Save each subject's term mark (`TCE003Result`) and the imported term general average (`TCE003Average`). **A missing average is saved as 0** (`orElse(0.0)`) |
| 5. Student conditions | Take the mean of the condition's subjects and compare it with the threshold. A match creates a diagnosis, and adds the student to a group when the entry has `hasGroup` |
| 6. Class, level and stream conditions | The same mean of the condition's subjects, at group scale, produces a diagnosis |
| 7. Subject conditions | The subject's school-wide mean produces a diagnosis |
| 8. Finish | Record `UserScript` (the script ran) and create the guidance groups |

TCE004 copies the same steps for term 2. For its comparisons it reads term 1 **from TCE003's tables**.

### 2.3 Definitions the queries actually use

| Term in the report | Definition in the code |
|---|---|
| Achievers (المتحصلون على المعدل) | Term average ≥ 10 |
| "Remedial" (المستدركون) | Term average < 10 |
| Repeaters (المعيدون) | `infosStudent.repeatClasseActual = true` |
| Achievers among repeaters / among "remedial" | Subject mark ≥ 10 for a repeater / for a student whose general average is < 10 |
| Subject rank | Number of subjects with a higher mean, plus 1 |
| Ranks (class, level, stream, school) | Order of the term average within each scope |

### 2.4 Outputs

| Card or part | Content |
|---|---|
| Student | Term average; rank in class, level, stream and school; per-subject comparison with last year (≥ 10 or not); diagnoses |
| Class | Headcount, class average, achievers, repeaters, "remedial", highest and lowest average, an 8-band distribution per subject, diagnoses |
| Level / stream | The same indicators, a 7-band distribution, the stream's rank |
| Subject | Subject mean, its rank, a 5-band distribution, achievers among repeaters and among "remedial" |
| Establishment | Every indicator split by **boys / girls / total**, and a 5-band distribution by gender |
| Official report | Ministry header, then: all classes, all levels, all streams, the establishment, and the suggested guidance directions |
| TCE004 only | T1 vs T2 average for the student, the class and the school, and the difference per subject |

**The grade bands are not the same across parts:**

| Where | Bands |
|---|---|
| Subject and establishment (5) | 0–7.99 · 8–9.99 · 10–11.99 · 12–14.99 · 15–20 |
| Level (7) | 0–4.99 · 5–8.99 · 9–9.99 · 10–11.99 · 12–13.99 · 14–16.99 · 17–20 |
| Class (8) | <6 · 6–7.99 · 8–9.99 · 10–11.99 · 12–13.99 · 14–15.99 · ≥16 · total <10 |
| New app, `GRADE_BANDS` (6) | <10 · 10–12 · 12–14 · 14–16 · 16–18 · 18–20 |

### 2.5 Flaws in the old app (each becomes an acceptance test in the new one)

1. **A missing average counts as 0.** A student with no average is counted as "remedial" and pulls down the class
   and school averages.
2. **No completeness check.** A class with half its grades imported still produces an analysis that looks plausible
   but is wrong.
3. **The last-year comparison is binary**: 0% or 100% per subject, instead of the two marks and the difference.
4. **TCE004 silently depends on TCE003.** If TCE003 has not run, the comparisons are empty and nothing says why.
5. **Group names collide.** Several group-creating conditions are merged into one group named after the first one.
6. **Conditions are global** (`findAll()`), not limited by school type or level.
7. **Diagnoses are not explained.** Only the target and the diagnosis are stored, not the value or the threshold,
   so the adviser cannot justify a result to the class council.
8. **The TCE003/TCE004 settings are missing from the admin menu.**
9. **There is no term-3 analysis, no annual analysis, and no year-over-year comparison.**
10. **Re-importing grades silently invalidates the results**, because there is no term lock.
11. **Three different band sets** appear in the same report.
12. **The subject rank is computed over every subject of the school type**, even subjects a level does not take.
13. **N+1 queries**: one query per student per subject, which is slow for large schools.
14. **Diagnoses do not become actions**, except groups. Interviews and review cards cannot be created from the lists.

---

## 3. What the new app already has

| Item | Where | Status |
|---|---|---|
| Grades per term (`T1`–`T3`), with `isAbsent` and `mark = null` | `apps/api/src/db/schema/grades.ts` | ✅ |
| Term lock | `term_locks` + `GradeCompletenessView.locked` | ✅ |
| Completeness per class | `completeness()` in `packages/shared/src/domain/grades.ts` | ✅ |
| Coefficients per subject × level × stream | `curriculum.coefficient` table | ✅ |
| Repeating and schooling system | `enrollments.repeating`, `repeatCount` | ✅ |
| Sex | `students.sex` (`'M' \| 'F'`) | ✅ |
| Analysis rules (AND/OR, three-valued, missing = unknown, never 0) | `analysis_rules` + `domain/conditions.ts` | ✅ (the `analysis` column accepts `TERM_ANALYSIS`) |
| Analysis code | `AnalysisCode.TERM_ANALYSIS` | ✅ |
| `OPEN_ANALYSIS` task step with target `TERM_ANALYSIS?term=T2` | `CardStepTargetPicker` | ✅ |
| Completion record per term | `analysis_completions.term` | ✅ |
| Menu entry | `menu.ts`: `term-analysis` → «تحليل النتائج» | ✅ (no page yet) |
| The six analysis cards + the `GRADES` part | `domain/analysis-cards/*` | ✅ but see the gaps below |
| A complete model to follow | Past schooling: `domain/past-schooling/{calculate,readiness,report}.ts` + `apps/api/src/analyses/past-schooling/*` + page + Typst template | ✅ |

### Gaps to close

| # | Gap | Effect |
|---|---|---|
| G1 | **The term general average is not stored.** `imports/grades.ts` puts «معدل ت 1/2/3», «المعدل السنوي» and `moy` in its list of ignored columns | The official average the school prints cannot be matched |
| G2 | **The `GRADES` part computes the general average as a plain mean** of the subjects, with no coefficients, and it pools T1, T2 and T3 | The card numbers do not equal the official average and do not describe any single term |
| G3 | There is no `term-analysis` module: no pure function, no service, no page, no report | — |
| G4 | `GRADE_BANDS` (6 bands) does not match the bands of the old official report | **Closed by D4:** the term analysis and its report use `GRADE_BANDS` |
| G5 | Past-schooling snapshots are one row per (adviser, year), overwritten on each save | Term analysis needs at least one row per term |

---

## 4. The proposed scenario (the adviser's journey)

### 4.1 Before the analysis (partly built)

1. **Import.** Upload the term's digitisation file → a full check report (every unmatched student, every ignored
   column) → confirm. The **official term average** is now stored too (see decision D1).
2. **Completeness.** The grades screen shows "22/24 classes complete" and lists the missing subjects per class.
3. **Lock the term** (optional, recommended): "results validated". Re-importing after the lock requires an explicit
   unlock, and the analysis then shows "grades changed since the last save".

### 4.2 Opening the analysis

The adviser comes from the menu → «تحليل النتائج», or from a task step `TERM_ANALYSIS?term=T1`, and lands on
`/analyses/term-analysis?term=T1`. The top of the page has a term switch (**T1 | T2 | T3 | Annual**), an
explicit **«تنفيذ التحليل»** (Run Analysis) button, and a level filter.

> **Readiness first, manual execution (no auto-run).** On page open or term switch, the page loads
> **جاهزية البيانات (readiness)** only (`run=false`) so the adviser can see what is ready or missing
> before running. The calculation itself never runs automatically: the adviser clicks **«تنفيذ التحليل»** /
> **«بدء التحليل»** (`run=true`, or **«إعادة التحليل»** after a run) to execute the analysis on demand,
> and the button stays disabled while a blocking readiness item exists.

### 4.3 Readiness block (`termAnalysisReadiness()`)

| Code | Level | Message | Fix link |
|---|---|---|---|
| `NO_ENROLLMENTS` | Blocking | No students enrolled | `/students` |
| `NO_TERM_GRADES` | Blocking | This term's results have not been imported | `/grades/import?term=T1` |
| `INCOMPLETE_CLASSES` | Warning | 2 of 24 classes are incomplete (with the list) | `/grades?term=T1&class=…` |
| `STUDENTS_WITHOUT_AVERAGE` | Warning | 3 students have no average: they are left out of the calculation, never counted as 0 | list |
| `TERM_NOT_LOCKED` | Warning | The term is not locked: the numbers may change | `/grades/lock` |
| `NO_RULES` | Warning | No diagnosis rules: statistics are shown without diagnoses | — |
| `NO_PREVIOUS_TERM` (T2/T3) | Warning | No results for the previous term: the comparison is unavailable | `/grades/import?term=T1` |
| `ANNUAL_NEEDS_ALL_TERMS` (annual) | Blocking or warning | T3 has not been imported | — |
| `PAST_YEAR_HISTORY_ONLY` | Info | Past year: only saved results are shown | — |

The calculation goes ahead despite warnings. Every number in the summary shows how many students it actually covers
(for example "945 of 948").

### 4.4 Summary (establishment)

Stat tiles:
- headcount (boys / girls / total)
- school average
- pass rate (≥ 10)
- repeaters
- below 10
- highest and lowest average
- number of diagnosed students

In T2 and T3, each tile shows a trend arrow against the previous term, and against the same term last year when
that data exists.

### 4.5 Details (drilling down)

```
Establishment ─► Levels ─► Classes ─► Students
                  │           └─► Subjects in the class (bands + mean)
                  ├─► Streams (secondary)
                  └─► Subjects (subject ranking, bands, class comparison)
```

- **Classes table** (the same columns as the old report): headcount, average, achievers %, repeaters, below 10,
  highest, lowest, rank among the level's classes. Sortable; click a row to drill in.
- **Subjects table**: mean, share ≥ 10, rank among the **level's** subjects, distribution over `GRADE_BANDS` (decision D4),
  boys / girls.
- **Student page**:
  - the average and the four ranks
  - each subject's mark **next to the previous term's mark, with the difference** (instead of 0% / 100%)
  - a "why" line under each diagnosis
- **Students in difficulty**: the diagnoses grouped by catalogue entry, as past schooling does. Each student has a
  "why" line, for example:
  `معدل الفصل 8.40 ✓ (معدل الفصل < 10) و الرياضيات 6.00 ✓ (الرياضيات < 8)`.
- **T2/T3 only: declines list.** Students whose average dropped by more than X points (X is a setting, 2 by default).

### 4.6 From results to actions (task 3.5)

From any student list (a diagnosis, the declines, below 10), the adviser can:
- **create a guidance group** (one group per rule, so no collisions)
- **plan interviews**
- **generate review cards**

The actions are linked to the saved result. Recalculating never touches what the adviser created.

### 4.7 Saving and the report

1. "Save result" stores a dated copy for the term: the summary, the findings, and a copy of each diagnosis. It
   records `analysis_completions(TERM_ANALYSIS, term)`, which completes the task step automatically, and
   triggers `AnalysisCardsService.compute(scope)` so the six-scope analysis cards (`TERM_RESULTS`) update automatically.
2. The "official report" (Typst, like the past-schooling report) is built **from the saved copy**, not from the
   live calculation. It contains:
   - the header
   - classes, levels, streams, subjects
   - the establishment by gender
   - the diagnoses and suggested directions

   It opens in the document studio so it can be edited before printing.
3. **Excel export** of the analysis tables, for the teachers' council.
4. Past years show the saved copies only, never a recalculation.

### 4.8 Annual and end of year (new)

- `ANNUAL`:
  - each student's annual average
  - the annual pass rate and the band distribution
  - each class's trend T1 → T2 → T3
- Year-over-year comparison: pass rate and school average per level, against the same term last year (from the
  saved copies).

---

## 5. Calculation rules (pure functions in `packages/shared`)

| Indicator | Rule |
|---|---|
| Subject mark | From `grades.mark`. `null` or `isAbsent` means no mark, and it is **never counted as 0** |
| Term general average | **Depends on decision D1.** Use the imported official average when there is one. Otherwise compute Σ(mark × coefficient) / Σ(coefficients of the subjects present), with coefficients from `curriculum` for the level and stream. If a subject is missing, the average is flagged "incomplete" |
| Annual average | Always (T1 + T2 + T3) / 3 of the three resolved term averages (decision D3); an imported «المعدل السنوي» is ignored. If any term average is missing: unavailable |
| Group average (class, level, stream, school) | Mean of the averages of the students who have one |
| Subject mean for a group | Mean of the marks of the students who have a mark in that subject |
| Pass rate | Count (average ≥ 10) / count of students with an average. The denominator is always shown |
| Below 10 | Count (average < 10) / count of students with an average, labelled «أقل من 10» (decision D2) |
| Repeaters | `enrollments.repeating = true` |
| Ranks | Competition ranking (1, 2, 2, 4) within class, level, stream and school, only for students with an average |
| Subject rank | Among the subjects of the **level's actual curriculum**, not every subject of the school type |
| Distribution | The existing `GRADE_BANDS` (decision D4): <10 · 10–11.99 · 12–13.99 · 14–15.99 · 16–17.99 · 18–20, `[min, max[`, with the last band including 20 |
| Gender | Every establishment indicator: boys / girls / total |
| Progress | The difference (this term − previous term), read **straight from the grades table**, never from a saved result |
| Diagnosis | The existing `evaluateRule` plus a "why" line. Targets: student, class, level, stream, subject |

---

## 6. Technical design (follows `adding-an-analysis.md` and the past-schooling module)

### 6.1 Shared package `packages/shared/src/domain/term-analysis/`

```
term-analysis/
  averages.ts        # termAverage (with coefficients), annualAverage, ranks: small reusable functions (task 3.2)
  calculate.ts       # calculateTermAnalysis(input, rules, options) → TermAnalysisResult
  readiness.ts       # termAnalysisReadiness(counts) + READINESS_AR
  report.ts          # buildTermAnalysisReport(result, header) → data for the Typst template
  *.test.ts          # pure tests + golden tests on the fixture school (1.15)
```

```ts
type TermKey = 'T1' | 'T2' | 'T3' | 'ANNUAL';

interface TermAnalysisInput {
  term: TermKey;
  subjectNamesAr: Record<string, string>;
  classes: { id: number; code: string; levelId: number; levelLabel: string;
             streamId: number | null; streamLabel: string | null }[];
  /** Coefficients per (level, stream); key `${levelId}:${streamId ?? ''}` */
  coefficients: Record<string, Record<string, number>>;
  students: {
    id: number; nameAr: string; classId: number; sex: 'M' | 'F'; repeating: boolean;
    marksByTerm: Partial<Record<'T1' | 'T2' | 'T3', Record<string, number | null>>>;
    officialAverageByTerm?: Partial<Record<'T1' | 'T2' | 'T3', number | null>>; // decision D1
  }[];
  previousYear?: { /* the same term last year, for the optional comparison */ };
}

interface TermAnalysisResult {
  term: TermKey;
  establishment: GroupStats & { byGender: Record<'M' | 'F' | 'ALL', GroupStats> };
  levels: Array<GroupStats & { levelId: number }>;
  streams: Array<GroupStats & { streamId: number; rankInLevel: number }>;
  classes: Array<GroupStats & { classId: number; rankInLevel: number }>;
  subjects: Array<SubjectStats>;            // per (subject, level)
  students: Array<StudentLine>;             // average, ranks, marks + difference with the previous term
  progress?: { declined: StudentDelta[]; improved: StudentDelta[] }; // T2/T3
  findings: Finding[];                      // same type as past schooling (with whyAr)
  byDiagnosis: ...; proposedGroups: ...;    // as in past schooling
  excluded: { noAverage: number[]; incompleteAverage: number[] };
}
```

**Reuse, don't copy.** The `Finding` type, the `byDiagnosis` grouping and `proposedGroups` already live in
`past-schooling/calculate.ts`. Move them to a shared module (for example `domain/findings.ts`) that both analyses import.

### 6.2 Card part (required by the contract)

- Add a new producer, `termResultsPart`, with key `TERM_RESULTS`, in `domain/analysis-cards/term-results-part.ts`.
  It covers all six scopes and shows, for each term: the average, the rank, the pass rate and the trend.
- **Fix `GRADES`** (gap G2). There are two options:
  - make it use `termAverage` with coefficients and keep the terms apart, or
  - limit it to raw marks and leave the indicators to `TERM_RESULTS`.

  Recommendation: the second option, because changing what `GRADES` means would change the stored snapshots.
- This requires adding `sex`, `repeating` and `coefficients` to `CardComputeInput`.

### 6.3 Back end `apps/api/src/analyses/term-analysis/`

| File | Role |
|---|---|
| `term-analysis.repository.ts` | 4–5 batched queries for the whole term (enrollments, grades for every term, coefficients, rules, locks). No N+1 |
| `term-analysis.service.ts` | Loads the data → calls `calculateTermAnalysis` → saves or reads the copy → creates actions, each in one transaction |
| `term-analysis.controller.ts` | Zod validation + scope (adviser, year) + delegates to one service method |

| Route | Purpose |
|---|---|
| `GET /analyses/term-analysis?term=T1&run=false\|true` | Readiness (`run=false`), or readiness + live result (`run=true`, default when omitted; saved copy for a past year) |
| `POST /analyses/term-analysis/save` | Save a dated copy + record completion |
| `GET /analyses/term-analysis/report?term=T1` | Official report data, from the saved copy |
| `GET /analyses/term-analysis/export.xlsx?term=T1` | Excel export |
| `POST /analyses/term-analysis/groups` · `/interviews` | Actions (same contract as past schooling) |

### 6.4 Database (Drizzle migration)

- `term_analysis_snapshots(adviser_id, school_year_id, term, saved_at, grades_version, payload jsonb)`. Either make
  it unique on (adviser, year, term) to keep only the latest save, or drop the unique constraint to keep the history
  and compare two copies. Task 3.4 asks for a diff with the previous saved result.
- `grades_version` (for example the latest `updated_at` among the term's grades) drives the "grades changed since
  the save" notice.
- **Decision D1**: either add a `term_averages(student_id, school_year_id, term, value, source)` table, or always
  compute the average.

### 6.5 Front end

- `apps/web/src/services/analyses.service.ts`, the only file that calls `apiFetch` for this feature.
- The page `apps/web/src/app/(app)/analyses/term-analysis/page.tsx`:
  - the term switch and the manual **«تنفيذ التحليل»** / **«إعادة التحليل»** button (loads readiness via `run=false` on open/term switch; runs calculation via `run=true` only on click)
  - the shared readiness block (shown before running)
  - the summary
  - the details in tabs: levels, classes, subjects, students, diagnoses, progress
- Reuse the past-schooling page components: readiness, the diagnosis list with "why" lines, the action buttons.
- `renderTermResultsPart` in `part-renderers.tsx`.
- A Typst template `term-analysis-report.typ` next to `past-schooling-report.typ`.

### 6.6 Admin settings

Enable the existing analysis-rules screen (`rules.controller.ts`) for `analysis = TERM_ANALYSIS`:
- limited by school type
- targets: student, class, level, stream, subject
- **one rule set for all three terms**, replacing `TCE003Condition` and `TCE004Condition`

---

## 7. Golden tests (old flaw → acceptance test)

| Old flaw | Test in the new app |
|---|---|
| Missing average = 0 | A student with no average is left out of the average and the pass rate, and appears in `excluded.noAverage` |
| No completeness check | A class missing a subject raises `INCOMPLETE_CLASSES` with the class and subject names |
| 0% / 100% comparison | A student going from 9 to 12 in maths shows `9.00 → 12.00 (+3.00)` |
| T2 depends on T1 | T2 is calculated with no saved T1 copy, and the comparison is read from the grades |
| Group collision | Two group-creating rules produce two separate groups |
| Global conditions | A `MIDDLE` rule is not evaluated in a secondary school |
| Unexplained diagnosis | Every `Finding` carries the value, the threshold and `whyAr` |
| Subject rank over all subjects | Philosophy is not ranked for a level that does not take it |
| Inconsistent bands | The band percentages add up to 100% using `GRADE_BANDS`, the same bands as the cards |
| Coefficients | The average computed with coefficients equals the official average in the fixture file (± 0.01) |
| Tied ranks | Two averages of 12.50 are both ranked 2, and the next student is ranked 4 |

---

## 8. Implementation plan (vertical slices, each one ends green)

| # | Slice | Verifiable output |
|---|---|---|
| 1 | Settle decisions D1–D4 | ✅ Done 2026-12-02 |
| 2 | Import or compute the term average (G1) + `averages.ts` with coefficients | Pure tests + an import that stores the average |
| 3 | `calculate.ts` + `readiness.ts` + golden tests | `pnpm --filter @oriachad/shared test` |
| 4 | Move `Finding`/`byDiagnosis` to a shared module (no behavior change for past schooling) | Past-schooling tests stay green |
| 5 | API module: live GET + readiness | e2e test on the fixture school |
| 6 | Page: readiness → summary → details (T1) | Checked in the browser |
| 7 | Save + snapshots + automatic task-step completion | The `TERM_ANALYSIS?term=T1` step completes |
| 8 | Actions (group, interviews, review cards) | — |
| 9 | Official Typst report + Excel | A report with the same sections as the old one |
| 10 | `TERM_RESULTS` card part + `GRADES` fix | All six cards |
| 11 | T2/T3: progress and the declines list | — |
| 12 | Annual + year-over-year comparison | — |

---

## 9. Open decisions (need your answer or the domain experts')

| # | Question | Recommendation |
|---|---|---|
| D1 | Term average: import the official average from the digitisation file, or compute it from marks and coefficients? | **Decided 2026-12-02, implemented:** import and store it (the platform is the official source); compute it with coefficients as the fallback and as a check, and flag a gap > 0.05. See "Decision D1" below |
| D2 | In the old app, «المستدركون» ("remedial") means average < 10. Is that the official meaning, or does it refer to other students? | **Decided 2026-12-02:** the group is labelled «أقل من 10» (term average < 10). «المستدركون» is not used |
| D3 | Is the annual average the plain mean of the three terms? (It sometimes differs in secondary, by stream and exams) | **Decided 2026-12-02:** always (T1 + T2 + T3) / 3 of the resolved term averages; an imported annual average is not used |
| D4 | Which band set does the education directorate require in the report? | **Decided 2026-12-02:** the existing card bands `GRADE_BANDS` (<10 · 10–11.99 · 12–13.99 · 14–15.99 · 16–17.99 · 18–20), fixed, shared by the analysis, its report and the cards |
| D5 | Saved copies: only the latest per term, or the full history with comparison? | Full history (task 3.4 asks for a diff with the previous save) |
| D6 | Does the analysis cover primary schools? (Decision 0.5 says yes.) Primary has no coefficients and no streams | Yes, with a coefficient of 1 for every subject |

### Decision D1 — how the term average is imported and resolved (implemented 2026-12-02)

| Piece | Where | What it does |
|---|---|---|
| Column detection | `packages/shared/src/imports/grades.ts`: `parseTermAverageHeader`, `findTermAverageColumn` | Reads «معدل الفصل N», «معدل ف N», «معدل ت N», «المعدل N», «معدل الفصل الثاني», "moy tN". A sheet with numbered averages uses only the imported term's column; otherwise a single generic «المعدل» column counts as this term's. No average header is ever read as a subject |
| Row value | `gradeRowSchema.termAverage` | Absent when the sheet has no average column; a blank cell gives `mark: null` |
| Import check | `GradeImportDef.resolve` | `AVERAGE_OUT_OF_RANGE` / `INVALID_AVERAGE` block the import, like marks |
| Storage | table `term_averages` (one row per student, year, term; `source` = `IMPORTED` or `MANUAL`) | Import commit stores it in the same transaction; a blank cell deletes the stored one; a sheet without the column leaves it alone |
| Manual entry | `PUT /grades/batch` with `averages: [{ studentId, value \| null }]` | Typed values are `MANUAL`; `null` removes the stored average. Refused on a locked term |
| Read | `GET /grades` → `rows[].average` | The stored average, or null |
| Resolution | `packages/shared/src/domain/term-average.ts`: `weightedTermAverage`, `resolveTermAverage`, `isAverageMismatch` | Stored average first; else the computed Σ(mark × coefficient) / Σ(coefficients) if every subject has a mark; else none. A missing or absent mark is never 0. A gap above 0.05 between a stored average and a complete computed one is a mismatch |
| Grade grid | `apps/web/src/app/(app)/data/grades/grid/` | The «المعدل» cell is an input for the official average, with the computed one as placeholder and a caption: رسمي (مستورد) / رسمي (مُدخل) / محسوب / ناقص, plus ⚠ on a mismatch |

The term analysis (slice 3 onward) uses `resolveTermAverage` per student and lists mismatches in its
readiness block (`AVERAGE_MISMATCH`, warning).

### Diagnosis rules for the term analysis (decided 2026-12-02)

The term analysis reuses the existing rule engine (`analysis_rules` + `domain/conditions.ts`), with
`analysis = TERM_ANALYSIS`:
- **Shape of a rule:** each rule is a list of band conditions combined with AND/OR, aimed at one target:
  student, class, level, stream, subject or professor.
- **What a rule leads to:** one diagnosis-catalogue entry, plus an optional proposed group (one group
  per rule).
- **Findings:** each finding carries a "why" line. A missing average or mark makes a condition unknown,
  never 0.
- **No migration:** the old database dump has no TCE003/TCE004 conditions, so the admin writes the
  first rules by hand.

| # | Question | Decision |
|---|---|---|
| D7 | One rule set for every term, or a term filter per rule? | **One set for all terms.** Rules are evaluated on the selected term's values (T1, T2, T3 or annual). The general average is the resolved term average (D1); for groups, it is the mean of their students' averages |
| D8 | Extra metrics beyond general and subject average? | **Add both:** `PROGRESS` and `PASS_RATE` (details below) |
| D9 | Limit a rule to specific levels? | **Yes, optional.** A rule gets an optional list of levels; empty means every level of its school type (task 3.1) |

**The two new metrics (D8).** They extend the `Metric` union in `domain/conditions.ts`. Each metric gets
its own bound range in `conditionSchema`, because the current check (0–20) only fits averages.

| Metric | Value | Targets | Bounds | When unknown |
|---|---|---|---|---|
| `PROGRESS` | This term's average minus the previous term's (T2 − T1, T3 − T2), in points. For a group: the change of its mean | All | −20 to +20; e.g. `max: −2` = "dropped by 2 or more" | In T1 and in the annual view, or when either average is missing |
| `PASS_RATE` | Share of the group's students with an average ≥ 10, in % (for a subject target: a mark ≥ 10 in that subject) | Class, level, stream, subject, professor; refused on a student rule | 0 to 100 | When no student of the group has an average |

The admin screen shows each metric with its unit: points for averages and progress, % for pass rate.

**What each kind of rule can test.** For a **student** rule, `GENERAL_AVERAGE` is **this term's average**
of that student: the official term average, or the computed one when there is none (D1). In the
annual view it is the annual average (D3). The admin screen labels it «معدل الفصل» in the term
analysis, not «المعدل العام».

| Rule target | This term's average (`GENERAL_AVERAGE`) | A subject's mark or mean (`SUBJECT_AVERAGE`) | Progress (`PROGRESS`) | Pass rate (`PASS_RATE`) |
|---|---|---|---|---|
| Student | The student's term average, e.g. «معدل الفصل < 10» | The student's mark in that subject this term | Change of the student's term average since the previous term | — (refused) |
| Class, level, stream | Mean of the students' term averages | Mean of the students' marks in that subject | Change of that mean | Share of students with a term average ≥ 10 |
| Subject | — | The school-wide mean of that subject | Change of that mean | Share of marks ≥ 10 in that subject |
| Professor | — | Mean of the professor's students in their own subject | Change of that mean | Share of their students with a mark ≥ 10 in their subject |

Example student rule: «معدل الفصل < 10» and «الرياضيات < 8» → diagnosis "صعوبات في الرياضيات",
proposing a group. Its "why" line reads:
`معدل الفصل 8.40 ✓ (معدل الفصل < 10) و الرياضيات 6.00 ✓ (الرياضيات < 8)`.
