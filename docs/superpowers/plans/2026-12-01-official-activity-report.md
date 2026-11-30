# Official Activity Report Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the monthly / term / annual journal reports with the CIO's official activity-report template, pre-filled from app data and blank where the app holds nothing.

**Architecture:** A new read-only endpoint `GET /journal/official-reports/:kind` (journal module) aggregates owner-scoped data through a new `OfficialReportRepository`, and pure mappers shape it into a shared `OfficialReportView`. The existing print page renders that view as the official template, with the old activity tally as an appendix. The daily report is unchanged.

**Tech Stack:** NestJS 10 + Drizzle + Zod (api), Next.js App Router + React + Vitest/Testing Library (web), `@oriachad/shared`.

**Spec:** `docs/superpowers/specs/2026-12-01-official-activity-report-design.md`. Read it first; this plan argues from it.

## Global Constraints

- `AGENTS.md`, `.claude/skills/clean-code-backend/SKILL.md` and `.claude/skills/clean-code-frontend/SKILL.md` are binding. Read the relevant skill before touching each app.
- Contract change is **additive only**: `JournalReport` and `GET /journal/reports/:kind` stay byte-for-byte compatible.
- No DB migration and no new npm dependency.
- After any change in `packages/shared`, run `pnpm --filter @oriachad/shared build` before checking `api` or `web`.
- Every repository query is filtered with `ownedBy(<table>, scope)`. No N+1: use joins, `GROUP BY` or one `inArray` query.
- Never select `interviews.notes` or `interviews.confidential_notes` in this feature.
- The web app reaches the API only through `apps/web/src/services/journal.service.ts`. No shared type is redeclared in `apps/web`.
- Arabic / RTL: logical properties only (`text-start`, `ps-*`, `ms-*`). Never `left` or `right`.
- No `any`, `as unknown as`, `@ts-ignore`, `eslint-disable`, `.skip` or `.only`.
- **Commits:** AGENTS.md §5 says not to commit unless the user asks. Each "Commit" step runs only if the user has authorized commits; otherwise skip it and leave the changes uncommitted in the working tree.
- Section 4 counting (user decision): **every session counts once**. A group interview or group follow-up counts under the level held by most of its students; on a tie, the lowest `levels.order_index` wins. A session with no resolvable level counts under «غير محدد» (`levelCode: null`).
- Category → axis: `TCI` → information; `TC0` and `TCR` → guidance; `TCG` → not listed (section 4 comes from interviews and follow-ups); everything else (`TCD`, `TCE`, `TCP`, `TCT`, unknown codes, tasks without a card) → «نشاطات أخرى».

## Review Focus

1. **An adviser with no classes, or a month with no activity.** Every section still renders with its official headings. Empty tables show 3 blank rows and the sector table shows its fixed columns with `0`. Nothing crashes. *(Pinned in Task 7.)*
2. **A group session whose attendees have no enrollment this year, or no present attendee.** It is counted once under «غير محدد» and is never dropped. *(Pinned in Tasks 2 and 4.)*
3. **A previous-year report** (`@AllowPreviousYear`). It uses that year's enrollments and keeps students who transferred later; only `left_on < from` excludes a student. *(Pinned in Task 3.)*
4. **A term not configured for the year** (`?period=T3` with no T3 row). The API returns `404`, and the page shows the error message instead of hanging on «جاري التحضير». *(Pinned in Tasks 5 and 8.)*
5. **Confidential interview text.** It never appears anywhere in the response body, including through diagnosis topics. *(Pinned in Task 5.)*

---

### Task 1: Shared contract

**Files:**
- Create: `packages/shared/src/schemas/official-report.ts`
- Create: `packages/shared/src/schemas/official-report.test.ts`
- Modify: `packages/shared/src/index.ts` (add `export * from './schemas/official-report';` after the journal export, line 21)

**Interfaces:**
- Produces (exact names, used by every later task):

