# Official Activity Report (monthly / term / annual) — Design

Date: 2026-12-01
Status: Proposed (awaiting approval)
Size: Project (spans `packages/shared`, `apps/api`, `apps/web`)
Source template: «التقرير الشهري لنشاطات مستشاري التوجيه للطور الثانوي» (6-page PDF, CIO El Oued, 2026/2027)

## Intent & why

Guidance advisers submit an official activity report to the guidance centre (CIO) each month, each
term and at year end. The CIO's template is fixed: a cover page, then five axes — sector statistics,
information, school guidance, psychological care & follow-up, evaluation — followed by free-text
sections and signatures.

Today the app's monthly / term / annual reports (`/planning/journal/print/[report]`) only print a
tally of journal entries by activity type. Advisers still have to fill the official form by hand.
This project makes those three reports **the official template**, pre-filled with everything the
app already knows, so the adviser prints it, completes the rest by hand (or by typing on the page
before printing), signs, and submits.

## Decisions taken with the user

- **Replace in place** (approach A): monthly, term and annual reports become the official template.
  The daily report is unchanged.
- **Data the system doesn't hold stays blank.** No new storage, no new input forms. Blank parts
  render as empty table rows / dotted lines, writable via the existing `EditableDocument` «تعديل»
  mode (not saved — same as every other print page).
- **Section 4 counts every session once**: a group interview or group follow-up is one entry, placed
  under the level of most of its students.
- **Term and annual use the same template**, computed over the term's dates (T1/T2/T3 from `terms`)
  or the whole school year. They are not assembled from saved monthly reports (nothing is saved).
- The current activity-type tally is kept as a short **appendix** at the end, so nothing is lost.

## Goals

- One official report, three periods: `monthly?period=YYYY-MM`, `term?period=T1|T2|T3`, `annual`.
- Two layouts selected automatically from the establishment's `schoolType`:
  - **SECONDARY** — exactly the CIO template.
  - **MIDDLE** — derived by the same principle (see §Middle layout).
- Every section of the template appears, in order, with the official Arabic headings, whether it is
  filled or blank.
- Existing links (`/planning/journal` buttons, Documents Center entries) keep working; their
  Documents Center titles/descriptions are updated to say "التقرير الرسمي".

## Non-goals

- Persisting any narrative or manually-entered field (bac results, listening cell status,
  phenomena, councils notes, etc.).
- New data entry for teacher/administrator/university-student interviews, TM options, catch-up
  students, training survey, visited institutions.
- Server-side PDF generation; Excel export.
- A primary-school template (see §Primary).
- Changing the daily report.

## Anti-goals

- Printing anything from `confidentialNotes` or interview `notes`.
- Guessing values for fields the app does not hold (e.g. splitting تقني رياضي into its four options,
  or inventing a «new students» count). Blank beats wrong on an official document.
- Breaking the existing `GET /journal/reports/:kind` contract (daily still uses it; the appendix
  reuses it).

## Constraints

- `AGENTS.md`, `clean-code-backend`, `clean-code-frontend` apply in full. In particular:
  - controller validates with a shared Zod schema and delegates to **one** service method;
  - every query is owner-scoped with `ownedBy(..., scope)`; no N+1 (aggregate with `GROUP BY`,
    `inArray`, joins);
  - responses are a shared `*View` built by mappers, never raw rows;
  - web reaches the API only through `services/journal.service.ts`; no shared type redeclared;
    no request waterfall (fetch in parallel).
- Contract change is **additive**: a new endpoint and new shared types. `JournalReport` is untouched.
- No DB migration. Rebuild `@oriachad/shared` before checking `api`/`web`.
- Arabic / RTL first; logical properties only; prints on A4 portrait.

## Approaches considered

- **A — Replace in place (chosen).** The monthly/term/annual print page renders the official
  template from a new aggregate endpoint; the old tally becomes an appendix. One "monthly report"
  in the app, and it is the official one.
- **B — Separate document.** New page in the Documents Center, old journal reports untouched.
  Rejected by the user: two "monthly reports", and the existing one isn't the official form.
- **C — Assemble on the client from existing services** (students, interviews, follow-ups,
  program). Rejected: many large fetches, aggregation logic in the UI (frontend §9, §11), and
  per-level counting would need full student lists.

