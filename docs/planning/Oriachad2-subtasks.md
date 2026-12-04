# Oriachad 2 — Ordered subtasks (new app)

Source: `Oriachad2-proposal.md` (ideas and fixes) and `Oriachad2-phase0-decisions.md` (decisions).

**Oriachad 2 is a new app, written from scratch.** It reuses the ideas, the feature set and the fixes from today's Oriachad, but none of its code. Advisers start with empty data. Today's Oriachad is frozen until the switch. Everyone moves to Oriachad 2 at the start of a school year (September).

Because the switch happens in September, the phases follow the school calendar: each feature must be live before the month advisers first need it.

Each row lists its dependencies (`← …`). **M** = Must for that release, **S** = Should, **L** = Later.

---

## Phase 0 — Decisions (see decisions file)

0.1 dates & team · 0.3 orientation titles (experts) · 0.8 digitisation ID (Ministry) are still open. 0.9 stack is proposed and confirmed.
- [x] 0.13 Sample Ministry files collected for fixture and parser validation (Phase 1 used generated fixtures; real files gated at 2.6).

---

## Phase 1 — Foundations (no user-facing release)

| # | Task | Dep. | P | Done |
|---|------|------|---|:---:|
| 1.1 | Create the monorepo (web, api, shared packages), lint, formatting, TypeScript strict | 0.9 | M | [x] |
| 1.2 | CI: type-check, unit tests, end-to-end tests, build; blocks merge on failure | 1.1 | M | [x] |
| 1.3 | Environments (dev, staging, production), secrets in environment variables, backups + tested restore | 1.1 | M | [x] |
| 1.4 | Database + migration tooling; base tables: users, establishments, school years, terms, holidays | 1.1 | M | [x] |
| 1.5 | Error codes + Arabic messages + field-level validation (shared schemas used by web and API) | 1.1 | M | [x] |
| 1.6 | Auth: email + password, rotating refresh tokens, revoke at sign-out, reset code (10 min, 5 tries), rate limits | 1.4 | M | [x] |
| 1.7 | Roles `ADVISER` / `ADMIN` and one ownership scope (adviser + year) applied to every query; test per endpoint | 1.6 | M | [x] |
| 1.8 | File storage with type and size limits | 1.3 | M | [x] |
| 1.9 | App shell: Arabic RTL first, responsive (tablet/phone), one menu driven by school type and role (primary: shared modules + term analysis + guidance pathway) | 1.1 | M | [x] |
| 1.10 | Shared print layout (RTL, A4, Ministry header from the school profile) | 1.9 | M | [x] |
| 1.11 | Background job queue in the database + workers (mail, notifications, scheduled jobs); completion notification (in-app bell) | 1.4 | M | [x] |
| 1.12 | ~~Run store: inputs, warnings, results, history; one run at a time per adviser/analysis/term~~ — **superseded 2026-11-13**: analyses are plain feature modules that calculate on request; removed in 2.0 | 1.11 | M | [x] |
| 1.13 | Import pipeline: check every row → full report → all-or-nothing commit; header check; explicit skip; label aliases (adviser-level, admin can make global) | 1.4, 1.5 | M | [x] |
| 1.14 | Usage counters and error tracking | 1.4 | M | [x] |
| 1.15 | Golden fixture school (2 levels, 4 classes, 60 students, known grades and wishes) for analysis tests | — | M | [x] |

---

## Phase 2 — Launch release (live by September)

What an adviser needs from the first day of the year.

### Clean-up
| # | Task | Source | Dep. | P | Done |
|---|------|--------|------|---|------|
| 2.0 | Remove the run store (`apps/api/src/runs/`, `runs` table migration, run e2e tests and test analyses, `markStale` on unlock); keep the job queue | Module 6 "How every analysis works" | 1.12 | M | [x] |

