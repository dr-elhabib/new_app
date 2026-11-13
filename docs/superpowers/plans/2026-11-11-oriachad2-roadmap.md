# Oriachad 2 — Delivery Roadmap (plan of plans)

**Spec:** `docs/planning/Oriachad2-proposal.md` (what to build), `docs/planning/Oriachad2-subtasks.md`
(ordered backlog, task numbers used below), `docs/planning/Oriachad2-phase0-decisions.md` (decisions).

The app is 12 modules across 6 releases. That is too much for one implementation plan, so it is split
into **14 plan units**. Each unit produces working, tested software on its own and gets its own
step-by-step plan in `docs/superpowers/plans/`. A unit's plan is written **just before it starts**, from
the real interfaces the earlier units shipped — not now, from guesses.

Only **P1 — Foundations** is planned in detail today:
`docs/superpowers/plans/2026-11-11-phase1-foundations.md`.

---

## 1. Plan units in build order

| Unit                             | Release | Backlog tasks   | Delivers                                                                                                                                                                                                                                | Needs                                                                     |
| -------------------------------- | ------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **P1 Foundations**               | 1       | 1.1–1.15        | Running monorepo, CI + e2e, deploy images, backups, auth, roles + ownership scope, file storage, app shell, print layout, job queue + notifications, run store (removed in 2.0), aliases, import pipeline, usage + error tracking, golden fixture school | —                                                                         |
| P2a Accounts & setup             | 2       | 2.1–2.5         | Sign-up (wilaya → commune → establishment, attestation), admin members queue, subscription (read-only on lapse, 15-day reminder), school years/terms/holidays admin, school profile + staff                                             | P1                                                                        |
| P2b School data                  | 2       | 2.6–2.11        | Student, professor and grade imports on real Ministry files (first users of the P1 pipeline), classes, grade grid + term lock, sensitive-data purge                                                                                     | P1, P2a, **sample files (0.13)**                                          |
| P2c Planning & doing             | 2       | 2.12–2.19       | Reference cards + adviser copies, year/week program, tasks, journal, Today home                                                                                                                                                         | P2a, P2b (classes, breaks)                                                |
| P2d Casework                     | 2       | 2.21–2.26       | Diagnosis catalogue, interviews (+ offline notes S), follow-ups, groups, past schooling TCE002 (S)                                                                                                                                      | P2b; TCE002 also needs P3a calculators — moves to P3a if P3a is not ready |
| P2e Launch readiness             | 2       | 2.20, 2.27–2.29 | Setup wizard, help articles, pilot on last year's files, launch                                                                                                                                                                         | P2a–P2d                                                                   |
| P3a Analysis foundations         | 3       | 3.1–3.5         | Rule tables, pure calculators, readiness checks, Orientation centre page layout + saved results, results → actions                                                                                                                      | P2d                                                                       |
| P3b Term analysis & pathway      | 3       | 3.6–3.7         | TCE003/004/005 parameterised, TCG001 live stats                                                                                                                                                                                         | P3a                                                                       |
| P3c Analysis follow-ons (Should) | 3       | 3.8–3.10        | Follow-up cards, Student 360, review cards                                                                                                                                                                                              | P3b                                                                       |
| P4a Desires & stream configs     | 4       | 4.1–4.2         | Desire grid + Excel template, stream configs                                                                                                                                                                                            | P1 imports, P3a rule tables                                               |
| P4b Orientation analyses         | 4       | 4.3–4.5         | Stream fit, educational organization, stream distribution                                                                                                                                                                               | P4a, **0.3 answered**                                                     |
| P5a Councils & rollover          | 5       | 5.1–5.2         | Class councils (closed = protected), year rollover assistant                                                                                                                                                                            | P4b                                                                       |
| P5b Post-school (Should)         | 5       | 5.3–5.4         | University + vocational catalogues and proposals                                                                                                                                                                                        | P3a, P5a                                                                  |
| P6 Outputs & content             | 6       | 6.1–6.8         | Documents centre, statistics, usage dashboard, lesson plans, announcements, tickets, help centre                                                                                                                                        | P1, P2c                                                                   |