## Architecture

### Shared contract — `packages/shared/src/schemas/official-report.ts` (new, re-exported from index)

```ts
export const OFFICIAL_REPORT_KINDS = ['monthly', 'term', 'annual'] as const;
export type OfficialReportKind = (typeof OFFICIAL_REPORT_KINDS)[number];
export const officialReportQuerySchema = z.object({ period: z.string().trim().max(10).optional() });

export interface OfficialReportView {
  kind: OfficialReportKind;
  period: { label: string; from: string; to: string };   // same shape as JournalReport['period']
  schoolType: 'PRIMARY' | 'MIDDLE' | 'SECONDARY';
  adviserName: string;
  sector: SectorStatsView;                // §1
  information: InformationAxisView;       // §2
  guidance: ActivityRowView[];            // §3
  care: CareAxisView;                     // §4
  evaluation: EvaluationAxisView;         // §5 + closing sections
}
```

Sub-types (names indicative, builder may refine):

- `SectorStatsView = { levels: Array<{ levelCode; levelNameAr; groups: Array<{ streamCode | null;
  streamNameAr | null; girls; boys; total; repeatGirls; repeatBoys; repeatTotal }> }> }`
- `ActivityRowView = { programItemId; titleAr; plannedStart; plannedEnd; status; progressPct;
  classCount; audienceAr; feedback | null }`
- `InformationAxisView = { students: ActivityRowView[] }` — teachers table is always blank, so not
  in the view.
- `CareAxisView = { studentInterviews: Array<{ levelCode; levelNameAr; count; topicsAr: string[] }>;
  parentInterviews: number; followUps: Array<{ levelCode; levelNameAr; count; topicsAr: string[] }>;
  repeaters: { total; girls } }`
- `EvaluationAxisView = { councils: Array<{ date; titleAr }>; otherActivities: Array<{ date | null;
  titleAr }> }`

### Backend — inside `apps/api/src/journal/`

- **Endpoint** `GET /journal/official-reports/:kind?period=` on the existing `JournalController`,
  `@AllowPreviousYear()`. `kind` checked against `OFFICIAL_REPORT_KINDS` (unknown → `NOT_FOUND`,
  as the existing endpoint does); query parsed with `ZodValidationPipe(officialReportQuerySchema)`.
  Delegates to `OfficialReportService.build(scope, kind, period)`.
- **Period resolution**: move the existing private `range()` logic out of `JournalService` into a
  small shared helper/service method used by both reports (behaviour-preserving for the old
  endpoint), so monthly/term/annual dates are computed one way.
- **`OfficialReportService`** (new, `official-report.service.ts`): resolves the period, fetches the
  establishment `schoolType` and adviser name, then calls the repository methods **in parallel**
  (`Promise.all`) and maps them into `OfficialReportView`. Read-only — no transaction needed.
  Kept separate from `JournalService` (already 230 lines; different concern).
- **`OfficialReportRepository`** (new, `official-report.repository.ts`): one intent-named,
  owner-scoped, aggregate query per section. Each takes `(executor, scope, range)`:
  - `sectorStats` — `enrollments` of the report's school year joined to `classes` (owned, not
    archived), `levels`, `streams` (via `classes.specialty_id`), `students`, `GROUP BY level,
    stream, sex, repeating`. Students who left before the period starts (`left_on < from`) are
    excluded; the current `status` is **not** used, so previous-year reports keep students who
    transferred later. A class with no specialty is grouped under «غير محدد» rather than dropped.
  - `programActivitiesByCategory(categoryCodes)` — `program_items` (owned, not archived, status not
    cancelled) whose planned range overlaps the report range, joined via `technical_card_id` →
    `technical_cards.category_id` → `tc_categories.code`. Progress = done steps / total steps from
    `task_step_snapshots` (aggregated in the same query or one `inArray` query — no N+1).
    Class count and audience both come from the class ids that resolve to the adviser's own classes (one `inArray` lookup), so they always agree.
  - `studentInterviewsByLevel` — `interviews` with status `DONE`, `conducted_at` in range, `kind`
    `INDIVIDUAL` or `GROUP`, individual ones joined student → enrollment (this year) → class → level; count per level; topics =
    distinct diagnosis titles from `diagnosis_snapshot`. **Counting unit (user decision): every
    session counts once.** A GROUP interview counts as one, under the level held by most of its
    present attendees (`interview_attendance`; ties → lowest level order). Never selects
    `notes`/`confidential_notes`.
  - `parentInterviewCount` — same filter (individual and group), `with_parent = true`; each session once.
  - `followUpsByLevel` — `follow_ups` active during the range (`opened_on <= to` and
    (`closed_on` is null or `closed_on >= from`)). Each follow-up counts once: individual → the
    student's level; group → the level held by most of the group's members (ties → lowest level
    order). Topics = diagnosis names.
  - `repeaterCounts` — enrollments with `repeating = true`: total and girls.
  - `councils` / `otherJournalActivities` — `journal_entries` in range with type `COUNCIL`, and with
    types `MEETING` | `OTHER`.

