# Progressive orientation (التوجيه التدريجي) — design

> Status: draft for approval · 2026-12-06
> Sources: old app `oriachad/docs/scripts/TCO003.md`, `TCO004.md`, `README.md`, `oriachad/docs/features/20-orientation-scripts.md`,
> old DB dump (`scripts`, `official_txt` rows); new app `docs/superpowers/specs/2026-12-04-pre-orientation-design.md`
> (approved, built), `docs/analyses/adding-an-analysis.md`, `docs/planning/Oriachad2-subtasks.md` (5.1).
> **(user)** = decided by the product owner in the design conversation. **(call)** = the author's call, open to correction.

---

## 1. Intent

Orientation in Algeria is built in stages, not decided once. The official text list cites
**منشور 338 (2014-10-23) «ترتيبات خاصة بمرحلة التوجيه التدريجي للتلاميذ»**. Pre-orientation (التوجيه المسبق) is
one station inside that progression: it proposes a stream and distributes seats at a point in time.

Progressive orientation is the part that **follows each student across the stations**: what changed between ف1 and
ف2, why, and what the adviser did about it. The adviser needs:

1. a **work list** of students who need an intervention (interview, guidance group, follow-up), each with a "why"
   line in numbers, and
2. an **official document**: one trajectory card per student and a minutes (محضر) per level, frozen at a date.

The two are **separate modules (user)**, separated by function, not by term (user):

| | التوجيه المسبق (exists) | التوجيه التدريجي (this design) |
|---|---|---|
| Question | Which stream, and which seat, at this station? | How did each student's orientation evolve, and who needs help? |
| Computes | proposal + distribution | comparisons between finalized stations, wish history, signals |
| Stations | ف1 (T1), ف2 (T1+T2) | its own two stations (user): **ف1** reads the finalized pre-orientation ف1; **ف2** compares it with the finalized ف2; later the class council |
| Output | proposals, placements, minutes | work list, trajectory card per student, minutes |

## 2. What the old app did

- TCO003 «التوجيه التدريجي الفصل الأول» = a copy of TCO002 (distribution) on T1+T2. TCO004 «التوجيه التدريجي الفصل
  الثاني» = a copy of TCO001 (stream fit) on T1+T2. **No algorithm of its own**: the "progressive" scripts only
  re-ran pre-orientation on two terms, with crossed titles (TCO003 says "term 1" and reads T1+T2).
- They duplicated every bug of their source (eviction of the best student, missing mark = 0, NPEs, `Long ==`), and
  silently shared TCO001/TCO002's conditions and settings.
- Their menu entry was commented out and pointed to the pre-orientation settings page.
- Nothing compared one station with the other, nothing kept wish changes, nothing linked a change to an interview.

In the new app, the computation of TCO003/TCO004 is already the **ف2 station** of pre-orientation, with the bugs
fixed. This design therefore adds **no third orientation computation**; it adds the progression layer the old app
never had.

## 3. Goals, non-goals, anti-goals

**Goals**
- A full **wish history**: every change of a student's wishes is kept with its date, its source and an optional
  reason (user).
- A new analysis `PROGRESSIVE_ORIENTATION`, built like the existing analyses (user): readiness → generate → draft →
  finalize → minutes → card part.
- **Signals as rule metrics** in the existing rules engine (user): the admin sets thresholds and links each rule to
  a catalogue diagnosis, supports and proposed groups. Default rules are seeded so it works on day one.
- A **work list** with actions (interview, group, follow-up) and a live "handled" marker (user).
- An **official document** (user): a trajectory card per student and a minutes per level. No official model exists;
  this design proposes one (user).

**Non-goals**
- Any change to how pre-orientation proposes or distributes. The pre-orientation page keeps its ف1→ف2 diff.
- The class council station (task 5.1, not built). The model is a list of **trajectory points** so the council's
  final decision and appeals become a third point later, without a schema change (§6.1).
- Orientation beyond 4AM and 1AS (2AS specialties are already options of the 1AS wishes).
- Primary schools.

