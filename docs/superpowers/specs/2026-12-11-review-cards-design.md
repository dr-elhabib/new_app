# Review cards (بطاقات المراجعة) — design

> Status: draft for approval · 2026-12-11
> Sources: old app `oriachad/docs/features/23-review-cards.md`, `oriachad/oriachad-backend/.../services/ReviewCardsService.java`,
> `SubjectTimeSettingService.java`, `ReviewCardsController.java`, `oriachad-frontend/.../guidanceTools/{reviewCards,generateReviewCards}`;
> new app `docs/planning/Oriachad2-proposal.md` §6.7, `apps/api/src/db/schema/{core,curriculum,subjects,grades,casework}.ts`.
> Decisions marked **(call)** are the author's engineering calls, open to product-owner confirmation.

---

## 1. Intent

Before term exams, guidance advisers generate personalized revision plans (**بطاقات المراجعة**) for struggling or targeted students. A plan allocates the student's available weekly free time across subjects proportionally to their **weakness** in each subject and the subject's **coefficient**, then schedules concrete revision sessions across the days of the week.

The adviser needs to:
1. Generate a plan for **one student** or a **whole batch** (a class, or a list of struggling students flagged by Term Analysis `TCE003`/`TCE004`).
2. See a **day-by-day weekly timetable** (not just raw minutes per subject) that can be adjusted by drag-and-drop and printed via Typst (one PDF per student, or a merged batch PDF).
3. Measure **impact** once the target term's grades arrive: did students who received a review card improve?

---

## 2. What the old app did (summary of the analysis)

In `oriachad`, the feature was split into **two disconnected subsystems** inside `ReviewCardsService`:
1. **Generic weekly templates (`ReviewCards` + `DailyActivities`)**: CRUD for level/speciality/`StudyFeedback` templates with weekly time slots (`reviewDay`, `startTime`, `endTime`, `taskType`). Never used during student generation.
2. **Per-student minute allocation (`ReviewCardsStudent` + `ReviewCardsStudentTime` + `SubjectTimeSetting`)**: took `idStudent` and `freeTime` (minutes/week), computed `(20 - mark)/20 × coefficient`, and output minutes per subject — with **no weekly timetable**.

Confirmed defects in the old code (each becomes a golden test in §8):
- **Hidden from navigation**: `/guidance-tools/review-cards` and `/guidance-tools/generate-review-cards` were omitted from the menu.
- **No weekly schedule**: output only total minutes per subject; `DailyActivities` was orphaned.
- **Single-student only**: no batch generation for a class or an analysis diagnosis list.
- **Fragile string-based exclusions**: `List.of("ت البدنية و الرياضية", "اللغة اﻷمازيغية", "التربية الفنية").contains(subjectName)` breaks on any spelling/hamza difference.
- **Hardcoded thresholds**: `daysUntilExam >= 15` (`ReviewCardsService.java:183`), coefficient tiers `>= 5`, `>= 3` (`SubjectTimeSettingService.java:62-66`).
- **Math & rounding bugs**:
  - `setScale(2, RoundingMode.HALF_UP)` on `weakness`, `weight`, and `percentage` before multiplying causes percentages not to sum to `1.00`.
  - `totalWeight == 0` (e.g., a student with `20/20` in all subjects) throws `BadRequestException` and crashes generation.
  - Unallocated remainder minutes (`remainingTime > 0`) are dumped onto the *first* subject with `subject_time == 0` (`:316-324`), or silently lost if all subjects already have `> 0` minutes.
- **Java & security bugs**:
  - `reviewCard.getEndDate() != endDate` (`:348`) compares `LocalDate` references with `!=` instead of `.equals()`.
  - Missing null-check on `current.getExaman_date()` causes `NullPointerException`.
  - `updateReviewTimes` (`:416-424`) updates `ReviewCardsStudentTime` by `idResultStudent` without checking adviser ownership or validating total time.
  - Ignores official school holidays.
- **No follow-up / impact**: no comparison between reference term marks and target term marks.

---

## 3. Goals, non-goals, anti-goals

**Goals**
- **Unified workflow**: one feature in the menu (**المتابعة والإرشاد ← بطاقات المراجعة**) that computes subject weights *and* builds an editable weekly timetable.
- **Readiness check** (matching `analyses` pattern): clearly surfaces missing reference grades or missing `terms.examStartsOn`, with direct links to fix them.
- **Single & batch generation**: generate for one student, a whole class, or a filtered list from Term Analysis (`TCE003`/`TCE004`).
- **Configurable rules**: adviser-scoped settings for session lengths by coefficient tier, excluded `subjectCode`s, and minimum days before exam.
- **Interactive timetable & Typst PDF**: drag-and-drop slot editing, single-student PDF, and merged batch PDF.
- **Impact view**: automatic before/after comparison once `targetTerm` grades are available.

