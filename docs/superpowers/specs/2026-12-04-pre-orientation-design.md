# Pre-orientation (التوجيه المسبق) — design

> Status: draft for approval · 2026-12-04
> Sources: old app `oriachad/oriachad-backend/.../actions/scripts/TCO001–004Script.java`, `oriachad/docs/scripts/TCO00{1,2}.md`,
> `oriachad/docs/features/20-orientation-scripts.md`; new app `docs/planning/Oriachad2-proposal.md` §6.1, 6.3, 6.4,
> `docs/planning/Oriachad2-subtasks.md` tasks 4.1–4.3 and 4.5, `docs/analyses/adding-an-analysis.md`.
> Decisions marked **(user)** were taken by the product owner in the design conversation; **(call)** marks the author's
> calls, open to correction.

---

## 1. Intent

Each middle-school adviser (4AM) and secondary-school adviser (1AS) has to produce a pre-orientation twice a year:
after term 1, and after term 2. The work answers two questions:

1. Which stream does each student's file point to, given their wishes and their averages in each stream's key subjects?
2. Given the seats available next year, who actually gets a seat in which stream?

The adviser has to defend the result to parents, the director and the class council. So every proposal and every
placement must carry a "why" line, and every manual change must carry a reason.

The old app did this in four scripts built on two algorithms, reachable only from a hidden task step. Its distribution
evicted the **strongest** admitted student when a stream was full, counted missing marks as 0, crashed in several
cases, and silently dropped students who had no wishes. The new app replaces all four with one workspace.

## 2. What the old app did (summary of the analysis)

| Algorithm | Old scripts | What it computed |
|---|---|---|
| Stream fit | TCO001 (T1), TCO004 (T1+T2) | Per student with ≥ 1 wish, per configured target stream: profile average = Σ(mark × coef) / Σ coef over the stream's key subjects. Ranks the streams, links them to wish order, evaluates admin conditions, and produces diagnoses and automatic groups. **It never proposed a stream.** |
| Distribution | TCO002 (titled "term 2" but reads T1), TCO003 (T1+T2) | Below the admission average → repeater (age and repeats within limits) or out of system. Capacity = maxStudents × classes − repeaters − transfers. Fill streams in wish order with eviction. Leftovers are "not oriented". |

Defects confirmed in the code. Each one becomes a golden test (§9):
- The priority queue is reversed, so `peek()` returns the best student (`TCO002Script.java:327–328, 378`).
- Repeaters also enter the distribution. Out-of-system students are saved as `failed` (`:277`).
- A missing mark or average counts as 0 (`:166, :540`). `Long ==` id comparisons (`:168, :195`).
- A capacity ≤ 0 makes `peek()` return null, which crashes the run.
- **Not in the old docs:** wish order is sorted with `comparingInt` on an `Integer order` that is `null` for streams
  the student did not rank (`:351`). This crashes the run whenever a student did not rank every configured stream.
  When it does not crash, a student can be placed in a stream they never asked for.
- Capacity subtracts the *source* level's repeaters from the *target* level's seats. A 4AM repeater does not take a
  1AS seat.
- Age is computed from today's date. Students without wishes are skipped silently. Student-condition results are
  ignored, so every student gets every diagnosis.
- TCO001: an establishment condition crashes the run (NPE), "between" does not work on subject conditions, and level
  diagnoses are saved as class diagnoses.

## 3. Goals, non-goals, anti-goals

**Goals**
- One "التوجيه المسبق" workspace with two stations **(user)**:
  - **ف1** uses term-1 results.
  - **ف2** uses the term-1 and term-2 results.
- Each station runs two stages in sequence **(user)**:
  1. a stream proposal for each student,
  2. a distribution by seats.
- Explained results, overrides with a reason, a draft lifecycle (generate → edit → finalize), and official minutes
  (محضر).
- The full rules engine extended to orientation, producing diagnoses and proposed groups **(user)**.
- The two prerequisites that do not exist yet:
  - student desires,
  - admin stream profiles (key subjects, coefficients, default threshold).
- Works with 1,000+ advisers active at the same time (§8).

**Non-goals**
- Final orientation on annual averages. It belongs to the class council (phase 5), which will read the finalized ف2
  draft and reuse the same pure functions **(user)**.