### Category → axis map (one config constant, backend)

| Axis | `tc_categories.code` |
|---|---|
| §2 information (students table) | `TCI` |
| §3 school guidance | `TC0` |
| §3 school guidance (also) | `TCR` (التسجيل — registration is part of orientation) |
| §5 «نشاطات أخرى» | `TCD` (نشاطات اخرى), `TCE`, `TCP`, `TCT`, any code not in this map (admins can add categories), custom items without a card, plus journal `MEETING`/`OTHER` |

`TCG` (follow-up & counselling) tasks are not listed separately: §4 is built from interviews and
follow-ups, which are the actual care records.

### Frontend — `apps/web`

- `services/journal.service.ts`: add `officialReport(kind: OfficialReportKind, period?: string | null)`
  returning `OfficialReportView`.
- `app/(app)/planning/journal/print/[report]/page.tsx`: for `daily`, unchanged. For the three
  official kinds, fetch `officialReport`, the existing `report` (appendix tally) and `printHeader`
  with `Promise.all`, then render `<OfficialReport>`. Loading / error states as today.
- New co-located components under `app/(app)/planning/journal/print/[report]/_components/`, one per
  section, each a presentational leaf taking its slice of the view (well under the props budget):
  `OfficialCover`, `SectorStatsTable` (secondary and middle variants driven by data, not booleans),
  `InformationAxis`, `GuidanceAxis`, `CareAxis`, `EvaluationAxis`, `ClosingSections`,
  `ActivityTallyAppendix` (the existing tally table moved out of the page). Each section is a
  `DocumentBlock` so it can be hidden before printing.
- A small `BlankLines` / `BlankRows` helper component for dotted lines and empty table rows.
- `documents/page.tsx`: update the three titles/descriptions. Fix the existing broken daily link in
  `planning/journal/page.tsx:256` (`/journal/print/daily` → `/planning/journal/print/daily`).
- **School type** for the layout: the establishment's `school_type`; if the adviser has no
  establishment, `users.school_type`; if neither, SECONDARY.

## Section-by-section mapping (secondary template)