```ts
export const OFFICIAL_REPORT_KINDS = ['monthly', 'term', 'annual'] as const;
export type OfficialReportKind = (typeof OFFICIAL_REPORT_KINDS)[number];
export function isOfficialReportKind(v: string): v is OfficialReportKind;
export const officialReportQuerySchema = z.object({ period: z.string().trim().min(1).max(10).optional() });
export type OfficialReportQuery = z.infer<typeof officialReportQuerySchema>;

export interface ReportLevelRef { levelCode: string | null; levelNameAr: string } // null code = «غير محدد»
export interface SectorGroupView {
  streamCode: string | null; streamNameAr: string | null;
  girls: number; boys: number; total: number;
  repeatGirls: number; repeatBoys: number; repeatTotal: number;
}
export interface SectorLevelView extends ReportLevelRef { groups: SectorGroupView[] }
export interface OfficialActivityView {
  programItemId: number; titleAr: string; plannedStart: string; plannedEnd: string;
  status: TaskStatus; progressPct: number; classCount: number; audienceAr: string; feedback: string | null;
}
export interface CareLevelCountView extends ReportLevelRef { count: number; topicsAr: string[] }
export interface OfficialDatedItemView { date: string; titleAr: string }
export interface OfficialReportView {
  kind: OfficialReportKind;
  period: JournalReport['period'];
  schoolType: SchoolType;
  adviserName: string;
  sector: { levels: SectorLevelView[] };
  information: { students: OfficialActivityView[] };
  guidance: OfficialActivityView[];
  care: {
    studentInterviews: CareLevelCountView[];
    parentInterviews: number;
    followUps: CareLevelCountView[];
    repeaters: { total: number; girls: number };
  };
  evaluation: { councils: OfficialDatedItemView[]; otherActivities: OfficialDatedItemView[] };
}
```

`TaskStatus` and `SchoolType` come from `../domain/enums`, and `JournalReport` from `./journal`.

- [ ] **Step 1: Write the failing test** `official-report.test.ts`:
  - `isOfficialReportKind('monthly' | 'term' | 'annual')` → `true`; `'daily'` and `'weekly'` → `false`.
  - `officialReportQuerySchema.parse({})` → `{}`; `.parse({ period: ' 2026-11 ' })` → `{ period: '2026-11' }`; `.safeParse({ period: '' }).success` → `false`; `.safeParse({ period: 'x'.repeat(11) }).success` → `false`.
- [ ] **Step 2: Run it and confirm it fails.** Run `pnpm --filter @oriachad/shared test -- official-report`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement the file above and the index export.**
- [ ] **Step 4: Run the tests and build.** Run `pnpm --filter @oriachad/shared test -- official-report && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared build`. Expected: PASS, and the build exits 0.
- [ ] **Step 5: Commit** (if authorized): `feat(shared): add official activity report contract`.

---

### Task 2: Pure mappers (api)

**Files:**
- Create: `apps/api/src/journal/official-report.mapper.ts`
- Create: `apps/api/src/journal/official-report.mapper.test.ts`

**Interfaces:**
- Consumes: the Task 1 types.
- Produces the row types below, which the Task 3/4 repositories return, plus these functions:

```ts
export interface LevelFact { levelCode: string | null; levelNameAr: string | null; levelOrder: number | null }
export interface SectorCountRow extends LevelFact {
  streamCode: string | null; streamNameAr: string | null; sex: 'M' | 'F'; repeating: boolean; count: number;
}
export interface ProgramActivityRow {
  programItemId: number; titleAr: string; plannedStart: string; plannedEnd: string; status: TaskStatus;
  categoryCode: string | null; classCount: number; doneSteps: number; totalSteps: number;
  levelNamesAr: string[]; feedback: string | null;
}
export interface CareSessionRow {
  id: number; kind: 'INDIVIDUAL' | 'GROUP'; withParent: boolean; topicAr: string | null;
  levels: LevelFact[]; // one entry for an individual session; one per present attendee / member for a group
}
export type ReportAxis = 'information' | 'guidance' | 'other' | null;

export function axisForCategory(code: string | null): ReportAxis;
export function majorityLevel(levels: LevelFact[]): LevelFact | null;
export function toSectorStats(rows: SectorCountRow[]): { levels: SectorLevelView[] };
export function toRepeaters(rows: SectorCountRow[]): { total: number; girls: number };
export function toLevelCounts(sessions: CareSessionRow[]): CareLevelCountView[];
export function toActivityView(row: ProgramActivityRow): OfficialActivityView;
```

`axisForCategory` is a config map (`Record<string, ReportAxis>`), not an if/else chain (backend §4 O).