- Educational organization (task 4.4). Capacities are always typed by the adviser, for 4AM and 1AS alike **(user)**.
  This amends decision 0.4.
- Primary schools (decision 0.5). BEM (شهادة التعليم المتوسط) marks.
- A printable wish form per student (later).

**Anti-goals** (a failure even if it "works")
- Any student silently missing from the result.
- A missing mark treated as 0.
- A placement that evicts a stronger student in favour of a weaker one.
- A finalized draft changed by a re-run.
- One adviser seeing or locking another adviser's data.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen, user)** | One workspace. **One draft per station** holds the proposal, the distribution, the diagnoses and the overrides. One finalize, one minutes. | Matches "both together" and the term-analysis pattern. The draft payload is larger. |
| B | Two chained analyses (STREAM_FIT, then STREAM_DISTRIBUTION), each with its own draft. | Mirrors the old plan's tasks 4.3/4.5. The adviser finalizes twice and prints two minutes, and any change to the fit invalidates the distribution. |
| C | Like A, with results in relational tables. | Easier to query per student. More tables and migrations, and it departs from the dated-JSON pattern of the term analysis. |

Consequence: `AnalysisCode.STREAM_FIT` names the whole workspace. `STREAM_DISTRIBUTION` is removed from the enum and
from `CardStepTargetPicker.tsx` (it has no other users) **(call)**.

## 5. Part 1 — Student desires (الرغبات)

- **Who and where:** 4AM and 1AS classes of the adviser's current year. Orientation menu → "الرغبات" → class.
- **A wish is not a stream (user).** A wish picks an **orientation option** (§6): a target stream, a vocational-education
  option (تعليم مهني) or a vocational-training option (تكوين مهني). The old app modelled this the same way:
  `GuidanceSpeciality.type`.
- **Grid entry:** one row per student, one column per wish rank (1…k), each cell a drop-down of the options allowed
  for the student's level and source stream (§6). The whole class is saved in one request, in one transaction.
- **Excel:** export a class template (pre-filled names, with drop-downs), then import it through the existing import
  registry (check → commit flow).
- **Validation:**
  - no stream twice for the same student,
  - ranks are contiguous from 1,
  - only allowed options.
  
  Minimum count = 1 **(call)**.
- **Completeness:** "38/40" per class, listing the students who have no wishes.
- **Storage:** `desires(adviser_id, school_year_id, student_id, rank, option_id, updated_at)`, unique on
  (adviser, year, student, rank) and on (adviser, year, student, option).

## 6. Part 2 — Orientation options and stream profiles (admin)

**Orientation options**: what a student may wish for after a given level and source stream.

> **Depends on** `2026-12-04-streams-and-specialties-design.md` (approved). That design provides the `specialties`
> catalogue (with `stream_id`), each adviser's offered specialties (`adviser_specialties`), and the stream name
> «الهندسة» for `TM` everywhere.

- `orientation_options(id, level_code, source_stream_code NULL, type 'STREAM'|'VOCATIONAL_EDUCATION'|'VOCATIONAL_TRAINING', target_stream_id NULL FK streams, target_specialty_id NULL FK specialties, name_ar, order_index)`
- For `STREAM` options, `target_stream_id` is required. `target_specialty_id` is set when the target stream has
  specialties, and must belong to that stream. Both are empty for vocational options.

**Specialties replace their stream (user).** When a target stream has specialties (`TM` الهندسة, `LE` لغات أجنبية), the
catalogue lists **one option per specialty** in `specialties`, and none for the bare stream. Each option is always
displayed with its stream, for example «هندسة مدنية — تابعة لشعبة الهندسة». Streams without specialties (`ST`, `L`,
`SE`, `M`, `GE`, `LP`) stay a single option.

**What the school offers (from the specialties design).**
- In the 1AS → 2AS wishes, the grid shows by default only the specialty options the adviser's school offers
  (`adviser_specialties`).
- The adviser may switch on an unoffered specialty option for this year, for students who will transfer to another
  lycée, and type its seats in the settings (§7.1). Seats of an option left off are 0 **(call)**.

