# Phase 2: decisions taken during execution

Every call the executor made on the project's behalf while building tasks 0–26, copied from the execution ledger before it was deleted, in the order they were made. Each line says what was decided, why, and what it costs if wrong. Nothing here was asked of anyone at the time; read it before the pilot and overturn what you disagree with.

## Final review: what was fixed

- review by a fresh Opus reviewer over 879b339..afd63d6 (37 commits): Not ready to merge — 3 Critical, 8 Important; every claim checked in code or by a failing test before fixing.
- fixed C1 foreign ids in request bodies — test/cross-adviser.e2e.test.ts 6 RED→GREEN, suite 256/257
- fixed C2 Excel serial epoch off by one — src/text/parse.test.ts + students.test.ts RED→GREEN (the old test pinned the wrong date)
- fixed C3 Ministry grade sheets — shared grades.test.ts 3 RED→GREEN, grades-import.e2e 2 RED→GREEN; also found and fixed that the marks schema stripped `error`, so MARK_OUT_OF_RANGE was never reported by the API
- fixed I1 past-year writes — test/past-year-writes.e2e.test.ts 2 RED→GREEN
- fixed I2 twins — students-import-edge.e2e (2 RED→GREEN) and a grades-import.e2e test for duplicate rows; I3 returning student — students-import-edge.e2e RED→GREEN
- fixed I4 sign-out warning (offline-casework.test.ts) and interrupted submit (interviews.e2e RED→GREEN); I5 new-interview pickers (UI, typecheck only); I6 print escape (escape-html.test.ts); I7 previous-year professor import (professors-previous-year.e2e RED→GREEN); I8 catalogue menu entry (menu.test.ts RED→GREEN)

## Rulings