- [ ] **Step 1: Write the failing tests** in `official-report.mapper.test.ts`:
  - `axisForCategory`: `'TCI'`→`'information'`, `'TC0'`→`'guidance'`, `'TCR'`→`'guidance'`, `'TCG'`→`null`; `'TCD'`, `'TCE'`, `'TCP'`, `'TCT'`, `'XYZ'` and `null` → `'other'`.
  - `majorityLevel`:
    - `[1AS(10), 1AS(10), 2AS(11)]` → the 1AS fact.
    - Tie `[2AS(11), 1AS(10)]` → 1AS.
    - `[]` → `null`.
    - Entries with `levelCode: null` are ignored when any coded level exists; `[{null}]` → `null`.
  - `toLevelCounts`:
    - Input: two individual 2AS sessions with topics `'قلق الامتحان'` and `null`, one group session whose levels are `[1AS, 1AS, 2AS]`, and one group session with `levels: []`.
    - Expected: `[{levelCode:'1AS', count:1, topicsAr:[]}, {levelCode:'2AS', count:2, topicsAr:['قلق الامتحان']}, {levelCode:null, levelNameAr:'غير محدد', count:1, topicsAr:[]}]`.
    - Order is by `levelOrder`, with unknown last. Topics are distinct and drop nulls.
  - `toSectorStats`:
    - Input rows: 2AS/SE F repeating 1, 2AS/SE F 1, 2AS/SE M 1, 1AS/null M 1.
    - Expected: levels ordered 1AS then 2AS.
    - 2AS/SE group: `{girls:2, boys:1, total:3, repeatGirls:1, repeatBoys:0, repeatTotal:1}`.
    - 1AS group: `streamCode: null, streamNameAr: null`.
  - `toRepeaters` on the same rows → `{ total: 1, girls: 1 }`.
  - `toActivityView`:
    - Status `DONE` with 0/0 steps → `progressPct: 100`.
    - `PLANNED` with 0/0 → `0`.
    - `IN_PROGRESS` with 1/2 → `50`.
    - 1/3 → `33` (rounded).
    - `levelNamesAr: ['أولى ثانوي','ثانية ثانوي']` → `audienceAr: 'أولى ثانوي، ثانية ثانوي'`.
- [ ] **Step 2: Run them and confirm they fail.** Run `pnpm --filter @oriachad/api test -- official-report.mapper`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement the mappers.** The «غير محدد» label lives in one `UNKNOWN_LEVEL_AR` constant in this file.
- [ ] **Step 4: Run them and confirm they pass.** Run the same command. Expected: PASS.
- [ ] **Step 5: Commit** (if authorized): `feat(api): add official report mappers`.

---

### Task 3: Repository: context, sector counts, program activities

**Files:**
- Create: `apps/api/src/journal/official-report.repository.ts`
- Modify: `apps/api/src/journal/journal.module.ts` (add `OfficialReportRepository` to `providers`)
- Create: `apps/api/test/official-report.e2e.test.ts`

**Interfaces:**
- Consumes: the row types from Task 2.
- Produces (`@Injectable() class OfficialReportRepository`, with the same `executor` property pattern as `JournalRepository`):

```ts
reportContext(executor: Executor, scope: OwnerScope):
  Promise<{ establishmentSchoolType: SchoolType | null; userSchoolType: SchoolType | null; adviserName: string }>;
sectorCounts(executor: Executor, scope: OwnerScope, range: { from: string; to: string }): Promise<SectorCountRow[]>;
programActivities(executor: Executor, scope: OwnerScope, range: { from: string; to: string }): Promise<ProgramActivityRow[]>;
```

- **`sectorCounts`:**
  - Reads `enrollments` (`school_year_id = scope.yearId`) ⋈ `classes` (owned, `archived_at` null) ⋈ `levels` ⋈ `streams` (left join on `classes.specialty_id`) ⋈ `students`.
  - Filters out `students.left_on < range.from`. Does **not** filter on `students.status`.
  - Groups by level, stream, sex and repeating.
- **`programActivities`:**
  - Reads `program_items` (owned, `archived_at` null, `status <> 'CANCELLED'`, `planned_start <= to AND planned_end >= from`), left-joined `technical_cards` → `tc_categories.code`.
  - Step counts come from `task_step_snapshots`, aggregated in the same query.
  - `classCount` = `jsonb_array_length(class_ids)`.
  - `levelNamesAr` = distinct level names of those classes, using one `inArray` query over all class ids. Never one query per item.

