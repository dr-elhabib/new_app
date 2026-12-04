# Oriachad 2 — Phase 0 decisions

Tracks the Phase 0 tasks from `Oriachad2-subtasks.md`.

| # | Decision | Status | Owner |
|---|----------|--------|-------|
| 0.1 | Dates and team size per phase | Open | Author |
| 0.2 | List of the 19 script bugs | **Done** (below) | — |
| 0.3 | Title ↔ algorithm mapping for TCO001–004 | **Resolved 2026-12-04** (pre-orientation spec): the old titles are dropped; the stations are ف1 (T1) and ف2 (T1+T2), each running stream fit then distribution in one workspace; the final orientation uses annual averages, in the class council (5.1). | — |
| 0.4 | Source of 4AM stream capacities | **Decided 2026-11-11:** the adviser enters capacity per stream (as given by the receiving lycées or directorate). 1AS keeps capacities from the educational organization (6.5). **Amended 2026-12-04:** 1AS capacities are typed by the adviser too, per target option, like 4AM (pre-orientation spec §7.1). | — |
| 0.5 | What primary-school advisers use | **Decided 2026-11-11:** shared modules + term analysis (TCE003–005) + guidance pathway (TCG001). No stream orientation, councils, desires or post-school. | — |
| 0.6 | Retention period for sensitive personal data | **Decided 2026-11-11:** purged one school year after the student leaves the school (health, needs, orphan status, confidential interview notes). | — |
| 0.7 | Subscription enforcement in phase 1? | **Decided 2026-11-11:** yes, moved to phase 1 (read-only on lapse, reminder 15 days before). | — |
| 0.8 | Digitisation ID in grade sheets | Open — external | Ministry |
| 0.9 | Tech stack for the new app | **Proposed** (below) — confirm | Author |
| 0.10 | Old advisers' data | **Decided 2026-11-11:** start fresh. No data is moved; advisers re-import the Ministry files. | — |
| 0.11 | Today's Oriachad during the build | **Decided 2026-11-11:** frozen, no changes. ⚠ Its known security holes (public `/users/**`, hard-coded secrets, password hash in responses) and the closed-council wipe stay live until the switch. | — |
| 0.12 | How advisers move | **Decided 2026-11-11:** everyone switches at the start of a school year (September); the old app stays read-only for past years. | — |
| 0.14 | Analysis engine or plain modules? | **Decided 2026-11-13:** plain feature modules, no run engine (see 0.14 below) | — |

**Oriachad 2 is a new app** (decided 2026-11-11): new code, same ideas and fixes as the proposal. Nothing from today's code base is reused. The proposal's "Out of scope: rewriting the app", "Technical foundation" and "Data migration" sections no longer apply and need rewriting.

---

## 0.9 — Proposed stack