**Non-goals (v1)**
- Student self-service portal / mobile push reminders (the adviser prints/delivers the card).
- ICS / Google Calendar export (deferred per `intermediate_zoom_out_report.md`).
- Day-by-day calendar across multiple months (the output is a **repeatable weekly timetable** valid from `startDate` to `endDate`, noting holiday count).

**Anti-goals**
- An adviser seeing, editing, or overwriting another adviser's review cards or settings.
- A generation run crashing when a student has `20/20` in all subjects or missing marks in one subject.
- Generated slot durations failing to sum to the student's configured available time (when capacity is sufficient).

---

## 4. Constraints & architecture

- **Monorepo layering (`AGENTS.md`)**:
  - Pure math, scheduling, types, and Zod schemas live in `packages/shared/src/domain/review-cards/` and `packages/shared/src/schemas/review-cards.ts`.
  - Backend follows `controller → service → repository → drizzle` in `apps/api/src/review-cards/`.
  - Frontend calls `apps/web/src/services/review-cards.service.ts` only; never `apiFetch` directly from components.
  - Multi-tenant isolation: every query and mutation scopes by `adviserId` and `schoolYearId`.
- **Integration with existing `newversion` schemas**:
  - **Exam dates & holidays**: `terms.examStartsOn`, `terms.examEndsOn`, and `holidays` in `apps/api/src/db/schema/core.ts`.
  - **Curriculum & coefficients**: `curriculum` (`subjectCode`, `levelId`, `streamId`, `coefficient`) in `apps/api/src/db/schema/curriculum.ts`.
  - **Subjects**: `subjects.code` (`SPORT`, `ART`, `TAM`, etc.) in `apps/api/src/db/schema/subjects.ts`.
  - **Grades**: `grades` (`mark`, `isAbsent`) and `termAverages` in `apps/api/src/db/schema/grades.ts`.
  - **PDF rendering**: Typst templates in `apps/api/src/typst/`.

---

## 5. Domain model & algorithms

### 5.1 Database schema (`apps/api/src/db/schema/review-cards.ts`)

1. **`review_card_settings`** (one row per adviser, lazy-initialized with defaults):
   - `id`, `adviserId` (unique FK → `users.id`)
   - `primaryMinMinutes` (int, default `90`) — for `coefficient >= primaryCoeffThreshold`
   - `secondary1MinMinutes` (int, default `60`) — for `coefficient >= secondary1CoeffThreshold`
   - `secondary2MinMinutes` (int, default `45`) — for remaining subjects
   - `primaryCoeffThreshold` (int, default `5`)
   - `secondary1CoeffThreshold` (int, default `3`)
   - `minDaysBeforeExam` (int, default `15`)
   - `excludedSubjectCodes` (`jsonb` `string[]`, default `['SPORT', 'ART', 'TAM']`)
   - `timestamps`

2. **`review_availability_presets`** (reusable weekly free-time templates per adviser):
   - `id`, `adviserId`, `nameAr` (`varchar(120)`), `isDefault` (`boolean`)
   - `slots` (`jsonb` `Array<{ dayOfWeek: 0..6; startTime: string; endTime: string }>`)
   - `timestamps`

3. **`review_card_batches`** (groups batch-generated cards for bulk PDF & tracking):
   - `id`, `adviserId`, `schoolYearId`, `sourceType` (`'CLASS' | 'ANALYSIS' | 'CUSTOM'`), `sourceRefId` (nullable), `referenceTerm` (`termEnum`), `targetTerm` (`termEnum`), `totalStudents` (`int`), `timestamps`

4. **`review_cards`** (one card per student per `schoolYearId` + `targetTerm`):
   - `id`, `adviserId`, `schoolYearId`, `studentId` (FK → `students.id`, cascade)
   - `batchId` (nullable FK → `review_card_batches.id`, set null)
   - `referenceTerm` (`termEnum`), `targetTerm` (`termEnum`)
   - `startDate` (`date`), `endDate` (`date`) — `endDate = examStartsOn - 1 day`
   - `effectiveStudyDays` (`int`) — days between `startDate` and `endDate` excluding `holidays`
   - `totalWeeklyMinutes` (`int`)
   - `availabilitySlots` (`jsonb` `Array<{ dayOfWeek: 0..6; startTime: string; endTime: string }>`)
   - `status` (`'DRAFT' | 'FINALIZED' | 'DELIVERED'`)
   - `timestamps`
   - Unique index on `(adviserId, schoolYearId, studentId, targetTerm)`.