**Unit of everything in §7 = the STREAM option.** Each option has its own profile, threshold, seats, wish, proposal,
placement, cut-off and why line. "Target stream" in §7 means such an option. Totals per stream (the STREAM card,
STREAM rules, minutes headings) add up the parent stream's options.

**No production data (user):** schema changes are single migrations on a re-seedable database.

Examples:
- 4AM (source NULL) → `ST` (جذع مشترك علوم وتكنولوجيا), `L` (جذع مشترك آداب), «التكوين المهني», «التعليم المهني».
- 1AS `ST` → `SE`, `M`, `GE`, and each `TM` specialty (+ vocational options).
- 1AS `L` → `LP`, and each `LE` specialty (+ vocational options).

**Stream profile**: only for `STREAM` options. It says how the student is judged for that stream.

- `stream_profiles(option_id, default_threshold, updated_at)`
- `stream_profile_subjects(option_id, subject_code, coefficient)`

Vocational options have no profile and no threshold. Both lists live on admin pages under `/admin`. The admin page
can copy a profile from a sibling specialty, because specialties of one stream often share subjects and coefficients
**(call)**.

No option list or coefficient values are invented in seeds. If a STREAM option lacks a profile, readiness blocks the
run. Content comes from the domain experts **(call)**.

## 7. Part 3 — The pre-orientation workspace

### 7.1 Adviser settings (per school year, shared by both stations)

- **Per (level, source stream):**
  - `admissionAverage` (معدل القبول),
  - `maxAge`,
  - `maxRepeats`.
- **Per target stream:**
  - `classes`,
  - `maxPerClass`,
  - `reservedSeats` (repeaters of the receiving level plus incoming transfers),
  - an optional `threshold` that overrides the profile default. The minutes state that it was changed.
- **Seats** = classes × maxPerClass − reservedSeats. A value ≤ 0 means **0 seats**, never a crash, and readiness warns.

Each draft keeps a copy of the settings it used.

### 7.2 Inputs per station

| | ف1 | ف2 |
|---|---|---|
| Subject mark | T1 mark | mean of the T1 and T2 marks |
| General average | resolved T1 average (`term-average.ts`: official sheet, else complete computed) | mean of the resolved T1 and T2 averages |

If any part is missing, the value is **unknown (null)**, never 0. For stream profiles, `weightedTermAverage` must have
`complete === true`; a missing mark in any profile subject makes that profile average `null` and marks the student
**INCOMPLETE** (§7.3).

### 7.3 Stage 0 — classification (before any proposal)

| Status | When |
|---|---|
| `NO_WISHES` | No desires. Listed; not distributed. |
| `INCOMPLETE` | General average unknown, or a profile needed by the proposal is unknown. Listed with what is missing; not distributed until fixed. |
| `EXPECTED_REPEAT` | General average < admissionAverage, age at the reference date ≤ maxAge, and previous repeats **<** maxRepeats **(user)**. Example: with maxRepeats = 1, a student who already repeated once may not repeat again. Not distributed; vocational wishes are not proposed **(user)**. |
| `EXPECTED_LEAVE` | General average < admissionAverage and over a limit. Not distributed. **Proposal = the first vocational wish** in rank order, if any **(user)**. Otherwise "بلا اقتراح". |
| `NO_STREAM_WISH` | Average ≥ admissionAverage but only vocational wishes. Listed in readiness; not distributed **(call)**. |
| candidate | Everyone else goes to stage 1. |

- **Previous repeats:** `enrollments.repeat_count` must mean repeats **before** this year. The builder checks the
  import and documents it.
- **Vocational options have no seats.** They are not distributed; the minutes list them per option **(call)**.

Repeat and leave are **estimates**, because the final decision is the council's. The adviser can move any
`EXPECTED_REPEAT` or `EXPECTED_LEAVE` student out of these lists with a reason (`STATUS` override, which treats the
student as a normal `candidate` in stages 1 and 2) **(call, user did not object)**.

**Age reference date** = 31 December of the school year's first calendar year **(call; to confirm with experts)**.

### 7.4 Stage 1 — proposal (rule A, user)