**Anti-goals** (a failure even if it "works")
- A student silently missing from the comparison (arrivals and departures are listed, not dropped).
- A signal that fires on a missing value (unknown stays unknown, never 0).
- A finalized document that changes when ف2 is re-finalized or a wish is edited.
- A wish change that is not recorded because it came through the import or the grid.
- One adviser seeing another adviser's history.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| 1 | Live follow-up page: signals computed on every open, thresholds hard-coded, print what is on screen. | Fastest. The document is not frozen; no card part (breaks the project rule that every analysis contributes a `CardPart`). |
| **2 (chosen, user)** | **Full analysis** following the pre-orientation pattern: draft, finalize, history, minutes, card part. Signals are **metrics in the rules engine**. | More work (new metrics, draft tables). Frozen documents, admin-tunable signals, same UX as every other analysis, reuses pre-orientation components. |
| 3 | Live list + a "finalize and print" snapshot; signals hard-coded. | A second, non-configurable signal path beside the rules engine; behaves differently from the other analyses. |

## 5. Part 1 — Wish history (سجل الرغبات)

**Table** `desire_changes`:

| Column | Meaning |
|---|---|
| `id` serial | |
| `adviser_id`, `school_year_id`, `student_id` | scope, FKs as in `desires` (cascade) |
| `changed_at` timestamptz | |
| `source` `'GRID' \| 'ENTRY' \| 'IMPORT'` | the class grid, the single-student entry page, the Excel import |
| `before` jsonb `Array<{rank, optionId}>` | the wishes before the change (empty on first entry) |
| `after` jsonb `Array<{rank, optionId}>` | the wishes after |
| `reason_ar` text null | optional reason |

Index on `(adviser_id, school_year_id, student_id, changed_at)`.

- **One write path.** Both the grid/entry save and the import commit go through
  `DesiresRepository.replaceStudentDesires` (`apps/api/src/orientation/desires.repository.ts`). It reads the current
  wishes of the targeted students, and in the **same transaction** inserts one `desire_changes` row per student whose
  ordered list actually changed. An unchanged save writes nothing.
- **Reason.** Optional **(call)**: the single-student entry page (`/orientation/desires/entry`) shows a reason field
  when the student already had wishes. The grid and the import record no reason; their `source` says where the change
  came from. Making it mandatory would block bulk entry.