| Layer | Choice | Why |
|-------|--------|-----|
| Language | TypeScript everywhere | One language for web, API and workers; the import checks and validation rules are written once and shared |
| Web | Next.js + React, Tailwind (RTL), installable PWA | The team already uses Next.js; PWA + IndexedDB gives offline interview notes |
| API | NestJS (modules match the proposal's modules) | Structured like Spring Boot (modules, guards, DI), so the single ownership check is one guard |
| Database | PostgreSQL + Drizzle ORM and migrations | `JSONB` for run inputs and "why" explanations; transactional migrations; `SKIP LOCKED` for the job queue; row-level security available for the per-adviser scope |
| Jobs | pg-boss (queue stored in PostgreSQL) | The proposal's "queue in the database" with no extra service |
| Validation | Zod schemas in a shared package | Same rules on the import report screen and on the server |
| Excel | ExcelJS | Reads the Ministry exports; writes templates with drop-downs |
| Tests | Vitest (unit + golden fixture), Playwright (end-to-end) | Fast, TypeScript-native |
| Repo | pnpm workspace + Turborepo | web, api, shared packages in one repo |

**Trade-off.** If the people writing the backend are much stronger in Java than in TypeScript, keep **Spring Boot + PostgreSQL** for the API and Next.js for the web. That costs the shared validation package; the rest of the plan stays the same.

---

## 0.14 — No generic analysis engine

**Decided 2026-11-13.** The run store built in phase 1 (1.12: analysis registry, `runs` table, background `run.execute` worker, `STALE` status) is removed before any analysis uses it (backlog 2.0). Each analysis is an ordinary feature module:

- a **pure calculation** in `packages/shared/src/domain/<analysis>/` (data in → results, findings with value/rule/threshold, warnings out), tested on the golden fixture school;
- a **service** that loads the data in a few queries and calls it;
- a **page** with three blocks: readiness → summary → details.

Live analyses (past schooling, term analysis, guidance pathway) calculate on request; "Save result" stores a dated copy (`analysis_snapshots`) for reports and the journal. Orientation work (stream fit, organization, distribution, councils) is a draft: generate → edit → finalize, with a "data changed → regenerate" notice instead of a stale status. Task steps never run analyses: `OPEN_ANALYSIS` steps are done when the result is saved or the draft finalized, and `CHECK` steps tick themselves.

**Why.** No analysis was registered yet, so removal is cheap. One school's data takes milliseconds to process, so a queue, run statuses and "stale" only add waiting and concepts advisers must learn. The import registry stays: it has three real users and a shared check → commit flow.

**Past years (decided 2026-11-13).** A past year's analyses are history only: the page shows the results saved that year and the finalized drafts, never a recalculation with today's rules or code. Rule tables therefore need no year column. Current-year analyses may read last year's data as an input.

**Fallback.** If one analysis proves too slow for a large school, that analysis alone moves to a pg-boss job.

## 0.2 — Script bugs in today's app → acceptance tests for the new analyses

Since the old app is frozen and its code is not reused, these bugs are not "fixed". Each one becomes a golden test the new analyses must pass (see the last section of `Oriachad2-subtasks.md`).

Source: `oriachad/docs/scripts/README.md` and the per-script files. Spot-checked in the code on 2026-11-11: #1 (`TCE002Script.java:140, 238` pass `currentYear.getId()` twice), #17 (`TCO013ExecutionService` sets CLOSED with no guard on run), and the TCO006 table collision (`TCO006EducationalOrganizationSpeciality` maps to `tco_005_…`).

| # | Script | Defect | Effect |
|---|--------|--------|--------|
| 1 | TCE002 | Passes the year id where the adviser id is expected (`getAverageSubjectStudent/Classe/Level/Speciality`) | Student, class, level and stream diagnoses almost never fire |
| 2 | TCE002 | Professor condition uses the whole subject's average, not the professor's classes | Every professor of a subject gets the same diagnosis |
| 3 | All with groups | `saveGroups` finds the group by script code only | Several group rules overwrite each other in one group |
| 4 | TCO001, TCO004 | `establishmentBooleans` never initialised per condition | Crash (NPE) as soon as a school-level rule exists |
| 5 | TCO001–006 | `Long` ids compared with `==` | Matching silently fails for ids above 127 |
| 6 | TCO001–006 | Missing grade read as 0 (`orElse(0.0)`) | Stream averages and pass/fail drop for students with a missing mark |
| 7 | TCO001, TCO004 | Level diagnosis saved with type `classe` | Level results filed as class results |
| 8 | TCO001, TCO004 | Subject condition uses `average` as both min and max | "Between" rules don't work for subjects |
| 9 | TCO002, TCO003 | Priority queue reversed; `peek()` returns the best student | When a stream is full, the strongest admitted student is pushed out |
| 10 | TCO002, TCO003 | Student-condition result ignored | Every student gets every diagnosis and group |
| 11 | TCO002, TCO003 | "Out of system" students saved as `failed` | Repeaters and leavers mixed |
| 12 | TCO002, TCO003 | Capacity ≤ 0 → `queue.peek()` is null | Crash (NPE) |
| 13 | TCO005, TCO006 | `distributeStudents` result discarded | Students moving up from the level below are lost |
| 14 | TCO005, TCO006 | Rate filtered on source stream, not target | Every target stream gets the same count |
| 15 | TCO005, TCO006 | Condition methods never called | No diagnoses produced |
| 16 | TCO005, TCO006 | `count % maxStudents` with `maxStudents = 0` | Division by zero |
| 17 | TCO013, TCO014 | No CLOSED guard on `run` | A re-run wipes a closed council |
| 18 | TCO013 | `successPercentage` used as an average threshold; capacities ignored | Proposals ignore capacity |
| 19 | DepartmentalCouncilLYC | Same title as TCO014, does nothing | Duplicate, confusing entry (removed) |

### Other defects named in the proposal, outside the 19

These are tracked by other subtasks, so the "19 bugs" count stays correct.

| Defect | Script | Covered by |
|--------|--------|------------|
| TCO006 writes into TCO005's table; level table misnamed `tco_0066_…` | TCO005/006 | 1.17 |
| Age computed from today, not the reference date | all | 1.18 |
| Repeats ("الإعادة") not imported | grades import | 1.16 |
| Last-year comparison shows 0% / 100% per subject | TCE003/004 | 1.19 (add) |
| TCE004 silently depends on TCE003 having run | TCE004 | 3.9 |
| Failed students also distributed; settings mix current vs target stream | TCO002/003 | 1.19 (add) / 3.12 |
| Arbitrary fallback to the first stream; general average instead of stream averages | TCO013/014 | 3.13 |
| `@Transactional` on `run()` ineffective (self-registration bypasses the proxy) | engine | 1.19 (add) |
| TCG001 run step does nothing | TCG001 | 3.15 |

**Decided 2026-11-11:** the three items marked "1.19 (add)" join the 19 as golden tests. The "Covered by" numbers above refer to the earlier in-place plan; the new owners are listed in `Oriachad2-subtasks.md`.