### Accounts and setup
| # | Task | Source | Dep. | P | Done |
|---|------|--------|------|---|------|
| 2.1 | Sign-up: wilaya → commune → establishment, attestation upload, "under review" status page, Arabic emails | 1.1 | 1.6, 1.8 | M | [x] |
| 2.2 | Admin members queue: inline attestation, bulk activate, reject with reason, audit log | 11.1 | 2.1 | M | [x] |
| 2.3 | Subscription: plans, status on profile, reminder 15 days before, read-only on lapse | 1.6 | 2.2 | M | [x] |
| 2.4 | School years, terms, exam dates, holidays (admin publishes); current year switches by itself; read-only past years | 1.5 | 1.4 | M | [x] |
| 2.5 | School profile (contacts, regime, logo, stamp) + staff per year | 1.4 | 1.10 | M | [x] |

### School data
| # | Task | Source | Dep. | P | Done |
|---|------|--------|------|---|------|
| 2.6 | Student import from the Ministry platform file: creates missing classes, reports them first; change class, remove (شطب), restore; archive not delete | 2.2 | 1.13 | M | [x] |
| 2.7 | Classes: head teacher, break slots grid, headcount, quick links | 2.1 | 2.6 | M | [x] |
| 2.8 | Professors: import, coordinator flag, optional contacts, active per year, class assignment, free slots | 2.3 | 1.13 | M | [x] |
| 2.9 | Grade import: exact match (normalised name + birth date), other matches confirmed by adviser and remembered for the year, unknown subject headers mapped, "الإعادة" column, one transaction; spreadsheet grid for corrections | 2.4 | 1.13, 2.6 | M | [x] |
| 2.10 | Grade completeness board + "validate the term" lock (saved results and drafts made before the last grade change show a "data changed" notice) | 2.4 | 2.9 | M | [x] |
| 2.11 | Sensitive-data purge one school year after a student leaves | Decision 0.6 | 2.6 | M | [x] |

### Planning and doing
| # | Task | Source | Dep. | P | Done |
|---|------|--------|------|---|------|
| 2.12 | Reference cards (admin): editor, typed steps with dependencies (manual, open screen, open analysis, check, download, lesson; targets picked from a typed list, never free text), versions + changelog, publish to all / school type / selected advisers with report | 3.4, 11.2 | 1.7 | M | [x] |
| 2.13 | Adviser cards: copy linked to its template (`source`, `version`, `modified`), own steps, clone, create, calendar dates; sign-up copies school-type **and** "all" cards | 3.1, 3.4 | 2.12 | M | [x] |
| 2.14 | Version notice + "reset to reference" (tasks not started only); origin badge | 3.4 | 2.13 | S | [x] |
| 2.15 | Year program: build from reference cards, timeline + list, drag, all statuses, overdue, progress bars | 3.2 | 2.13, 2.4 | M | [x] |
| 2.16 | Tasks: step snapshot at start, explicit "done" with note/date/attachment, re-open, step-less tasks finish with feedback; step status from one plain map (check steps tick themselves, analysis steps are done on "save result" or "finalize") | 4.2 | 2.15 | M | [x] |
| 2.17 | Week program: auto-fill from year program respecting breaks and holidays, drag, custom items, print, ICS | 3.3 | 2.15, 2.7 | M | [x] |
| 2.18 | Activity journal: automatic + manual entries, views, monthly/term/annual reports | 4.3 | 2.16, 1.10 | M | [x] |
| 2.19 | Today home: interviews today, tasks this week/overdue, stale follow-ups, grade import progress, student search | 4.1 | 2.16 | M | [x] |
| 2.20 | Setup wizard checklist (profile → staff → students → classes → professors → year program) | 1.3 | 2.5–2.15 | M | [x] |