> **Vocational wishes (user):** vocational options (تعليم/تكوين مهني) are only for students below the adviser's
> **`admissionAverage`** (default 10), and among those, only for `EXPECTED_LEAVE` students (§7.3). For a candidate
> (at or above the line), vocational wishes are stored and shown but **skipped** in the walk below. They do not stop
> it.

- Walk the candidate's **stream** wishes in rank order. The proposal is the **first wish whose profile average ≥ its threshold**
  (inclusive).
- If an earlier wish's profile is unknown, stop: the student is `INCOMPLETE`. A later wish is never proposed past an
  unknown one **(call)**.
- If no wish qualifies: `NO_PROPOSAL` ("بلا اقتراح، يُحال إلى مقابلة"). The student still takes part in round 2 (§7.5).
- **Why line:** one line per wish, showing its profile and its threshold, with the proposed wish marked. For example:
  `ر1 ST 11.40 < 12.00 ✗ · ر2 L 13.10 ≥ 11.00 ✓ ← المقترح`.
- **Overrides (user):** the adviser may set any option allowed for the student's level and source stream, whether a
  stream or a vocational option, with a reason.
  - This includes options the student never wished for, and students in any status (`NO_WISHES`, `INCOMPLETE`,
    `EXPECTED_*`, `NO_STREAM_WISH`).
  - The minutes mark such a line «خارج الرغبات».
  - A `PROPOSAL` stream override counts as the student's first satisfied wish in the distribution (it competes by priority and can be displaced if the stream is full).
  - A `PLACEMENT` override fixes the student directly in stage 2 (§7.5), bypassing capacity.
  - A vocational override takes the student out of the distribution.
  - "Never outside the wishes" binds the algorithm only, not the adviser.

### 7.5 Stage 2 — distribution in two rounds (user)

The algorithm is a student-proposing deferred acceptance, so the result does not depend on the order in which
students are processed.

- **Priority inside a stream:**
  1. profile average for that stream (descending),
  2. general average (descending),
  3. younger student first,
  4. student id. This last key only makes the result deterministic.
  
  **(call)**
- **Fixed placements first:** placement overrides are applied first and take seats. They may exceed capacity, which
  shows a warning.
- **Round 1:**
  - **Candidates:** students with a proposal.
  - **List of each candidate:** their *satisfied* wishes in rank order, with an override stream first.
  - **When a stream is full:** the lowest-priority admitted student is displaced and tries their next listed wish.
- **Round 2:**
  - **Seats:** those left after round 1. Round-1 placements are frozen.
  - **Candidates:** round-1 unplaced students and `NO_PROPOSAL` students.
  - **Lists:** their wishes not yet tried, in rank order.
  - **Rule:** the same priority and displacement.
- **Waiting:** whoever is still unplaced is `WAITING`.
- **Per-student why line**, for example: `ر1 ST ممتلئة (آخر مقبول 13.20 > 12.80) → ر2 L مقبول (الدورة 1)`.
- **Per stream:** seats, admitted (round 1 / round 2), waiting, and the cut-off (lowest admitted profile).

### 7.6 Rules, diagnoses, groups (user: full engine)

Extend `packages/shared/src/domain/conditions.ts` and `schemas/analysis-rules.ts` with metrics allowed **only** for
`STREAM_FIT`:

| Metric | Target | Value |
|---|---|---|
| `WISH_PROFILE { wish: N }` | STUDENT | profile average of wish N (/20) |
| `WISH_PROFILE_RANK { wish: N }` | STUDENT | rank of wish N's profile among the student's profiles (1…k) |
| `GRANTED_WISH` | STUDENT | rank of the placed wish (0 = not placed) |
| `WISH_SATISFIED_RATE { wish: N }` | CLASS, LEVEL, STREAM | % of candidates whose wish N met its threshold |

`GENERAL_AVERAGE` and `SUBJECT_AVERAGE` also work on station values.