- [ ] **Step 1: Write the failing e2e tests.** Use `t.app.get(OfficialReportRepository)` and seed rows directly with `t.db`. Use `LEVEL_ID` and `STREAM_ID` from `test/support/db`. Insert `tc_categories` yourself, because `resetDb` doesn't seed them.
  - `sectorCounts groups enrollments by level, stream, sex and repeating`:
    - Seed a 2AS/SE class with F repeating, F and M students, and a 1AS class with no specialty and one M student.
    - Expect rows `{levelCode:'2AS', streamCode:'SE', sex:'F', repeating:true, count:1}`, `{…'F', repeating:false, count:1}`, `{…'M', repeating:false, count:1}` and `{levelCode:'1AS', streamCode:null, sex:'M', repeating:false, count:1}`.
  - `sectorCounts keeps later leavers and drops earlier ones`, with range `2026-11-01..2026-11-30`:
    - A student with `left_on '2026-10-15'` → excluded.
    - `left_on '2026-11-20'` and `status 'TRANSFERRED'` → included.
    - Adviser B's enrollment at the same school → excluded.
  - `programActivities returns overlapping tasks with category and progress`:
    - A TCI card task over `2026-11-05..2026-11-20` with `class_ids` of two 1AS classes and 2 step snapshots (one with `done_on`) → `{categoryCode:'TCI', classCount:2, totalSteps:2, doneSteps:1, levelNamesAr:['أولى ثانوي']}`.
    - A CANCELLED item, an archived item and an item over `2026-12-01..2026-12-10` → absent.
    - A custom item (no card) → `categoryCode: null`.
  - `reportContext prefers the establishment school type`:
    - Establishment `MIDDLE` and user `SECONDARY` → `establishmentSchoolType:'MIDDLE'`.
    - A user with no establishment → `establishmentSchoolType:null` with their `userSchoolType`.
    - `adviserName` = `users.full_name`.
- [ ] **Step 2: Run them and confirm they fail.** Run `pnpm --filter @oriachad/api test -- official-report.e2e`. Expected: FAIL, the provider is missing.
- [ ] **Step 3: Implement the three methods and register the provider.**
- [ ] **Step 4: Run them and confirm they pass.** Run the same command. Expected: PASS.
- [ ] **Step 5: Commit** (if authorized): `feat(api): official report repository — roster and program`.

---

### Task 4: Repository: care sessions and journal items

**Files:**
- Modify: `apps/api/src/journal/official-report.repository.ts`
- Modify: `apps/api/test/official-report.e2e.test.ts`

**Interfaces:**
- Produces:

```ts
interviewSessions(executor: Executor, scope: OwnerScope, range: { from: string; to: string }): Promise<CareSessionRow[]>;
followUpCases(executor: Executor, scope: OwnerScope, range: { from: string; to: string }): Promise<CareSessionRow[]>;
journalItems(executor: Executor, scope: OwnerScope, range: { from: string; to: string },
  types: readonly JournalActivityType[]): Promise<OfficialDatedItemView[]>;
```

- **`interviewSessions`:**
  - Selects owned `interviews` with `status = 'DONE'` and `conducted_at` within the range, compared as dates in Africa/Algiers, matching how journal derives dates.
  - `topicAr` = `diagnosis_snapshot->>'titleAr'`.
  - Individual sessions take the student's level from this year's enrollment. Group sessions take one `LevelFact` per **present** `interview_attendance` row.
  - Selects only the columns the row type needs.
- **`followUpCases`:**
  - Selects owned `follow_ups` with `archived_at` null, `opened_on <= to` and (`closed_on` null or `closed_on >= from`).
  - `topicAr` = `diagnoses.title_ar` (left join).
  - Individual cases take the student's level. Group cases take one level per `guidance_group_members` row.
  - `withParent` is `false`.
- **`journalItems`:** selects owned `journal_entries` in the range with `activity_type` in `types`, ordered by date then id.
- Attendee and member levels come from one `inArray` query per method, never one query per session.