| Template section | Filled from | Blank |
|---|---|---|
| Cover: ministry, wilaya, CIO, establishment, school year, "التقرير الشهري/الفصلي/السنوي لنشاطات مستشاري التوجيه", signatures | `PrintHeader` + `kind` | CIO name (dotted line), signatures |
| Page header: establishment, مستشار(ة) التوجيه, «تقرير نشاطات لشهر …» | `PrintHeader`, `adviserName`, period label in Arabic (month name / الفصل الأول… / السنة الدراسية) | — |
| 1) إحصائيات قطاع التدخل — 1AS by ج م ع وتك / ج م آداب; 2AS & 3AS by علوم تجريبية, آداب وفلسفة, تسيير واقتصاد, رياضيات, تقني رياضي | `sector` | — |
| 2) محور الإعلام — إعلام التلاميذ: concerned, groups, completion %, period, content, means, notes | `information.students` (concerned = audience, groups = classCount, % = progressPct, period = planned dates, content = title, notes = feedback) | «الوسائل المستعملة»; 3 empty rows if no activity |
| 2) إعلام الأساتذة | — | whole table (3 empty rows) |
| 3) محور التوجيه المدرسي — activity, period, notes | `guidance` | 3 empty rows if none |
| 4) المقابلات مع التلاميذ per level: count, topic, intervention, notes | `care.studentInterviews` (count, topic) | intervention, notes |
| 4) المقابلات العامة: أساتذة, إداريين, أولياء, طلبة جامعيين | أولياء = `care.parentInterviews` | other rows; topic / intervention / notes |
| 4) متابعة التلاميذ per level | `care.followUps` (count, topic) | intervention, notes |
| عينة التلاميذ الجدد 1AS | — | blank (انجز/لم ينجز, count, problems) |
| عينة التلاميذ المعيدين: count, girls | `care.repeaters` | «طبيعة التدخل» |
| متابعة التلاميذ المستدركين, خلايا الإصغاء, خلايا الإعلام والتوثيق, الاستقصاء حول التكوين, المؤسسات المزارة | — | blank |
| 5) تحليل نتائج البكالوريا (previous session) + التعليق | — | blank table + dotted lines; session label = previous school year |
| المشاركة في عمليتي الدعم والاستدراك | — | blank |
| نشاطات أخرى | `evaluation.otherActivities` | dotted lines after the list |
| أهم الظواهر, أساليبك العلاجية | — | blank |
| المجالس التي شاركت فيها | `evaluation.councils` | dotted lines after the list |
| المشاركة في بعض النشاطات | — | blank |
| Place/date + signatures (مدير المؤسسة / مستشار التوجيه) | wilaya + today's date | signatures |
| Appendix: حصيلة النشاطات حسب النوع (+ «تفصيل النشاطات» list for monthly, as today) | existing `JournalReport` | — |

## Middle layout (derived by the same principle — no official middle template was provided)

Same sections and order, except:
- §1: one table, rows 1AM–4AM, columns girls / boys / total / repeaters girls / repeaters boys /
  repeaters total. No streams.
- §4: per-level rows are 1AM–4AM; «عينة التلاميذ الجدد» refers to 1AM.
- §5: «تحليل نتائج شهادة التعليم المتوسط» instead of the bac.

## Primary

Out of scope. If a PRIMARY adviser opens the monthly/term/annual report, it renders the middle
layout with primary levels and no exam table (builder: one data-driven code path, no special case
beyond hiding the exam block).

## Calls I made (user may revisit)

- تقني رياضي is printed as **one** stream group; the template's four options (ه/مك، ه/مد، ه/كه، ه/ط)
  are not in the system and are not guessed.
- لغات أجنبية (absent from the template) is shown as an extra group only when the establishment has
  such classes.
- Information/guidance activities = program tasks whose planned range overlaps the period; cancelled
  and archived tasks excluded.
- Follow-ups counted when active at any point in the period.
- Sector statistics are a snapshot of the current roster, not the roster at the period's end.
- The appendix keeps the tally, and for monthly also the per-entry list, exactly as printed today.
- `TCR` tasks go to §3; `TCD` and unknown category codes go to §5 «نشاطات أخرى».
- A PLANNED task (no step snapshots yet) shows 0 % progress; a DONE task shows 100 %.
- A session or case whose students have no enrollment this year (or a group session with no present
  attendee) still counts once, under «غير محدد», so totals are never short.

## Testing

- **shared**: schema test for `officialReportQuerySchema` and `OFFICIAL_REPORT_KINDS`.
- **api**: unit tests for `OfficialReportService` mapping (mocked repository); e2e in
  `journal.e2e.test.ts` covering each kind, a SECONDARY and a MIDDLE adviser, an invalid kind
  (`404`), a malformed month (`400`) and an unknown term (`404`, behaviour-preserving from today's `range()`), and **tenant isolation** (adviser B's interviews/enrollments never
  appear in adviser A's report). Assert no `confidentialNotes`/`notes` in the response.
- **web**: behaviour tests for the report page with a mock shaped exactly like
  `OfficialReportView` — filled sections show the data, blank sections render empty rows, the
  middle layout has no streams, the error state shows a message.

## Left to the builder

- Exact column widths, font sizes and page breaks to fit A4 (use `break-before-page` between cover
  and body).
- Arabic month and term labels (reuse helpers in `@/lib/dashboard-format` if present).
- How many blank rows / dotted lines each blank section gets (match the template: 3 rows, 1–3 lines).
- Whether progress % is computed in SQL or in the service mapper.