- **Vocational wishes:** `WISH_PROFILE` and `WISH_PROFILE_RANK` are null (no finding) when wish N is vocational.
- **When:** rules are evaluated after the distribution, inside the same pure computation.
- **Unknown values:** a null value gives no finding (existing three-valued logic).
- **Bounds:** `WISH_PROFILE` uses `/20` (`0..20`), `WISH_SATISFIED_RATE` uses `%` (`0..100`), `WISH_PROFILE_RANK` uses `1..k`, and `GRANTED_WISH` uses `0..k`.
- **Groups:** proposed groups follow the existing `proposeGroup` and `ProposedGroup` path.
- **Targets:** `STREAM_FIT` allows only `STUDENT`, `CLASS`, `LEVEL`, and `STREAM` (no `ESTABLISHMENT`, `SUBJECT`, or `PROFESSOR`). `LEVEL` covers the school, because only one level is oriented.

### 7.7 Draft lifecycle and storage

- **`orientation_settings`** (§7.1): one row per (adviser, year), JSONB body, `updated_at`.
- **`orientation_drafts`:**
  - Columns: `(id, adviser_id, school_year_id, station 'T1'|'T1T2', status 'DRAFT'|'FINAL', version int, inputs_version
    timestamptz, generated_at, finalized_at, inputs jsonb, result jsonb)`.
  - Unique on (adviser, year, station).
  - `inputs` is the frozen copy of everything the pure function needs: students, station marks, wishes, settings,
    profiles and resolved rules.
- **`orientation_overrides`:**
  - Columns: `(draft_id, student_id, phase 'PROPOSAL'|'PLACEMENT'|'STATUS', option_id NULL, reason_ar, updated_at)` (`option_id` FK to `orientation_options`; null for `STATUS` overrides).
  - Unique on (draft, student, phase).
- **`orientation_draft_history`:** append-only copy of each finalized result, used for diffs and audit.

**Flow**

1. **Open the page:** readiness only (no auto-run, per `adding-an-analysis.md` §4).
2. **Generate:** read the inputs, store `inputs` and `inputs_version`, compute `result`.
3. **Re-generate** after a data fix:
   - refresh `inputs`, keep the overrides and re-apply them,
   - flag overrides that no longer apply (for example, the stream is no longer allowed).
4. **Stale notice:** if grades, desires, settings or profiles change after `inputs_version`, the page shows "the data
   changed — re-generate".
5. **Finalize:**
   - recompute on the server, freeze `result`, append to history,
   - recompute the analysis-card snapshot,
   - mark the `OPEN_ANALYSIS STREAM_FIT` step complete for that term (`'T1'` → `Term.T1`, `'T1T2'` → `Term.T2`).
6. **Reopen a finalized draft:** allowed at any time **(call)**, including ف1 after ف2 was generated.
   - The draft goes back to DRAFT.
   - Every consumer reads the **latest row of `orientation_draft_history`**, not the draft row: the card part, the
     `OPEN_ANALYSIS` completion, the ف2 diff baseline and the phase-5 council. So a reopen hides nothing and undoes
     nothing.
   - The next finalize appends a new history row and recomputes the snapshot.
   - The page shows "reopened — the last finalized version (date) is still the official one" until then.
7. **Diff:** the ف2 draft shows its differences from the finalized ف1 ("14 students changed proposal", with who and
   why).

### 7.8 Page

Route `/orientation/pre`, with a menu entry, a station switch (ف1 / ف2) and blocks in this order:

1. **Readiness:**
   - profiles present,
   - settings filled,
   - grades complete per class,
   - wishes "38/40" with names,
   - incomplete students.
   
   Blocking items disable "توليد".
2. **Settings** (inline, editable).
3. **Results**, with three views:
   - (a) proposals table with why lines and an override action,
   - (b) distribution per stream (seats, admitted, waiting, cut-off) and per-student placement with why lines,
   - (c) diagnoses grouped as in the term analysis.
4. **"What if" on seats (call; replaces the saved scenarios of proposal §6.4):**
   - The adviser changes classes, max per class or reserved seats in a side panel.
   - The browser re-runs the distribution from `inputs` and shows the difference from the current draft, per stream
     and per student.
   - "Apply" saves those numbers into the settings and regenerates.
   - Nothing is stored for a what-if, so there is no scenario table.
5. **Actions from any list:** create a guidance group, plan interviews. Reuse the term-analysis actions.
6. **Finalize**, then **print the minutes** (Typst template "محضر إجراء عملية التوجيه المسبق").

### 7.9 Card part