- [ ] **Step 1: Write the failing e2e tests.**
  - `interviewSessions returns DONE sessions in range with attendee levels`:
    - An individual DONE interview on `2026-11-10` for a 2AS student, with `diagnosis_snapshot.titleAr 'قلق الامتحان'` → `{kind:'INDIVIDUAL', topicAr:'قلق الامتحان', levels:[{levelCode:'2AS'}]}`.
    - A SCHEDULED interview, and a DONE one on `2026-12-02` → absent.
    - A group DONE interview with present attendees 1AS, 1AS and 2AS, and an absent 3AS attendee → `levels` has 3 entries and no 3AS.
    - Every returned object has no `notes` or `confidentialNotes` key.
  - `followUpCases returns cases active during the range`:
    - Opened `2026-10-01` and still open → present.
    - Closed `2026-10-20` → absent.
    - Opened `2026-12-03` → absent.
    - A group follow-up with 2 members → `levels.length === 2`.
    - `topicAr` comes from the joined diagnosis.
  - `journalItems filters by type and range`:
    - A COUNCIL entry on `2026-11-12` → returned for `['COUNCIL']` as `{date:'2026-11-12', titleAr:…}`.
    - A MEETING entry → absent for `['COUNCIL']` and present for `['MEETING','OTHER']`.
    - A COUNCIL entry on `2026-12-01` → absent.
- [ ] **Step 2: Run them and confirm they fail.** Run `pnpm --filter @oriachad/api test -- official-report.e2e`. Expected: the new tests FAIL, because the methods don't exist yet.
- [ ] **Step 3: Implement the three methods.**
- [ ] **Step 4: Run them and confirm they pass.** Run the same command. Expected: PASS.
- [ ] **Step 5: Commit** (if authorized): `feat(api): official report repository — care and journal`.

---

### Task 5: Service and endpoint

**Files:**
- Modify: `apps/api/src/journal/journal.service.ts` (rename private `range` → public `resolvePeriod`, same signature and behavior, and update its one caller in `report`)
- Create: `apps/api/src/journal/official-report.service.ts`
- Modify: `apps/api/src/journal/journal.controller.ts` (new route; inject `OfficialReportService`)
- Modify: `apps/api/src/journal/journal.module.ts` (add `OfficialReportService` to `providers`)
- Modify: `apps/api/test/official-report.e2e.test.ts`

**Interfaces:**
- Consumes: `JournalService.resolvePeriod(scope, kind: JournalReportKind, period?: string): Promise<JournalReport['period']>`, plus everything from Tasks 2–4.
- Produces:
  - `OfficialReportService.build(scope: OwnerScope, kind: OfficialReportKind, period?: string): Promise<OfficialReportView>`.
  - The route `GET /api/journal/official-reports/:kind?period=`.

**Behavior:**
- **Service:**
  - Resolves the period, then runs `reportContext`, `sectorCounts`, `programActivities`, `interviewSessions`, `followUpCases`, `journalItems(['COUNCIL'])` and `journalItems(['MEETING','OTHER'])` with **`Promise.all`**.
  - `schoolType` = `establishmentSchoolType ?? userSchoolType ?? 'SECONDARY'`.
  - Activities are split by `axisForCategory`.
  - `otherActivities` = the "other" activities as `{date: plannedStart, titleAr}` followed by the MEETING/OTHER journal items, sorted by date.
  - `parentInterviews` = the number of interview sessions with `withParent`.
- **Controller method:**
  - Decorated with `@AllowPreviousYear()`.
  - Unknown kind (including `daily`) → `throw new AppError(ErrorCode.NOT_FOUND)`, checked with `isOfficialReportKind`.
  - Query parsed with `@Query(new ZodValidationPipe(officialReportQuerySchema))`.
  - Body is one line: `return this.officialReports.build(scope, kind, query.period)`.

- [ ] **Step 1: Write the failing e2e tests** (HTTP via `loginAgent`; seed as in Tasks 3–4):
  - `monthly report is filled from the adviser's data`, for `GET /api/journal/official-reports/monthly?period=2026-11`:
    - Status 200, `period` `{label:'2026-11', from:'2026-11-01', to:'2026-11-30'}`, `schoolType:'SECONDARY'`, `adviserName` = the user's full name.
    - `information.students[0].titleAr` = the seeded TCI task and `guidance[0].titleAr` = the TC0 task.
    - `care.studentInterviews` contains `{levelCode:'2AS', count:1}` and `care.parentInterviews === 1`.
    - `care.repeaters` = `{total:1, girls:1}` and `evaluation.councils[0].date === '2026-11-12'`.
  - `term and annual use term and year dates`:
    - Insert term T2 `2026-01-04..2026-03-19` → `term?period=T2` has those dates.
    - `annual` has the school year's `startsOn`/`endsOn`.
  - `errors`:
    - `/official-reports/daily` and `/official-reports/weekly` → 404 `NOT_FOUND`.
    - `monthly?period=2026-1x` → 400.
    - `term?period=T4` → 404, matching today's `resolvePeriod`.
  - `adviser B sees none of adviser A's data`: with A's data seeded at the same school, B's monthly report has every array empty, `parentInterviews 0` and repeaters `{total:0, girls:0}`.
  - `confidential text never leaves the API`: seed an interview with `confidential_notes 'سري-جدا'` and `notes 'ملاحظة-خاصة'`. `JSON.stringify(res.body)` contains neither.
  - `middle-school adviser gets the middle layout type`: establishment `MIDDLE` → `schoolType:'MIDDLE'`.