- **Visible** in the entry page as a short timeline under the student ("ف1 ← ر1 ST، ر2 L · 2027-02-10 ← ر1 L، ر2 ST —
  بعد مقابلة").
- **Retention:** follows the student's data purge (decision: one year after leaving), via the FK cascade.
- **No back-fill:** changes before this ships are not reconstructed (no production data).

## 6. Part 2 — The progressive-orientation analysis

### 6.1 Trajectory points

A **point** is one finalized station read from `orientation_draft_history` (latest row per station, as every other
pre-orientation consumer does):

| Point | Source | Now |
|---|---|---|
| `F1` | latest finalized `T1` history row | yes |
| `F2` | latest finalized `T1T2` history row | yes, **required** |
| `COUNCIL` | class council final decision (5.1) | later |

**Two stations (user).** Like pre-orientation, progressive orientation has a station switch ف1 / ف2, one draft, one
finalize, one minutes and one programme card per station (§6.5):

| Station | Its "current" point | Its "previous" point | What it is for |
|---|---|---|---|
| **ف1** (`T1`) | `F1` | none | the first follow-up list: wishes that miss their threshold, untapped ability, students waiting, wishes changed since first entry |
| **ف2** (`T1T2`) | `F2` | `F1` | the evolution: everything of ف1 plus the comparisons |

Below, "current" and "previous" mean the station's points in this table.

**Readiness** (blocks "توليد" when red):
- The current point finalized — **blocking** (ف1 station: pre-orientation ف1; ف2 station: pre-orientation ف2).
- ف2 station only: ف1 finalized — **warning only**. Without it, every comparison metric is unknown, so those rules
  give no finding; wish-history and current-point signals still work **(call)**.
- Default rules exist for the adviser's school type — warning.
- ف2 station only: students compared, **arrivals** (in ف2, not in ف1) and **departures** (in ف1, not in ف2), listed
  by name.

### 6.2 Per-student values

For each student of the current point's result, the pure function builds a `ProgressiveStudentRow`. The text below
is written for the ف2 station; at the ف1 station there is no previous point, and `wishChanges` are the rows up to
ف1 `generatedAt` whose `before` is **not empty** (changes after the first entry, not the first entry itself)
**(call)**; `laterWishChanges` are those after ف1 `generatedAt`.

- identity, class, level, source stream;
- per point: status, general average, wishes (`{rank, optionId}`), each wish's profile average and satisfied flag,
  proposed option, placement outcome and placed option, overrides;
- `wishChanges`: the `desire_changes` rows in the window **(ف1 `generatedAt`, ف2 `generatedAt`]**, the instants at
  which each station froze its wishes (finalize reuses the generated `inputs`). `orientation_draft_history` gains a
  `generated_at` column, copied from the draft at finalize — a one-column addition to pre-orientation that changes
  none of its behaviour. Without ف1, the window starts at the beginning of the year. If ف1 was re-finalized after ف2
  (window empty or inverted), the window is empty and readiness warns «أعيد اعتماد ف1 بعد ف2» **(call)**;
- `laterWishChanges`: rows after ف2 `generatedAt`, often the result of an intervention. They are shown on the
  trajectory card and in the drawer under «بعد ف2», but **not** counted in `WISH_CHANGES` (that metric compares the
  two stations) **(call)**;
- the metric values of §6.3.

**Profiles are compared per option, not per rank.** If the student swapped wishes 1 and 2, the delta of "wish 1 in
ف2" is computed against that same option's ف1 profile. Pre-orientation already stores `profileAverages` for every
option of the student's level, so this needs no recomputation.

### 6.3 New metrics (allowed only for `PROGRESSIVE_ORIENTATION`)

Added to `Metric` in `packages/shared/src/domain/conditions.ts`, with a `PROGRESSIVE_ONLY_METRICS` set, bounds in
`METRIC_BOUND_RANGE`, labels, and `ANALYSIS_RULE_META[PROGRESSIVE_ORIENTATION]` in `schemas/analysis-rules.ts`.
Boolean signals are 0/1 so they fit the existing band conditions (`min 1` = "is true").

| # | Metric | Target | Value | Bounds |
|---|---|---|---|---|
| 1 | `PROPOSAL_CHANGED` | STUDENT | 1 if the ف2 proposed option or status differs from ف1, else 0 | 0..1 |
| 2 | `WISH_PROFILE_DELTA { wish: N }` | STUDENT | ف2 profile − ف1 profile of the option that is wish N in ف2, in points | −20..20 |
| 3 | `WISH_UNSATISFIED_POINTS { wish: N }` | STUDENT | number of points (0..2) where wish N's option missed its threshold | 0..2 |
| 4 | `STATUS_DOWNGRADE` | STUDENT | 1 if candidate in ف1 and `EXPECTED_REPEAT` / `EXPECTED_LEAVE` in ف2 | 0..1 |
| 5 | `WAITING` | STUDENT | 1 if the ف2 placement outcome is `WAITING` | 0..1 |
| 6 | `UNTAPPED_PROFILE_GAP` | STUDENT | best ف2 profile among STREAM options the student did **not** wish for − best ف2 profile among their stream wishes | −20..20 |
| 7 | `PERSISTENT_MISSING` | STUDENT | 1 if `NO_WISHES` or `INCOMPLETE` at both points | 0..1 |
| 8 | `WISH_CHANGES` | STUDENT | number of `wishChanges` (§6.2) | 0..10 |
| G1 | `PROPOSAL_CHANGE_RATE` | CLASS, LEVEL, STREAM | % of compared students with `PROPOSAL_CHANGED = 1` | 0..100 |
| G2 | `WISH_SATISFIED_RATE { wish: N }` | CLASS, LEVEL, STREAM | existing metric, on ف2 | 0..100 |

`GENERAL_AVERAGE` (ف2 value) is also allowed for STUDENT and groups. Allowed targets: `STUDENT`, `CLASS`, `LEVEL`,
`STREAM`, as for `STREAM_FIT`.

In the table, "ف2" reads "current point" and "ف1" reads "previous point" (§6.1). At the **ف1 station** there is no
previous point: metrics 1, 2, 4, 7 and G1 are null; metric 3 counts over the one point (0..1); 5, 6, 8 and G2 work
on ف1.

**Unknown values:** a metric that needs the previous point is null for arrivals, when ف1 is absent, and at the ف1
station; a profile metric is null when either profile is null or the wish is vocational. Null → no finding
(existing three-valued logic).

### 6.4 Default rules (seeded)

Seeded in `apps/api/src/db/seeds/analysis-rules.ts`, `schoolType` MIDDLE and SECONDARY, levels 4AM / 1AS, each
linked to a catalogue diagnosis **(call; wording and thresholds to be reviewed by the product owner before release)**:

| Signal | Default rule | Proposes a group |
|---|---|---|
| Proposal changed | `PROPOSAL_CHANGED ≥ 1` | no |
| Wish 1 dropping | `WISH_PROFILE_DELTA{1} ≤ −1.00` | yes |
| Persistent mismatch | `WISH_UNSATISFIED_POINTS{1} ≥ 2` | yes |
| Downgrade to repeat/leave | `STATUS_DOWNGRADE ≥ 1` | no |
| Waiting for a seat | `WAITING ≥ 1` | no |
| Untapped ability | `UNTAPPED_PROFILE_GAP ≥ 2.00` | no |
| Persistent missing data | `PERSISTENT_MISSING ≥ 1` | no |
| Wishes changed | `WISH_CHANGES ≥ 1` | no |

Diagnoses: reuse a catalogue entry when one fits (e.g. orientation-related entries in
`diagnosis-resources.data.ts`); otherwise add one under the orientation category. No new category.

### 6.5 Draft lifecycle and storage

Same lifecycle as pre-orientation (`2026-12-04-pre-orientation-design.md` §7.7), one draft per (adviser, year,
station):

- **`progressive_orientation_drafts`**: `(id, adviser_id, school_year_id, station 'T1'|'T1T2', status
  'DRAFT'|'FINAL', version, inputs_version timestamptz, generated_at, finalized_at, inputs jsonb, result jsonb)`,
  unique on (adviser, year, station). The station reuses the `OrientationStation` type.
  `inputs` = the frozen points (the ف1/ف2 history rows used, by id and content), the wish changes, the resolved rules.
- **`progressive_orientation_notes`**: `(draft_id, student_id, note_ar, updated_at)`, unique on (draft, student).
  The adviser's observation printed on the student's card **(call)**. It is the only adviser edit; there are no
  overrides (this analysis proposes nothing).
- **`progressive_orientation_history`**: append-only copy of each finalized `inputs` + `result` + notes, with its
  station.

**Flow**
1. Open the page → readiness only (no auto-run).
2. Generate → read points and wish changes, freeze `inputs`, compute `result` (pure function in
   `@oriachad/shared/src/domain/progressive-orientation/`). Idempotent when `inputs_version` is unchanged.
3. **Stale notice** when a newer ف1/ف2 history row exists or a `desire_changes` row is newer than `inputs_version`.
   Re-generating always picks the change up (as `wishChanges` or `laterWishChanges`), so the notice clears.
4. Notes are saved with optimistic `version`; 409 on mismatch.
5. Finalize → recompute on the server, freeze, append history (with the "handled" state of §6.6 at that instant),
   recompute the card snapshot, complete the `OPEN_ANALYSIS PROGRESSIVE_ORIENTATION` step for the station's term
   (`'T1'` → `Term.T1`, `'T1T2'` → `Term.T2`), as pre-orientation does.
6. Reopen → back to DRAFT; consumers keep reading the latest history row of that station.

**Programme cards (user):** **two new reference cards** are added in
`apps/api/src/db/seeds/analysis-reference-cards.ts`, beside the STREAM_FIT T1/T2 cards, middle and secondary:
- «التوجيه التدريجي — الفصل الأول»: target `PROGRESSIVE_ORIENTATION?term=T1`;
- «التوجيه التدريجي — الفصل الثاني»: target `PROGRESSIVE_ORIENTATION?term=T2`.

Each has the steps: open the analysis (`OPEN_ANALYSIS`, completed at that station's finalize), treat the work list,
print the trajectory cards and the minutes. `CardStepTargetPicker.tsx` gets the label for the new code. The
reference-card seed currently holds uncommitted work; the product owner confirmed it may be built on.

### 6.6 Work list and "handled"

The results view lists **students with at least one finding**, sorted by number of findings, then by class. Each row:
name, class, the ف1 → ف2 summary ("ST ← L"), and one why line per finding, e.g.
`ر1 ST: ف1 12.40 ← ف2 10.90 (−1.50) ✓ (≤ −1.00)`.

Actions (reuse `pre-orientation-actions.service.ts` / term-analysis actions): plan an interview (pre-filled with the
finding's diagnosis), accept a proposed group, open a follow-up.

**Handled marker (computed live, never stored in the draft):** for a (student, diagnosis) finding, look at casework
dated **after the current point's `finalizedAt`** (ف1 or ف2 per station: the moment the signals' data was settled;
it does not move when the progressive draft is re-generated) **(call)**, with the same diagnosis (`diagnosisSnapshot.id` / `diagnosisId`):
- an individual interview of the student, **or** a group interview the student is a participant of (attendance),
  **or** a follow-up of the student;
- «عولجت» if an interview is done (individual done, or group session the student attended); else «مبرمجة» if an
  interview is scheduled or a follow-up is open; else «لم تعالج» **(call)**.

A filter shows only «لم تعالج». The finalized history freezes the markers as they were at finalize.

### 6.7 Page

Route `/orientation/progressive`, menu «مركز التوجيه» → «التوجيه التدريجي» (`packages/shared/src/menu.ts`), with a station switch ف1 / ف2 as on the pre-orientation page. Blocks:

1. **Readiness** (§6.1).
2. **Overview:** compared / arrivals / departures; proposal changed (stream → other stream, → no proposal,
   → repeat/leave); wish changes; findings per diagnosis.
3. **Work list** (§6.6) with filters (class, diagnosis, handled).
4. **Student trajectory** drawer: wishes per point with the change timeline and reasons, profile per wish per point
   with delta, proposal and placement per point, findings, interviews, the adviser's note.
5. **Diagnoses** grouped as in the term analysis (reuse the shared diagnoses block).
6. **Finalize**, then **print** (§6.8).

### 6.8 Documents (Typst, Documents Studio)

No official model exists; this is the proposed one (user), to be revised after field use.

**بطاقة مسار التوجيه** (one A4 per student; batch print per class). At the ف1 station the tables have only the ف1
column; at ف2 they show ف1 and ف2 side by side:
- header: school, year, student, class, level/stream, birth date, repeats;
- table «الرغبات»: rank × (ف1, ف2), with each change dated and its reason;
- table «الملمح»: per wished option: profile ف1, profile ف2, delta, threshold;
- «الاقتراح والتوزيع»: ف1 vs ف2 (status, proposal, placement, round);
- «المؤشرات»: findings with why lines and their handled state;
- «المتابعة»: interviews and groups since ف1 (date, diagnosis);
- «ملاحظة المستشار» (the note);
- signatures: مستشار التوجيه، مدير المؤسسة، الولي (اطلاع).

**محضر التوجيه التدريجي** (per oriented level, from the finalized draft):
- counts table (as the overview), per class;
- the movement matrix: ف1 proposal × ف2 proposal (counts);
- the students of each signal, by name, with what was done;
- signatures.

### 6.9 Card part

`PROGRESSIVE` producer (`packages/shared/src/domain/analysis-cards/progressive-orientation-part.ts`), registered in
`CARD_PART_PRODUCERS` per `docs/analyses/adding-an-analysis.md`, from the **latest finalized history of each station** only (one block per station, as the ORIENTATION part does):

| Scope | Shows |
|---|---|
| STUDENT | (ف2 block) ف1 → ف2 proposal and placement, wish-1 profile delta, number of wish changes, findings with handled state |
| CLASS, LEVEL, STREAM, ESTABLISHMENT | compared, proposal changed, findings per diagnosis, handled / not handled |

The handled state on the card is the one **frozen at finalize**, labelled «حتى تاريخ الاعتماد (date)» **(call)**.
The live state is on the progressive page and in the casework part of the card; the producer needs no interview
input.

## 7. Load and tenancy

As pre-orientation §8: pure computation in `@oriachad/shared`, synchronous generate (a few indexed reads by
`(adviser_id, school_year_id)`, milliseconds of compute, one upsert), optimistic concurrency, snapshot recompute only
at finalize, every query scoped by the adviser. The `desire_changes` insert adds one read of the targeted students'
wishes per save, inside the existing transaction.

## 8. Golden tests (acceptance)

1. A grid save, an entry save and an import commit each record a `desire_changes` row when — and only when — the
   ordered wishes changed; an unchanged save writes none.
2. A swap of wishes 1 and 2 gives `WISH_PROFILE_DELTA{1}` computed on the same option across points.
3. An arrival (no ف1) gets no comparison finding and is listed as an arrival; a departure is listed, not dropped.
4. Without a finalized ف1, comparison metrics are null and give no finding; ف2-only and wish rules still fire.
5. A null profile or a vocational wish never fires a profile rule.
6. `UNTAPPED_PROFILE_GAP` ignores vocational options and options outside the student's level/source stream.
7. Wish changes are counted only in (ف1 `generatedAt`, ف2 `generatedAt`]; later ones appear as «بعد ف2» and are
   not counted; an inverted window gives zero and a readiness warning.
8. A finalized document is unchanged by a later ف2 re-finalize, a wish edit, or a new interview.
9. The handled marker moves «لم تعالج» → «مبرمجة» → «عولجت» with an individual interview, a group session the
   student attended, or a follow-up; it ignores casework before ف2's `finalizedAt`; re-generating the progressive
   draft does not reset it.
10. The result is identical for any input order of students (property test).
11. Seeded rules fire on the fixture school exactly on the expected students, at both stations.
12. At the ف1 station, comparison metrics are null and give no finding; a first wish entry is not counted as a
    change; finalizing the ف1 station completes the T1 card step, the ف2 station the T2 step.

## 9. Order of work

1. Wish history (table, write path, entry-page timeline).
2. Pure domain: rows, metrics, findings, golden tests.
3. Rule metrics in the rules engine + admin rule form + seeded rules.
4. API: readiness, drafts, notes, finalize/reopen, history.
5. Page.
6. Card part.
7. Documents (trajectory card, minutes).
8. Two reference cards «التوجيه التدريجي» (ف1, ف2) and the step label.

## 10. Calls to review

- Station ف1 needs pre-orientation ف1 finalized; station ف2 needs ف2 finalized, ف1 optional (§6.1).
- At station ف1, wish changes = changes after the first entry, up to ف1 (§6.2).
- Reason on wish changes is optional, prompted only on the entry page (§5).
- Profiles compared per option, not per rank (§6.2).
- Default thresholds: −1.00 point drop, 2 stations unsatisfied, +2.00 untapped gap (§6.4).
- An adviser note per student is the only edit; no overrides (§6.5).
- "Handled" = an interview (individual or group attended) or a follow-up with the same diagnosis after ف2 was
  finalized (§6.6); frozen on the card at finalize (§6.9).
- Wish-change window = between the two stations' generation instants; `generated_at` added to
  `orientation_draft_history`; changes after ف2 shown, not counted (§6.2).
- The document layouts in §6.8.

## 11. Left to the builder

- Endpoint shapes, Zod schemas, component split, within the frontend and backend skills.
- Typst layout details.
- How `inputs_version` is computed (max of the history rows' `finalizedAt` and the latest `desire_changes.changed_at`, or a counter).
- Whether the trajectory drawer reuses pre-orientation result components or gets its own.