5. **`review_card_subjects`** (computed breakdown per subject on a card):
   - `id`, `reviewCardId` (FK → `review_cards.id`, cascade)
   - `subjectCode` (`varchar(10)` FK → `subjects.code`)
   - `coefficient` (`int`), `referenceMark` (`numeric(5,2)`, nullable if absent/missing)
   - `weaknessScore` (`numeric(6,4)`), `weight` (`numeric(8,4)`), `percentage` (`numeric(6,4)`)
   - `allocatedMinutes` (`int`), `insufficientTime` (`boolean`)

6. **`review_card_slots`** (concrete sessions on the weekly timetable):
   - `id`, `reviewCardId` (FK → `review_cards.id`, cascade)
   - `dayOfWeek` (`int` 0=Sun..6=Sat), `startTime` (`varchar(5)` `"HH:mm"`), `endTime` (`varchar(5)` `"HH:mm"`)
   - `subjectCode` (`varchar(10)` FK → `subjects.code`)
   - `durationMinutes` (`int`), `taskType` (`'REVISION' | 'EXERCISES' | 'SUMMARY'`)

---

### 5.2 Pure allocation & scheduling algorithm (`packages/shared`)

#### Step A — Subject weighting (no premature rounding)
For each curriculum subject of the student's `(levelId, streamId)` **not** in `excludedSubjectCodes`:
- If the student has no mark (missing or `isAbsent = true`), skip from automatic weighting *or* flag in readiness warning; **(call)** exclude missing marks from weighting rather than treating them as `0/20` (matching the anti-goal from `pre-orientation`).
- Compute `weakness = Math.max(0.05, (20 - mark) / 20)`. The `0.05` floor guarantees `totalWeight > 0` even for a `20/20` student.
- Compute `weight = weakness × coefficient` in full floating-point precision.
- Compute `exactShare = weight / totalWeight`.

#### Step B — Discrete session allocation (Largest Remainder / Hamilton method)
Let `unitMinutes(coeff)` be `minTime` from `review_card_settings` for that subject's coefficient tier.
1. Compute `rawMinutes = exactShare × totalWeeklyMinutes`.
2. Initial allocation: `baseUnits = Math.floor(rawMinutes / unitMinutes)`, `allocated = baseUnits × unitMinutes`, `remainder = rawMinutes - allocated`.
3. Sort subjects by `remainder / unitMinutes` descending (tie-break by `weight` descending).
4. While `remainingMinutes > 0`, award `+unitMinutes` to the highest-remainder subject where `unitMinutes <= remainingMinutes`.
5. If `remainingMinutes > 0` is smaller than any subject's `unitMinutes`, add `remainingMinutes` to the highest-priority subject that already has `allocated > 0` (or the highest-weight subject if none) so **zero minutes are lost**, and mark subjects with `allocated < unitMinutes` as `insufficientTime = true`.

#### Step C — Weekly timetable placement (greedy spaced-repetition scheduler)
Inputs: `availabilitySlots` (ordered by `dayOfWeek`, `startTime`) and each subject's `sessions` (split `allocatedMinutes` into chunks of `unitMinutes`, plus any small remainder merged into the first chunk).
1. Sort sessions by `coefficient × weakness` descending (highest-priority subjects placed first).
2. For each session:
   - Prefer an availability window on a `dayOfWeek` that **does not already contain this `subjectCode`** (spaced repetition across the week).
   - If no such day has enough contiguous free minutes, pick the day with the fewest sessions of that subject and sufficient remaining window capacity.
   - Assign `startTime` and `endTime` sequentially within the chosen availability window, and tag `taskType` (`REVISION` for first session of the week, `EXERCISES` for subsequent sessions, `SUMMARY` if duration ≤ 45 min).