- [ ] **Step 2: Run them and confirm they fail.** Run `pnpm --filter @oriachad/api test -- official-report.e2e`. Expected: the new tests FAIL with 404s, because the route doesn't exist yet.
- [ ] **Step 3: Implement the rename, the service, the route and the module wiring.**
- [ ] **Step 4: Run the feature tests and the existing journal tests.** Run `pnpm --filter @oriachad/api test -- official-report journal`. Expected: PASS. The existing `journal.e2e.test.ts` must pass unchanged, which proves the rename preserved behavior.
- [ ] **Step 5: Run the type and lint checks.** Run `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint`. Expected: exit 0.
- [ ] **Step 6: Commit** (if authorized): `feat(api): GET /journal/official-reports/:kind`.

---

### Task 6: Web service method and period labels

**Files:**
- Modify: `apps/web/src/services/journal.service.ts`
- Create: `apps/web/src/lib/report-period.ts`
- Create: `apps/web/src/lib/report-period.test.ts`

**Interfaces:**
- Produces:

```ts
// journalService
officialReport: (kind: OfficialReportKind, period?: string | null) => Promise<OfficialReportView>;
  // GET /journal/official-reports/${kind}${period ? `?period=${encodeURIComponent(period)}` : ''}

// lib/report-period.ts
export const OFFICIAL_REPORT_TITLES: Record<OfficialReportKind, string>;
  // monthly 'التقرير الشهري لنشاطات مستشاري التوجيه', term 'التقرير الفصلي لنشاطات مستشاري التوجيه',
  // annual 'التقرير السنوي لنشاطات مستشاري التوجيه'
export function formatReportPeriodAr(kind: OfficialReportKind, label: string): string;
export function previousYearLabel(yearLabel: string): string;
```

- [ ] **Step 1: Write the failing tests** in `report-period.test.ts`:
  - `formatReportPeriodAr('monthly','2026-11')` → `'نوفمبر 2026'`.
  - `'2027-02'` → `'فيفري 2027'`. The Algerian month names are جانفي، فيفري، مارس، أفريل، ماي، جوان، جويلية، أوت، سبتمبر، أكتوبر، نوفمبر، ديسمبر.
  - `('term','T1')` → `'الفصل الأول'`, `'T2'` → `'الفصل الثاني'`, `'T3'` → `'الفصل الثالث'`.
  - `('annual','2026/2027')` → `'السنة الدراسية 2026/2027'`.
  - `previousYearLabel('2026/2027')` → `'2025/2026'`. Unparseable input is returned unchanged.
- [ ] **Step 2: Run them and confirm they fail.** Run `pnpm --filter @oriachad/web test -- report-period`. Expected: FAIL.
- [ ] **Step 3: Implement the service method and the lib.**
- [ ] **Step 4: Run them and confirm they pass.** Run the same command. Expected: PASS.
- [ ] **Step 5: Commit** (if authorized): `feat(web): official report service and period labels`.

---

### Task 7: Report section components

**Files** (all under `apps/web/src/app/(app)/planning/journal/print/[report]/_components/`):
- Create: `Blank.tsx`: `BlankRows({ rows = 3, cols }: { rows?: number; cols: number })` renders `<tr data-testid="blank-row">` × rows; `BlankLines({ lines = 2 })` renders dotted lines.
- Create: `SectorStatsTable.tsx`: `SectorStatsTable({ schoolType, levels }: { schoolType: SchoolType; levels: SectorLevelView[] })`. It holds a `SECTOR_LAYOUT` config of fixed columns per level:
  - SECONDARY: 1AS → `ST` «ج م ع وتك», `L` «ج م آداب»; 2AS/3AS → `SE` «علوم تجريبية», `LP` «آداب وفلسفة», `GE` «تسيير واقتصاد», `M` «رياضيات», `TM` «تقني رياضي».
  - MIDDLE and PRIMARY: one row per level from `LEVELS_BY_SCHOOL_TYPE`, with no stream columns.
  - Data groups not in the layout are appended: `LE`, and the null stream as «غير محدد».
  - Missing groups render `0`.