`ORIENTATION` producer (`packages/shared/src/domain/analysis-cards/orientation-part.ts`), from **finalized** drafts
only:

| Scope | Shows |
|---|---|
| STUDENT | per station: wishes, profiles, proposal, placement, overrides |
| CLASS, LEVEL, STREAM (secondary), ESTABLISHMENT | counts per status and per placed stream |

`CardComputeInput` gains the finalized drafts.

## 8. Load: 1,000+ advisers at the same time (call, user delegated)

- **Pure and shared:** proposal, distribution and rules are pure functions in `@oriachad/shared`, which run in the
  browser and in the API.
  - The **server is authoritative** at generate and finalize.
  - On an override, the **browser recomputes from `inputs` instantly**, and the API stores only the small override
    row. An edit never rewrites the draft JSON.
- **Generate is synchronous, with no queue:**
  - a handful of reads, all indexed by `(adviser_id, school_year_id, …)`,
  - one computation (milliseconds for a few hundred students),
  - one upsert in one transaction.
  
  This follows decision 0.14. pg-boss is the fallback if measurement shows otherwise.
- **Idempotent generate:** if `inputs_version` has not changed, the API returns the existing draft unless the adviser
  forces a re-generate. Double clicks are absorbed.
- **Optimistic concurrency:** every write sends `version`. A mismatch returns 409 ("updated in another tab"), never a
  silent overwrite.
- **Snapshot recompute** happens only at finalize.
- **Tenant scope:** every query is scoped by the adviser (backend skill §5). There are no cross-adviser locks; rows are
  per adviser.
- **Load check** (part of done): with the golden fixture multiplied to 1,000 advisers, run concurrent generate and
  override calls against a local stack. Targets **(call)**: p95 generate ≤ 1 s, p95 override ≤ 150 ms, no 5xx.
- **Known shared risk, out of scope:** PDF rendering goes through a single Typst compiler worker for the whole API
  (`typst.module.ts`). A minutes-printing peak would queue there. To be handled as its own task.

## 9. Golden tests (acceptance)

Pure tests on the fixture (task 1.15, extended with wishes):

1. When a stream is full, the **lowest**-priority admitted student moves on, not the highest.
2. Repeat and leave are separate statuses, and neither is distributed.
3. A missing mark gives INCOMPLETE, never 0.
4. The algorithm never places a student in a stream they did not wish for, and nothing crashes when a student ranked
   only some streams. Manual overrides are exempt (§7.4).
4b. Vocational wishes are skipped for candidates. They are proposed only to EXPECTED_LEAVE students, never to
    EXPECTED_REPEAT ones. With maxRepeats = 1, a student who already repeated once is EXPECTED_LEAVE.
5. Seats ≤ 0 give 0 seats, with no error.
6. A 4AM repeater does not reduce 1AS seats.
7. The result is identical for any input order of the students (property test).
8. Round 2 never displaces a round-1 placement.
9. Student rules fire only on matching students. Each finding carries its why line.
10. Age is computed at the reference date, not today.
11. Students without wishes appear as NO_WISHES.
12. A finalized draft is unchanged by any later generate.

## 10. Decisions to record

In `docs/planning/Oriachad2-phase0-decisions.md` and in `Oriachad2-subtasks.md` (4.3 and 4.5 merge into one task):

- **0.3 resolved:**
  - the old titles are dropped,
  - stations = ف1 (T1) and ف2 (T1+T2),
  - final orientation = annual averages, in the class council.
- **0.4 amended:** 1AS capacities are typed by the adviser, like 4AM.
- **Task 4.5 "scenarios":** replaced by the unsaved "what if" on seats (§7.8).

## 11. Order of work

1. Desires.
2. Stream profiles (admin).
3. Pure domain: classification, proposal, distribution, metrics, with golden tests.
4. API: settings, drafts, overrides.
5. Page.
6. Card part.
7. Minutes.
8. Load check.

## 12. Left to the builder

- Exact endpoint shapes, Zod schemas and component split, within the frontend and backend skills.
- Excel template layout.
- How `inputs_version` is computed (max `updated_at` over the four sources, or a counter).
- Minutes layout. Content should follow the old "محضر" model unless the domain experts provide an official template.