3. Any session that cannot fit into `availabilitySlots` (if the user's slots total less than `totalWeeklyMinutes`) is prevented at validation time: `totalWeeklyMinutes` is always derived directly as `sum(endTime - startTime)` of `availabilitySlots`.

---

## 6. API & data flow (`apps/api/src/review-cards`)

All endpoints require `ADVISER` auth and scope strictly by `adviserId` + active `schoolYearId`:

| Method & Path | Purpose |
|---|---|
| `GET /review-cards/readiness?targetTerm=T2` | Checks `terms.examStartsOn`, `holidays` in window, and reference grades availability. Returns `{ ready, daysUntilExam, effectiveStudyDays, holidayCount, missingExamDate, studentsWithoutGradesCount }`. |
| `GET /review-cards/settings` / `PUT /review-cards/settings` | Read/update `review_card_settings` (session lengths, coefficient thresholds, `minDaysBeforeExam`, `excludedSubjectCodes`). |
| `GET /review-cards/presets` / `POST /review-cards/presets` / `DELETE /review-cards/presets/:id` | Manage `review_availability_presets`. |
| `GET /review-cards?targetTerm=&classId=&batchId=` | List generated cards for the adviser's current year with summary metrics. |
| `GET /review-cards/:id` | Full card detail (`subjects`, `slots`, `availabilitySlots`, student info). |
| `POST /review-cards/generate` | Generate (or regenerate if `DRAFT`) a single student's card from `studentId`, `referenceTerm`, `targetTerm`, `availabilitySlots` (or `presetId`). |
| `POST /review-cards/generate-batch` | Batch generate for `classId`, `studentIds[]`, or `analysisId` (e.g. struggling list from `TCE003`), using a chosen `presetId` or `availabilitySlots`. |
| `PUT /review-cards/:id/slots` | Save adviser's drag-and-drop edits to `review_card_slots` (validates no overlapping times on the same day, ownership, and `status !== 'DELIVERED'` unless reopened). |
| `PATCH /review-cards/:id/status` | Transition `DRAFT → FINALIZED → DELIVERED` (or reopen to `DRAFT`). |
| `GET /review-cards/impact?targetTerm=T2` | Compare `referenceTerm` vs `targetTerm` marks & averages for all students with a `FINALIZED`/`DELIVERED` card. |
| `GET /review-cards/:id/pdf` & `GET /review-cards/batches/:batchId/pdf` | Render single-student or merged batch PDF via `TypstService`. |

---

## 7. UI / UX & Typst PDF output

1. **Navigation**: Visible under **المتابعة والإرشاد ← بطاقات المراجعة**, plus a contextual action button **"توليد بطاقة مراجعة"** inside Term Analysis (`TCE003`/`TCE004`) results and student profile pages.
2. **Readiness banner**: Top-of-page checklist (exam date set ✓, study days after holidays ✓, reference grades available ✓) with direct links to fix missing data.
3. **Interactive weekly timetable**:
   - 7-day RTL grid (السبت → الجمعة or الأحد → السبت) showing availability windows and placed subject blocks.
   - Drag-and-drop a session to another day/slot, change `taskType`, or adjust duration, with live sidebar totals per subject.
   - Warning badge on subjects with `insufficientTime = true`.
4. **Impact dashboard tab**:
   - KPI summary: total cards delivered, students improved (`X / Y`), mean average delta (`+Δ`).
   - Per-student table showing reference average, target average, delta, and top-allocated subjects' mark changes.
5. **Typst PDF (`apps/api/src/typst/templates/review-card.typ`)**:
   - Clean RTL A4 single-page layout per student: student/class header, revision period (`startDate` → `endDate`, effective days), subject time-allocation summary bar, and the 7-day weekly timetable grid.
   - Batch PDF renders one page per student (`pagebreak()`).

---

## 8. Verification & golden tests

1. **Unit tests (`packages/shared/src/domain/review-cards/*.test.ts`)**:
   - **Golden test (20/20 student)**: `totalWeight > 0`, no exception, all subjects receive proportional time summing to `totalWeeklyMinutes`.
   - **Golden test (exact sum)**: Hamilton remainder distribution ensures `sum(allocatedMinutes) === totalWeeklyMinutes` across arbitrary primes/remainders.
   - **Golden test (missing mark)**: a subject with `null` or `isAbsent` is not treated as `0/20`.
   - **Golden test (spaced repetition)**: scheduler avoids placing two sessions of the same `subjectCode` on the same day when other days have capacity.
   - **Golden test (holidays)**: `effectiveStudyDays` subtracts overlapping `holidays` accurately.
2. **API E2E tests (`apps/api/test/review-cards.e2e.test.ts`)**:
   - Multi-tenant isolation: Adviser B cannot read, edit slots, or delete Adviser A's cards or presets.
   - Readiness check returns structured warning when `terms.examStartsOn` is `null` (no NPE).
   - Batch generation creates `review_card_batches` + cards for all eligible students in a class/analysis list.
   - Impact endpoint accurately computes `Δ average` and `Δ mark` when `targetTerm` grades exist.
3. **Verification gate**: `pnpm --filter @oriachad/shared build`, followed by `typecheck`, `lint`, and `test` across `shared`, `api`, and `web`.