### Casework
| # | Task | Source | Dep. | P | Done |
|---|------|--------|------|---|------|
| 2.21 | Diagnosis catalogue (admin) + adviser private supports + "suggest to admin"; inline previews | 5.4 | 1.8 | M | [x] |
| 2.22 | Interviews: scheduled, individual or group, diagnosis → supports → notes → outcome + next step, attendance, per-year numbering, confidential notes hidden from exports, snapshot of catalogue used | 5.1 | 2.21 | M | [x] |
| 2.23 | Offline interview notes (device storage, "not sent" marker, wipe at sign-out, no duplicate on resend) | 5.1 | 2.22 | S | [x] |
| 2.24 | Follow-ups: timeline, new interview from timeline, close with summary, inactivity alerts | 5.2 | 2.22 | M | [x] |
| 2.25 | Guidance groups: create from class/list/diagnosis, page with members, sessions, attendance | 5.3 | 2.22 | M | [x] |
| 2.26 | Past schooling analysis — needs only last year's grades, imported by the adviser. Brings forward from phase 3: the shared condition model (average bands, AND/OR) and a small rule table where **every rule points to a diagnosis** of the catalogue; conditions edited from the admin diagnosis page; findings carry the diagnosis copy and become groups or interviews | Module 6 | 1.15, 2.9, 2.21, 2.22, 2.25 | S | [x] |

### Launch
| # | Task | Dep. | P | Done |
|---|------|------|---|------|
| 2.27 | Pilot with a few advisers on the previous year's files (spring/summer) | all M above | M | [ ] |
| 2.28 | Help articles for every launch screen; contextual "?" | — | M | [x] |
| 2.29 | Launch in September; announce the switch; old app stays read-only for past years | 2.27 | M | [ ] |

---

## Phase 3 — Term analysis (live before term 1 ends, ~December)

| # | Task | Source | Dep. | P |
|---|------|--------|------|---|
| 3.1 | Extend the `analysis_rules` table and condition model from 2.26 to term analysis (rules per analysis, scoped by school type and level, each linked to a diagnosis) | Module 6 | 2.26 | M |
| 3.2 | Shared calculators as pure functions in `packages/shared/src/domain`: averages with coefficients (missing mark → incomplete, never 0), rates, ranks, age at reference date | Module 6 | 1.15 | M |
| 3.3 | Readiness checks: one pure `readiness()` per analysis + a shared readiness block on the page (each problem links to its fix screen) | Module 6 | 3.2 | M |
| 3.4 | Orientation centre shell; shared page layout (readiness → summary → details), "why" line on every result; saved results (`analysis_snapshots`: summary + findings with a copy of each diagnosis, dated) and diff with the previous saved result; past years show saved results only (no recalculation) | 6 | 3.3 | M |
| 3.5 | Results → proposals → actions (group, interview, review card), linked to the saved result or draft; regenerating never touches what the adviser created | Module 6 | 3.4, 2.22, 2.25 | M |
| 3.6 | Term analysis (TCE003/004/005, one analysis for T1, T2, T3, annual): dashboard, official report, Excel; T2 reads T1 from grades | 6.2 | 3.1–3.5, 2.10 | M |
| 3.7 | Guidance pathway (TCG001): always-live stats on student/class/school pages | Module 6 | 2.24 | M |
| 3.8 | Follow-up cards (class/level/stream/subject/school) with comparisons and "open X to fill this" | 7.2 | 3.6 | S |
| 3.9 | Student 360 (tabs filled as modules arrive) + printable summary | 7.1 | 3.6 | S |
| 3.10 | Review cards: batch, day-by-day timetable, PDF per student, impact view | 6.7 | 3.6 | S |

---

## Phase 4 — Orientation (live by January–February)

Order follows the data flow: desires → stream fit → organization → distribution.