- Create: `InformationAxis.tsx` (`{ students: OfficialActivityView[] }`). It renders the students table with columns الرقم، المعنيون بالإعلام، عدد الأفواج، نسبة الإنجاز، فترة الإنجاز، مضمون الحصة، الوسائل المستعملة (blank)، ملاحظات, then the teachers table (always `BlankRows`).
- Create: `GuidanceAxis.tsx` (`{ activities: OfficialActivityView[] }`). Columns are النشاط، فترة الإنجاز، ملاحظات.
- Create: `CareAxis.tsx` (`{ care: OfficialReportView['care']; schoolType: SchoolType }`). It contains:
  - The student interviews and follow-ups tables, with fixed level rows for the school type, extra rows for data levels (including «غير محدد»), and an «مج» total row.
  - The general interviews table, where only the «أولياء» count is filled.
  - The new-students sample (1AS for secondary, 1AM otherwise) left blank, and the repeaters line filled.
  - The remaining items left blank: catch-up students, listening cells, information and documentation cells, the training survey, and visited institutions.
- Create: `EvaluationAxis.tsx` (`{ evaluation; schoolType; yearLabel }`). It contains:
  - The exam table: «تحليل نتائج شهادة البكالوريا» for SECONDARY and «تحليل نتائج شهادة التعليم المتوسط» for MIDDLE, with session `previousYearLabel(yearLabel)`. There is no exam block for PRIMARY.
  - The support and remediation item, blank.
  - «نشاطات أخرى» listing `otherActivities`, then `BlankLines`.
  - The phenomena and methods items, blank.
  - «المجالس التي شاركت فيها» listing `councils`, then `BlankLines`.
  - The participation item, blank.
- Create: `OfficialReport.tsx` (`{ report: OfficialReportView; header: PrintHeader; tally: JournalReport }`). It composes:
  - A cover block, using `OFFICIAL_REPORT_TITLES[kind]` and the مدير المؤسسة / مستشار التوجيه signature boxes, followed by `break-before-page`.
  - The sub-header: establishment, «مستشار(ة) التوجيه: {adviserName}», and «تقرير نشاطات {formatReportPeriodAr}».
  - Sections 1 to 5, each wrapped in `DocumentBlock` with its official heading.
  - The place and date line: «{wilaya} في: {formatDayAr(today)}».
  - The signatures.
  - The appendix `ActivityTally`.
- Create: `ActivityTally.tsx` (`{ tally: JournalReport }`). This is the existing tally table plus the «تفصيل النشاطات» list, **moved verbatim** from `page.tsx`. Its heading is «حصيلة النشاطات حسب النوع».
- Create: `OfficialReport.test.tsx`.

**Interfaces:**
- Consumes: the Task 1 types, the Task 6 lib functions, `DocumentBlock` from `@/components/print/EditableDocument`, and `formatDayAr` from `@/lib/dashboard-format`.
- Produces: `OfficialReport` and `ActivityTally`, which Task 8 uses.

Keep each component under the frontend §13 budgets (250 lines, 8 props). Shared cell class names go in one `table.ts` constant, not repeated in each file.

- [ ] **Step 1: Write the failing tests** in `OfficialReport.test.tsx`. Build a `makeReport(over)` fixture typed `OfficialReportView`, plus a `JournalReport` tally fixture shaped exactly like the shared type.
  - `secondary sector table shows the official stream columns`: headers include «ج م ع وتك», «ج م آداب», «علوم تجريبية» and «تقني رياضي». With a 2AS/SE group `{girls:2, boys:1, total:3}`, those numbers appear. «لغات أجنبية» is absent unless the data has `LE`. A null-stream group renders «غير محدد».
  - `middle layout lists 1AM–4AM without streams`: rows «أولى متوسط» … «رابعة متوسط». No «الشعبة» header. The exam title is «تحليل نتائج شهادة التعليم المتوسط».
  - `primary has no exam block`: neither exam title is present.
  - `empty month renders every section with blank rows`: all arrays are empty. Every section heading («إحصائيات قطاع التدخل», «محور الإعلام», «محور التوجيه المدرسي», «محور التكفل النفسي والمتابعة النفسية», «محور التقويم») is present. The information-students table has exactly 3 `blank-row`s, and the teachers table has 3.
  - `care and evaluation data are printed`: «أولياء» shows the `parentInterviews` count, a council title is listed, and the repeaters total appears.
  - `appendix shows the tally`: «حصيلة النشاطات حسب النوع» is present with a tally row's count.