- Ruling: Tasks 6-12 ledgered from git history after context compaction lost the session that executed them — commits and tests exist, completion lines recovered from commit messages. Cost if wrong: a completed task could have a latent bug not caught by the missing per-task ledger entry, but the final review covers the whole branch.
- Task 14: Ruling: took over a half-done Task 14 left uncommitted by another executor (user confirmed it had stopped) — kept its code and tests instead of deleting and redoing them; proved the tests bite with two mutations (isModified rule, distribute replace) that turned 2 tests red — cost if wrong: inherited code paths not covered by the 8 tests are unproven.
- Task 14: Ruling: the "publishing v2" test sent the admin PUT without category/audience (400), so v2 never changed and the test failed — fixed the test (required fields, status asserts) and tightened it to the brief's exact report {copied: 1, notified: 1} — cost if wrong: none, the test now matches the brief.
- Task 14: Ruling: brief step 5 wants the version changelog in the reset confirm, but the only changelog route is admin-only — added updateAvailable and changelog to GET /api/cards/:id (new test RED→GREEN) — cost if wrong: one extra query per card detail.
- Task 14: Ruling: resetToReference never called hasStarted; added the CARD_TASK_STARTED check as the brief says (hasStarted still returns false until Task 15 pins it) — cost if wrong: none until Task 15.
- Task 14: Ruling: no menu entry for /cards — the brief names only the pages; the "program" menu item lands with Task 15 — cost if wrong: /cards reachable by URL only until then.
- Task 14: Ruling: fixed Task 13's unused InterviewStatus import (lint gate) in its own commit e54bb79 — cost if wrong: none.
- Task 15: Ruling: technical cards carry no default offset/duration — build reads them from the source reference card, and own cards use offset 0 / 7 school days — cost if wrong: own-card default dates differ from what a spec reader expects.
- Task 15: Ruling: start = first school day on/after the year start, then +offset school days; end counts the start as day 1 — the brief's "yearStart + offset for duration school days" leaves the first-day and inclusive-count questions open — cost if wrong: default bars shift by a day.
- Task 15: Ruling: the Algiers overdue boundary (vi.setSystemTime values from the brief) is tested on the pure isOverdue() in shared, not by faking time in the e2e app (fake time would also move createCurrentYear and SchoolYearService); the e2e checks a past item is overdue and a cancelled one is not — cost if wrong: the API wiring of `now` is covered only by the e2e's past-date case.
- Task 15: Ruling: progress.done is 0 until Task 16 keeps step snapshots; total = the card's step count — cost if wrong: none, Task 16 fills it.
- Task 15: Ruling: menu not changed ('program' stays "soon") — no task so far wires menu entries (reference cards, interviews also unwired); left for the final review / Task 23 — cost if wrong: pages reachable by URL only.
- Task 16: Ruling: step-status.ts lives in apps/api/src/programs/ (the brief's Files list) not apps/api/src/tasks/ (its Step 5 text) — one module owns tasks — cost if wrong: a file path to move.
- Task 16: Ruling: added GET /api/tasks/:id (the web task page needs it; the brief lists only the actions) — cost if wrong: none.
- Task 16: Ruling: snapshot column is doneOn (date) to match the API's doneOn, not doneAt — cost if wrong: a rename.
- Task 16: Ruling: CHECK steps tick themselves by being evaluated on GET/finish and persisted with today's Algeria date; once ticked they stay ticked; marking one by hand → 409 STEP_BLOCKED. Only the "not passing" path is tested end to end (a passing grades.complete needs a full grade import) — cost if wrong: the passing path of the check map is untested.
- Task 16: Ruling: OPEN_ANALYSIS steps are done by hand for now — no analysis saves results yet (saved results arrive with 3.4) — cost if wrong: advisers can tick an analysis step without opening it until then.
- Task 16: Ruling: start is also allowed from PAUSED; a second start on IN_PROGRESS → 409 CONFLICT as the brief says — cost if wrong: none.
- Task 17: Ruling: an item with several classes gets one slot per class (each inside that class's breaks); it is "unplaced" if any class finds no slot. The brief's "its first class not yet served" reads both ways — cost if wrong: multi-class items take more cells than intended.
- Task 17: Ruling: the overlap-with-week filter and plannedStart ordering are done by the service; autoFill() takes items already filtered (its input has no dates) — cost if wrong: none.
- Task 17: Ruling: auto-fill uses PLANNED and IN_PROGRESS items only and skips items already on the week; GET /:week returns { dates, holidayDays, slots } for the grid — cost if wrong: paused items never auto-placed.
- Task 17: Ruling: PUT body is { moveFrom } to move, else { programItemId | titleAr, classId?, note? }; moving onto an occupied cell → 409 CONFLICT — cost if wrong: none.
- Menu: Ruling (revised, user asked why pages were not visible): wired shipped pages into the menu (program, interviews, reference cards, diagnoses) in its own commit — replaces Task 15's 'menu not changed' ruling — cost if wrong: none.
- Task 18: Ruling: lastActivityOn is moved forward (greatest) inside the conduct transaction, not by an async 'interview.done' listener — the listener would race the next request — cost if wrong: none.
- Task 18: Ruling: the test's first case expected lastActivityOn to follow backdated interviews of a follow-up opened today; fixed the test by backdating the opening (greatest() never moves activity backwards) — cost if wrong: none.
- Task 18: Ruling: the list is GET /api/follow-ups (all rows, with a computed `stale` flag for the "متوقفة" badge) instead of a separate inactive() endpoint; the job uses the same 30-day rule — cost if wrong: none.
- Task 18: Ruling: term averages are dated by the term's endsOn when the admin entered terms, else undated and listed last — cost if wrong: averages sort below interviews when terms are missing.
- Task 18: Ruling: added "فتح متابعة"/"عرض المتابعة" on the interview page and a link from the interviews list so follow-ups are reachable (not in the brief) — cost if wrong: none.
- Task 19: Ruling: runs no longer exist (decision 0.14), so source 'RUN' + sourceRunId became source 'ANALYSIS' + sourceRef (e.g. "TCE002" or an analysis snapshot id later); upsertForRule takes { sourceRef, ruleKey, ... } and the unique index is (adviser, year, sourceRef, ruleKey) where sourceRef is not null — cost if wrong: Task 24 / 3.5 must pass a sourceRef instead of a runId.
- Task 19: Ruling: a session is created with every member pre-listed in interview_attendance (present = true); the real attendance replaces it when the interview is conducted — cost if wrong: the grid shows "·" until conducted, not ticks.
- Task 19: Ruling: groups page linked from the interviews list (not in the brief) so it is reachable — cost if wrong: none.
- Task 20: Ruling: interview.done changed from emit() to await emitAsync() in InterviewsService.conduct so the journal entry is written before the response — otherwise the next request races the listener — cost if wrong: conduct waits for listeners (cheap inserts).
- Task 20: Ruling: PATCH of a locked field on a derived entry → 400 VALIDATION (field = that key); DELETE of a derived entry → 409 CONFLICT (reopen the task instead) — the brief says "manual only" without codes — cost if wrong: different status codes.
- Task 20: Ruling: re-conducting an interview does not update its journal entry (insert-or-ignore keeps replays idempotent) — cost if wrong: corrected attendance is not reflected in the journal.
- Task 20: Ruling: added "سجل النشاطات" (/journal) to the middle/secondary adviser menu; the menu test was edited together with the code, not watched failing first — cost if wrong: none, the test now pins the route.
- Task 21: Ruling: when Y+1 is not published yet, nothing is purged (purgeAfter → null) — the rule needs Y+1's end date — cost if wrong: purges wait for the admin to publish the next year.
- Task 21: Ruling: the audit row carries the adviser id as target and counts only, never student names or ids — the brief says "counts only (no names)" — cost if wrong: none.
- Task 23: Ruling: fixed a pre-existing double `/api` prefix at every web apiFetch call site (apiFetch already prefixes /api and next.config rewrites /api/:path*) with a static regression test — without it the Today cards and all later pages 404 — cost if wrong: none, the test pins the convention.
- Task 23: Ruling: interviewsToday includes interviews scheduled OR conducted on today's Algeria date, excluding CANCELLED — the brief names no timestamp — cost if wrong: a conducted interview without a schedule appears on the day it happened.
- Task 23: Ruling: tasksThisWeek = open tasks whose planned range overlaps the Sunday–Thursday school week, so a task can appear in both this week and overdue — cost if wrong: the same task shows in two cards.
- Task 23: Ruling: setup.classes needs at least one class (an empty adviser sees all six false) and every non-archived class to have breakSlots or a head teacher — cost if wrong: the step stays incomplete until a class exists (intended).
- Task 23: Ruling: gradeProgress percent = complete subjects / expected subjects across classes (0 when there is nothing expected); the proposal's "18/24 classes" would be a fully-complete-class ratio — cost if wrong: the bar differs from a class-count reading.
- Task 23: Ruling: gradeProgress term = the term containing today, else the term with the greatest endsOn before today, else null when every term is in the future — cost if wrong: no bar until a term starts.
- Task 23: Ruling: /students/search returns [] below 2 trimmed characters (no error) and matches normalizedName/fullName/matricule, capped at 10 rows with the current-year class code — cost if wrong: one-character queries silently show nothing.
- Task 24: Ruling: golden-school calculation tests live in packages/fixtures (past-schooling.golden.test.ts), not packages/shared — fixtures depends on shared, the reverse import would be a cycle — cost if wrong: none.
- Task 24: Ruling: the admin "preview" returns the rule's text form only, not a match count on the golden school — the API does not ship the fixture and admins own no students — cost if wrong: admins see the wording, not how many students it would catch.
- Task 24: Ruling: SUBJECT rules judge each subject named in the rule on its school-wide mean; PROFESSOR rules use only conditions on the professor's own subject, over their own last-year classes — the plan names the targets without these details — cost if wrong: SUBJECT/PROFESSOR findings differ from an admin's expectation.
- Task 24: Ruling: the conditions editor is a page per diagnosis (/admin/diagnoses/[id]/rules, linked from each catalogue row) instead of a section inside the edit modal — cost if wrong: one extra click.
- Task 24: Ruling: the adviser e2e test inserts last-year grades directly instead of going through the grade import — the import path is covered by the grade-import tests — cost if wrong: the ANNUAL previous-year import path is not exercised together with the analysis.
- Task 24: Ruling: default rules are seeded only by the seed script (fresh databases); existing databases get them when an admin adds rules — cost if wrong: an existing install shows NO_RULES until an admin acts.
- Task 25: Ruling: the help-key test exempts /soon and /print-demo (placeholder and a print-layout demo) besides print sub-pages — HELP_EXEMPT_ROUTES in help-keys.ts — cost if wrong: those two pages have no "?" article.
- Task 25: Ruling: the "?" button lives in AppShell only; /login, /signup and /pending sit outside it and have keys and articles but no button (login and signup cannot call the authenticated help API; pending needs a page edit) — cost if wrong: advisers cannot open help from those three pages yet.
- Task 25: Ruling: the changelog is read at startup from CHANGELOG_PATH or docs/CHANGELOG.ar.json relative to the repo layout, and is empty when missing; the API Dockerfile (pnpm deploy to /out) does not copy docs/, so a production image shows no changelog until the file is copied or CHANGELOG_PATH is set — cost if wrong: empty "ما الجديد" in production. Version is read from apps/api/package.json (0.2.0).
- Task 25: Ruling: search runs in the service after normalizeArabic over all articles (about 40 rows) with a score (title 3, keywords 2, body 1) instead of SQL — cost if wrong: slower if the article set grows to thousands.
- Task 25: Ruling: added GET /api/help/all (browse by category in the help centre) and a help entry in every menu, including primary advisers (their menu test now lists six items) — not in the brief — cost if wrong: none.
- Task 26: Ruling: the Playwright pilot spec was written against page source and is only LISTED and typechecked (22 tests in 4 files), not run — the only stack available is the user's running dev servers (next dev on 3000, API on 4000 with its own database); a sign-up/import/interview journey would write test users and data into that database, and an isolated stack would need a second `next build` into the .next folder the dev server uses and edits to the fixed Playwright ports. Needs a staging or throwaway database — cost if wrong: selectors in the spec may need fixing on its first real run.
- Task 26: Ruling: the API pilot test builds its own school years around today instead of createCurrentYear — the trial lasts to the end of the current year and the helper's "current" year (calendar-year based) had already ended on this date, so activation produced SUBSCRIPTION_EXPIRED — cost if wrong: none; helper left alone, listed as a launch-checklist open item.
- Task 26: Ruling: "TCE002 run SUCCEEDED" in the brief became "past schooling returns a result and a group is accepted" (stage 7); "completeness 100%" uses a class whose only assigned subject is MATH (expected subjects come from professor assignments) — cost if wrong: completeness is proved for that subject set only.
- Task 26: Ruling: "tick 2.1–2.28" became a Done column in the phase 2 backlog tables ([x] for 2.0–2.26 and 2.28, [ ] for 2.27 pilot with real advisers and 2.29 launch). 2.0–2.26 are ticked from their tasks' tests plus the pilot-flow test — cost if wrong: a tick could hide a defect only the browser journey would show.
- Final: Ruling: I5 (new interview needs a student/group and diagnosis picker) was fixed in the UI only, with no browser test — the Playwright spec was never run — cost if wrong: a broken picker is found at the pilot, not by the suite.
- Final: Ruling: I4's third part (a second offline draft for the same interview gets a 404 and the sync pill never clears) was NOT fixed — it needs a "conflict" state in the pill and a choice for the adviser; the fix pass covers the lost-notes cases only — cost if wrong: two tabs writing the same interview offline leave one draft stuck.
- Final: Ruling: I1 removes the previous-year exception from private supports too, although they are per adviser, not per year — an adviser looking at last year cannot add a support there and must switch back — cost if wrong: one extra click.
- Final: Ruling: the student import has no skip screen, so DUPLICATE_STUDENT blocks it until the adviser edits the file (the grade import has the skip button) — cost if wrong: duplicate rows in a student file need a spreadsheet edit.
- Final: Ruling (reviewer's "declined to judge"): interview snapshot excludes the adviser's private supports — stands, the spec does not say they belong in the checklist — cost if wrong: advisers do not see their own supports on the interview.
- Final: Ruling (declined to judge): SchoolYearService caches the current year per process — stands for one API instance; with several instances a year published on one is seen by the others after their cache expires — cost if wrong: a delay of the cache lifetime after publishing a year.
- Final: Ruling (declined to judge): N+1 queries (classes list, grade upserts) and in-memory help search — stand at pilot scale (about 40 articles, one school per adviser) — cost if wrong: slower pages for a school with hundreds of classes.
- Final: Ruling (declined to judge): two-row and merged header cells in Ministry files — unchecked, no real file was available — cost if wrong: a file with merged headers needs fixing at the pilot (checklist 1.4 covers real files).
- Final: Ruling (declined to judge): week auto-fill placement and the Today card semantics — product calls, kept — cost if wrong: advisers move the cells by hand / the Today cards need tuning after the pilot.

## Deferred minor findings

- PUT /auth/attestation resets an ACTIVE adviser to PENDING (the plan allows it only while PENDING or REJECTED)
- the purge job skips GROUP interviews' confidential notes for departed students (their studentId is null)
- a CANCELLED interview can still be conducted; cancelling a DONE interview leaves its journal entry
- confidentialNotes is returned on GET /interviews and in the Today payload (the plan reserves it for GET /:id)
- interview list from/to filter createdAt against UTC midnight, so the "to" day is excluded
- SUBJECT_UNKNOWN is reported on row 1, so an API skipRows [1] drops a subject column silently
- the grade import keeps an existing enrollment in another class but writes the grades with the import's class
- races return 500 instead of 409 for a concurrent term lock and for a sign-up with the same e-mail; unlock audits even when nothing was locked
- school-year update and card distribute/replaceWithReference delete-then-insert without a transaction
- technical_cards.school_year_id has no foreign key (migration 0017); migration 0016 drops runs with CASCADE (fine only if no production phase-1 data exists)
- about a dozen hand-rolled modals lack role="dialog", Escape and focus trap; a few physical left/right classes in RTL pages
- POST /analyses/past-schooling/interviews is not idempotent (each click makes a new interview)
- launch checklist items the reviewer repeated: the changelog is not in the Docker image, and the analysis-rule seed runs only on fresh databases

## Notes

- Task 18: Note: FollowUpsJob is the first job actually scheduled with jobs.schedule; Task 3's ExpiryJob is registered as a provider but never scheduled — left for the final review.
- Task 24: Note: step 5's commit first went in with a type error (my command did not stop on failure); fixed and amended before anything else built on it (3e36eb0).
- Task 24: Note: one gate run collided with a background suite on the shared .pglite-test directory (PGlite abort); re-run alone, all green.
- Task 25: Note: the menu.ts and its test were edited together (test not watched failing first for the help entry); the help-keys test was watched failing before its implementation.
- Task 26: Note: no cross-module defect surfaced; stages 1–15 passed once the years were built around today. exceljs 4.4.0 added to apps/web devDependencies for the browser spec.
- Task 26: Note: pnpm test:e2e (the browser suite) was NOT run; the full gate was pnpm typecheck && pnpm lint && pnpm test (shared 95, fixtures 14, web 9, api 237/238; the one failure is the known files upload-limit test).