| # | Task | Source | Dep. | P |
|---|------|--------|------|---|
| 4.1 | Desires: grid entry (one save per class), Excel template export/import, completeness, validation, printable form | 6.1 | 1.13 | M |
| 4.2 | Stream configs (stream → key subjects + coefficients) per level (admin) | 11.3 | 3.1 | M |
| 4.3 | Pre-orientation (stream fit and distribution, merged with 4.5 on 2026-12-04): stations ف1 (T1) and ف2 (T1+T2), as a draft (generate → edit → finalize → reopen); explained proposals, seats typed by the adviser (4AM and 1AS), weakest-out allocation, repeaters and leavers kept apart, cut-offs, overrides with reason, unsaved «what if» on seats, ف1 → ف2 diff, card part, minutes | 6.3, 6.4 | 4.1, 4.2, 0.3 | M |
| 4.4 | Educational organization (T1 or T1+T2): counts promotions from the level below, rate per target stream, scenarios, apply, print | 6.5 | 3.2 | M |
| 4.5 | ~~Stream distribution~~ — merged into 4.3 (2026-12-04). Its saved "scenarios" are replaced by the unsaved «what if» on seats. | 6.4 | — | — |

---

## Phase 5 — Councils and post-school (live by May)

| # | Task | Source | Dep. | P |
|---|------|--------|------|---|
| 5.1 | Class councils (4AM and 1AS, one module): wizard prepare → study → close, closed councils protected on the server, re-open with reason, per-class minutes, appeals, parent letters | 6.6 | 4.3 | M |
| 5.2 | Year rollover assistant: promotions from council decisions and final averages, re-implement permanent cards, carry open follow-ups (needed in September of year 2) | 1.5 | 5.1, 2.24 | M |
| 5.3 | University catalogue (yearly import) + proposals: estimate source, expected/real BAC, margins, near misses | 9.1 | 3.2 | S |
| 5.4 | Vocational catalogue (yearly import) + proposals: any level, filters, expired sessions hidden, pre-filled from wishes and council | 9.2 | 5.1 | S |

---

## Phase 6 — Outputs and content

| # | Task | Source | Dep. | P |
|---|------|--------|------|---|
| 6.1 | Documents centre: one place for all documents, reprint from saved results and finalized drafts | 10.1 | 1.10, 3.4 | S |
| 6.2 | Statistics: charts, year-over-year, activity stats from the journal | 10.2 | 2.18 | S |
| 6.3 | Admin usage dashboard per reference card and version | 11.2 | 1.14 | S |
| 6.4 | Lesson plans: library, create/clone in rich editor, defaults at sign-up | 8.1 | 1.8 | S |
| 6.5 | Session delivery: classes, attendance, duration, photo; coverage per class | 8.2 | 6.4, 2.18 | S |
| 6.6 | Announcements: targeted, scheduled, shown once | 12.1 | 1.11 | S |
| 6.7 | Support tickets (two-way, auto context) | 12.2 | — | S |
| 6.8 | Help centre (videos, FAQ), about page with changelog, public site | 12.3 | 2.28 | S |

---

## Later

| # | Task | Source |
|---|------|--------|
| L.1 | Email verification at sign-up | 1.1 |
| L.2 | Offline mode beyond interview notes | Principle 6 |
| L.3 | Automatic card updates / side-by-side compare | 3.4 |
| L.4 | Lesson-plan version notices | 8.1 |

---

## Acceptance tests carried over from the old app

The new analyses must not repeat today's bugs. Each of the 19 bugs (plus the 3 extra defects) in `Oriachad2-phase0-decisions.md` becomes a golden test on the fixture school (1.15), written with the analysis that owns it:

| Bugs | Test lives with |
|------|-----------------|
| 1, 2, 3 | 2.26 Past schooling, 3.5 actions (one group per rule) |
| 5, 6 + age, extra: 0%/100% comparison | 3.2 calculators, 3.6 term analysis |
| 4, 7, 8 | 4.3 pre-orientation (stream fit) |
| 9, 10, 11, 12 + extra: failed students distributed | 4.3 pre-orientation (distribution, merged from 4.5) |
| 13, 14, 15, 16 | 4.4 educational organization |
| 17, 18 | 5.1 class councils |
| 19 + extra: transactions | not applicable (no placeholder script; each saved result, draft and finalize is written in one transaction) |