Golden tests for the 22 old-app bugs live with the unit that owns the analysis, as listed at the end of
`Oriachad2-subtasks.md`. All of them run against the P1 golden fixture school.

## 2. Calendar (my proposal — decision 0.1 is still open)

Launch is fixed to a September by decision 0.12. The nearest realistic one is **September 2027**.

| Window              | Units                                  | Hard date                                                  |
| ------------------- | -------------------------------------- | ---------------------------------------------------------- |
| Nov 2026 – Jan 2027 | P1                                     | Release 1 gate by **31 Jan 2027**                          |
| Feb – May 2027      | P2a → P2b → P2c ∥ P2d                  | Launch scope code-complete **31 May 2027**                 |
| Jun – Aug 2027      | P2e pilot on 2026/27 files; P3a starts | Launch **September 2027**                                  |
| Sep – Nov 2027      | P3a, P3b (P3c if time)                 | Term analysis live before term 1 ends (**early Dec 2027**) |
| Dec 2027 – Jan 2028 | P4a, P4b                               | Orientation live by **February 2028**                      |
| Feb – Apr 2028      | P5a, P5b                               | Councils live by **May 2028**                              |
| Through 2027/28     | P6 items between the above             | —                                                          |

Rule from the proposal: if a release slips, its **Should** items move to the next release; **Must**
items and dates do not move. No release ships during term-end import weeks or June councils.

## 3. What this replan changes from today's documents

1. **Plan units, not phases.** Phase 2 (29 tasks) was one block; it is now five units, so P2c and P2d
   can run side by side after P2b.
2. **The "real Ministry files" gate moves from Release 1 to P2b.** P1 builds the generic import
   pipeline, but no import kind (students, grades) exists until P2b. P1's gate is the pipeline passing
   its tests on synthetic sheets that copy the Ministry quirks (title rows, comma decimals, Arabic
   spelling variants).
3. **New Phase 0 task 0.13 — collect real, anonymised Ministry export files** (students, grades,
   professors; one middle school and one lycée; at least two terms). P2b cannot start without them.
   Owner: author. Due before P1 ends.
4. **TCE002 (2.26) depends on the P3a calculators.** It stays a Should in Release 2, but only if P3a
   has started; otherwise it ships with P3b.
5. **Primary-school levels** (1AP–5AP) are added in P1. Today primary has an empty level list, and
   decision 0.5 gives primary advisers term analysis, which needs levels.
6. **Documents to rewrite** (decisions file says so): the proposal's "Technical foundation" and
   switch-over sections. Done as the last task of P1, once the foundations are real.
7. **No analysis engine (2026-11-13).** The P1 run store (registry, `runs` table, run queue) is removed
   in task 2.0 (done: `f33259a`) before any analysis used it. Each analysis is a plain feature module: a pure calculation
   in `packages/shared/src/domain`, a service that loads data and calls it, and a page (readiness →
   summary → details). Live analyses calculate on request and store a dated result only on "Save result";
   orientation work is a draft (generate → edit → finalize). Task steps link to analyses and never run
   them. Past years are history only: saved results and finalized drafts, never recalculated. See the
   proposal, Module 6 "How every analysis works" and 4.2.

## 4. Open decisions that block a unit

| Decision                                                 | Blocks                                                               | Needed by              |
| -------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------- |
| 0.1 dates and team size                                  | the calendar above                                                   | now                    |
| 0.9 stack confirmation (the repo already uses it)        | everything — P1 assumes it is confirmed                              | now                    |
| 0.13 sample Ministry files (new)                         | P2b                                                                  | 31 Jan 2027            |
| Hosting provider for staging and production              | P1 Task 3 deploy step only (images and backups are built either way) | before Release 2 pilot |
| 0.3 orientation titles ↔ algorithms                     | P4b                                                                  | Dec 2027               |
| 0.8 digitisation ID                                      | nothing (name + birth-date matching is the plan); would simplify P2b | —                      |
| Dependency versions: the pinned set dates from late 2024 | nothing, but upgrading majors gets costlier as code grows            | before P2a             |