- [ ] **Step 2: Run them and confirm they fail.** Run `pnpm --filter @oriachad/web test -- OfficialReport`. Expected: FAIL.
- [ ] **Step 3: Implement the components.**
- [ ] **Step 4: Run them and confirm they pass.** Run the same command. Expected: PASS.
- [ ] **Step 5: Commit** (if authorized): `feat(web): official report sections`.

---

### Task 8: Page wiring and links

**Files:**
- Modify: `apps/web/src/app/(app)/planning/journal/print/[report]/page.tsx`
- Create: `apps/web/src/app/(app)/planning/journal/print/[report]/page.test.tsx`
- Modify: `apps/web/src/app/(app)/planning/journal/page.tsx:256`. Change `/journal/print/daily` to `/planning/journal/print/daily`.
- Modify: `apps/web/src/app/(app)/documents/page.tsx:38-51`. Retitle the three entries to `OFFICIAL_REPORT_TITLES` and change their descriptions to «النموذج الرسمي، مُعبّأ بمعطيات التطبيق». Leave the hrefs unchanged.

**Behavior:**
- **`daily`:** renders `EditableDocument` + `ActivityTally`, which is today's output. It does not call `officialReport`.
- **`monthly | term | annual`:**
  - Starts `journalService.officialReport(kind, period)`, `journalService.report(kind, period)` and `profileService.printHeader(yearId)` together with `Promise.all`.
  - Renders `<EditableDocument header={{...header, documentTitle: OFFICIAL_REPORT_TITLES[kind]}}><OfficialReport …/></EditableDocument>`.
- **Unknown `report` param:** shows «تقرير غير معروف.».
- **Errors and loading:** any rejection shows its message (`err instanceof Error ? err.message : 'تعذّر إعداد التقرير.'`). While loading, «جاري التحضير للطباعة…» is shown.

- [ ] **Step 1: Write the failing tests** in `page.test.tsx`. Mock `next/navigation` (`useParams`, `useSearchParams`), `@/lib/session`, `@/services/journal.service` and `@/services/profile.service`, as `statistics-print.test.tsx` does. Mocks return objects shaped exactly like `OfficialReportView`, `JournalReport` and `PrintHeader`.
  - `monthly starts all three requests together`: make the mocks return never-resolving promises. After the first render, `officialReport`, `report` and `printHeader` have each been called once, and `officialReport` was called with `('monthly', '2026-11')`.
  - `monthly renders the official report`: once resolved, «محور الإعلام» and «حصيلة النشاطات حسب النوع» are on screen.
  - `daily keeps today's tally report`: `officialReport` is not called, and the tally row is shown.
  - `a failing term shows the error`: `officialReport` rejects with `new Error('الفصل غير موجود')`. That text is shown and «جاري التحضير» is gone.
- [ ] **Step 2: Run them and confirm they fail.** Run `pnpm --filter @oriachad/web test -- "print/\\[report\\]"`. Expected: FAIL.
- [ ] **Step 3: Implement the page and both link edits.** Then run `grep -n "journal/print" apps/web/src -r` and confirm every href starts with `/planning/journal/print/`.
- [ ] **Step 4: Run them and confirm they pass.** Run the same test command. Expected: PASS.
- [ ] **Step 5: Commit** (if authorized): `feat(web): print the official activity report`.

---

### Task 9: Definition of Done

- [ ] **Step 1: Rebuild shared and run every check from the repo root:**

```bash
pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test
```

```bash
pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test
```

```bash
pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test
```

Expected: all three exit 0. If any check was already failing on `main` before this work, report the before and after counts. The after count may not be higher.

- [ ] **Step 2: Check the result in the browser.** Start the dev preview, open `/planning/journal/print/monthly?period=<current month>` as a secondary adviser and a middle adviser, and confirm:
  - Every section is present.
  - Filled values match the data.
  - Print preview fits A4 with the cover on its own page.
  - No toolbar shows in print.
  - `/planning/journal/print/daily` looks as before.

  Take a screenshot as proof.
- [ ] **Step 3: Write the report** per AGENTS.md §3: what changed, the command outputs, any behavior change (the three report pages now print the official template, and the daily link is fixed), and what was not verified.
