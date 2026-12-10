# Educational organization (التنظيم التربوي) — design

> Status: draft for approval · 2026-12-09
> Sources: old app `oriachad/oriachad-backend/.../actions/scripts/TCO005Script.java` and `TCO006Script.java`, settings
> `actions/domains/scripts/TCO005/settings/*`, UI `oriachad-frontend/src/modules/educationalOrganizations/`, report
> `modules/scripts/reports/tco005/`, docs `oriachad/docs/scripts/TCO005.md`, `TCO006.md`,
> `features/20-orientation-scripts.md`. New app: `docs/planning/Oriachad2-proposal.md` §6.5,
> `Oriachad2-subtasks.md` task 4.4, `specs/2026-12-04-pre-orientation-design.md`,
> `specs/2026-12-06-progressive-orientation-design.md`, `docs/analyses/adding-an-analysis.md`.
> **(user)** = decided by the product owner in the design conversation. **(call)** = the author's call, open to
> correction. **(open)** = waits for a product-owner decision (§12).
>
> **Core decision (user, 2026-12-09): educational organization is completely separate from every other analysis.**
> It does not read or write the drafts, results or settings of any other analysis (pre-orientation, progressive
> orientation, term analysis, class councils…), and no analysis reads it. Its only inputs are the student records,
> enrollments, classes, grades and its own settings. It is bound only by the shared card contract (`CardPart`) and
> may use the generic rules engine, because those are infrastructure, not analyses. This amends the planning docs
> (proposal §6.5, decision 0.4) that chained organization → stream distribution → class councils.

---

## 1. Intent

At the end of term 1, then term 2, the director asks the adviser: **how many groups (أفواج) do we need next year,
per level and per stream?** The answer is the school's «الخريطة التربوية» (school map): per level/stream, estimate the
students who pass, repeat and leave, the arrivals from feeder schools and other schools, and the transfers out, then
derive next year's headcount and the number of groups.

The result is delivered as the official **«محضر إجراء عملية التنظيم التربوي»** (minutes of the educational
organization), which the adviser has to defend before the director and the Directorate of Education (مديرية التربية).
So every number must carry a "why" line that shows how it was computed.

---

## 2. What the old app did

### 2.1 The scenario

| Step | Old app |
|---|---|
| Settings | Hidden page `/educ-organizations/settings`, one record per level: admission average, repeat age, allowed repeats, current number of groups (never used), max per group, orientation rates per stream, and a list of "feeder schools" (name, total count, expected successes, arrivals, split per stream) |
| Run | Only as a "script" step inside a technical card. TCO005 = term 1, TCO006 = terms 1+2 (a copied script) |
| Computation | Classify each student: pass (average ≥ admission average), repeat (below, within the age and repeat limits), leave (below, outside the limits). Then per level and stream: next-year headcount = repeaters + arrivals + passers of the level below; groups = ⌈headcount / max⌉ |
| Outputs | Organization table per level and stream, stream-to-stream flows, student/class/level/establishment cards, official minutes |

### 2.2 Defects confirmed in the code (each one becomes a golden test, §9)

1. **Passers from the level below are lost at stream level (critical).** The result of `distributeStudents(...)` is
   discarded, so `organizationToSpecialities` stays `null` and "students coming from the level below" is always 0
   for every stream.
2. **The rate is applied to the wrong stream.** It filters on the **source** stream instead of the target, so every
   target stream gets the same count.
3. **Students lost to rounding.** `(int)(countAll * rate / 100)` truncates, so the flows add up to fewer than the
   passers.
4. **The level headcount ignores arrivals.** `organizationLevel.count = failed + prevLevelSuccess`, while the stream
   headcount adds arrivals, so the two totals disagree. *(Not in the old docs.)*
5. **Feeder schools are partly ignored.** For middle school only `transferEstabNumber` is summed; `successCount`
   (expected successes of the feeder primary/middle schools) never enters the computation, so the first year receives
   no one from below. *(Not in the old docs.)*
6. **Conditions are never applied.** `applyStudentConditions`, `applyClassConditions` and
   `applyEstablishmentConditions` exist but are never called, while diagnostics are deleted on every run.
7. **Division by zero.** `count % maxStudents` when `maxStudents = 0`.
8. **Missing average = 0.** A student with no grades is classified as repeating or leaving.
9. **Age is computed from today's date**, not a reference date; `Long ==` when comparing ids.
10. **Table collisions.** TCO006 writes into TCO005's table, and its level table is misnamed `tco_0066_…`.
11. **"Current number of groups" is stored but never used**: no comparison with the current groups (shortfall /
    surplus). *(Not in the old docs.)*

### 2.3 Usability defects

- Hidden page, no run button, no readiness check, no explanation of the numbers, no manual edits, no scenario
  comparison, arrivals and transfers typed by hand, and the result is never used for the next year.

---

## 3. Goals, non-goals, anti-goals

**Goals**
- A new analysis `EDUCATIONAL_ORGANIZATION`, with the term analysis's UI/UX and lifecycle **(user)**: readiness → run →
  edit with a reason → save result (with history) → official minutes → card part (§7).
- Two stations, **ف1** (term-1 results) and **ف2** (terms 1+2), in one workspace, with an ف1 → ف2 diff, instead of
  two copied scripts.
- Fix every defect in §2.2, and explain every cell with a "why" line.
- Defaults taken from the student records and classes instead of typed values, still editable.
- Complete independence from every other analysis **(user)**.
- An unsaved, live "what if" (as in pre-orientation) with a diff column.
- Official minutes matching the «محضر إجراء عملية التنظيم التربوي» form.
- When the approved groups cannot hold the expected students, propose opening new groups and produce a request to the
  Directorate of Education **(user)** (§6.6, §7.3).

**Non-goals**
- Assigning named students to groups (the administration's job).
- Teacher and hours needs (possible later extension, §11).
- Any link with another analysis, in either direction: no rates from pre-orientation, no filling its seats, no
  reading class-council decisions **(user)**.
- Tracking the group-opening request after it is printed **(user)** (§7.3).

**Anti-goals** (a failure even if it "works")
- A student silently missing from the computation, or flows that do not add up to the passers.
- A missing average treated as 0.
- A saved snapshot changed by a re-run (only «حفظ النتيجة» writes it).
- Any import from, or call into, another analysis module (`pre-orientation`, `progressive-orientation`,
  `term-analysis`…).

---

## 4. Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | A standalone `educational-organization` module with its own tables, settings and functions. It follows **the same pattern as the term analysis** (one saved snapshot per station, append-only history, overrides) without depending on any other analysis's code | Fits the independence decision; some code similarity is accepted |
| B | A stage inside pre-orientation | Rejected: breaks the independence decision, and only covers 4AM/1AS |
| C | One generic snapshots table for every analysis | Rejected: couples the modules together |

Generic, non-analysis helpers (age at a reference date, term averages from grades) may be used when they live in
generic modules (`domain/term-average.ts`, `domain/calendar.ts`). A helper that lives inside another analysis's
folder is either moved to a generic module or rewritten inside the organization module **(call)**.

---

## 5. Settings — the same shape as the pre-orientation settings, detailed for every level, stream and specialty **(user)**

### 5.1 Principle

- **Shape:** the same form as `PreOrientationSettingsForm`: a collapsible card with sections, one row per unit in each
  section. Each `NumberField` has a label and a unit. One save for everything, with a `version`; fields are locked
  for past years (history only); the message «أكمل كل حقول السطر أو اتركه فارغًا» (fill every field of the row or leave
  it empty).
- **Storage:** its own table `organization_settings` (adviser, year), separate from `orientation_settings`. Nothing
  is read from the pre-orientation settings.
- **Detail:** pre-orientation covers 4AM and 1AS only. Educational organization covers **every level of the school,
  every stream and every specialty**.
- **Settings are per year, not per station:** ف1 and ف2 read the same settings, and each saved snapshot freezes the
  copy it was computed with.

### 5.2 Settings unit = the "organization row"

| School type | Level | Rows |
|---|---|---|
| Middle | 1AM, 2AM, 3AM, 4AM | One row per level |
| Secondary | 1AS | `ST` جذع مشترك علوم وتكنولوجيا · `L` جذع مشترك آداب |
| Secondary | 2AS, 3AS | `SE` علوم تجريبية · `M` رياضيات · `GE` تسيير واقتصاد · `LP` آداب وفلسفة · `TM` **specialties** (هندسة مدنية، كهربائية، ميكانيكية، الطرائق) · `LE` **specialties** (الألمانية، الإسبانية، الإيطالية) |

- **Specialty rule:** when a stream has specialties, each specialty is its own row and there is no row for the bare
  stream. The stream total is display-only, as in the `specialties` catalogue.
- **Row key:** `LEVEL|STREAM|SPECIALTY`, e.g. `2AM||`, `1AS|ST|`, `2AS|TM|ENG_CIV`.
- **Where rows come from:**
  - the adviser's classes in the current year;
  - the specialties the school offers (`adviser_specialties`);
  - a button «فتح شعبة/تخصص السنة القادمة» (open a stream/specialty next year) that adds a row with no class today.
- **Display order:** rows grouped under each level heading in `orderIndex` order, specialties under their stream,
  e.g. «هندسة مدنية — تابعة لشعبة الهندسة».

### 5.3 Section A — General (establishment)

| Field | Unit | Default | Note |
|---|---|---|---|
| Default max per group | students | 40 **(call)** | Inherited by every row that does not set its own |
| Minimum size to open a group | students | 20 **(call)** | Below it, a "small group" warning |
| Accepted overcrowding margin | students/group | 0 | Students accepted above the max before a new group is proposed (§6.6) |
| Available rooms | rooms | empty | Empty = no limit; otherwise the room shortfall is computed and stated in the group-opening request |
| Age reference date | — | 31/12 of the start of next school year | Display only |

### 5.4 Section B — Promotion rules (per row)

| Field | Unit | Default |
|---|---|---|
| Promotion average | /20 | 10.00 **(call)** |
| Max age to repeat (on 31 December) | years | Per level, to be checked against the official text **(open)** |
| Max previous repeats | times | 1 **(call)** |
| Expected pass rate in the national exam | % | Empty. Shown only for 4AM (BEM) and 3AS (BAC). When filled, it replaces the average-based classification to compute this row's passers |

A button in each level heading: **«تطبيق على كل صفوف المستوى»** (apply to every row of the level) copies the first
row's values to the level's other streams and specialties.

### 5.5 Section C — Groups (per row)

| Field | Unit | Default | Note |
|---|---|---|---|
| Current groups | groups | Computed from classes | Read-only |
| Current students | students | From enrollments | Read-only |
| Open next year | yes/no | yes | "No" closes the row; no flow rate may point to it (readiness blocker) |
| Max per group | students | Inherits section A | |
| Approved groups for next year | groups | = current groups | What is actually available (the school map approved by the directorate). The baseline that the need is compared with to propose new groups (§6.6) |

### 5.6 Section D — Entry from feeder schools (entry level only)

**Middle school ← 1AM: feeder primary schools** (rows can be added and removed):

| Primary school name | Registered in 5AP | Expected passers | Share joining our school % |
|---|---|---|---|

**Secondary school ← 1AS: feeder middle schools:**

| Middle school name | Registered in 4AM | Expected passers | Of whom to `ST` | Of whom to `L` |
|---|---|---|---|---|

- Validation: (to `ST` + to `L`) ≤ expected passers. The rest go to another lycée or to vocational education or
  training, and are shown as such.
- On the first opening of a new year, the list of schools (names only) is copied from last year's settings.
- Excel import through the existing import registry (check → commit) **(call)**.

### 5.7 Section E — Movements (per row)

| Field | Unit | Default |
|---|---|---|
| Expected arrivals from other schools | students | This year's actual arrivals into this row (from enrollments) |
| Expected transfers to other schools | students | This year's actual transfers out of this row (`TRANSFERRED`) |

### 5.8 Section F — Flow matrix (secondary)

For each **source row** in 1AS and 2AS: a table of the target rows in the next level, with a % per target.

| Source | Allowed targets |
|---|---|
| 1AS `ST` | `SE` · `M` · `GE` · each `TM` specialty |
| 1AS `L` | `LP` · each `LE` specialty |
| 2AS any row | The same row in 3AS (100% by default, editable) |

- **The transition map** is fixed inside the organization domain (`educational-organization/transitions.ts`) and
  does not read `orientation_options` **(call)**.
- **Live indicator** under each source: «المجموع 100٪ ✓» or «95٪ ✗». An open source whose total ≠ 100% is a readiness
  blocker.
- **Default** from last year's flows, with a badge such as «84 من 140» (84 of 140). With no history, the cell stays
  empty.
- A closed target (section C) is disabled in the matrix.

### 5.9 Typed value vs default value

- A field that has a default is stored as `null` until the adviser types a value. The default is shown in grey with a
  badge naming its source («من الأقسام» from classes, «من التسجيلات» from enrollments, «تدفق السنة الماضية» last
  year's flow).
- A typed value is stored and shows a «يدوي» (manual) badge with a «رجوع للافتراضي» (back to default) button.
- So the defaults stay up to date when the data changes, and only what the adviser typed is frozen.

### 5.10 Completeness and readiness

- Each section heading shows a counter, e.g. «قواعد الانتقال: 9/11 صفًا» (promotion rules: 9/11 rows) and
  «التدفق: 2/3 مصادر = 100٪» (flows: 2/3 sources at 100%).
- Every gap appears in the readiness check (§7) with a link to the row itself.

### 5.11 Data schema (Zod, in `packages/shared/src/schemas/educational-organization.ts`)

```ts
const rowKey = z.string().regex(/^[0-9A-Z]+\|[A-Z]*\|[A-Z_]*$/);

const rowSettings = z.object({
  open: z.boolean().default(true),
  admissionAverage: z.number().min(0).max(20).nullable(),
  maxAge: z.number().int().min(10).max(30).nullable(),
  maxRepeats: z.number().int().min(0).max(5).nullable(),
  expectedExamPassRate: z.number().min(0).max(100).nullable(), // 4AM, 3AS only
  maxPerGroup: z.number().int().min(1).max(60).nullable(),     // null = inherit general
  approvedGroups: z.number().int().min(0).max(100).nullable(),  // null = current groups
  expectedIncoming: z.number().int().min(0).max(500).nullable(), // null = from enrollments
  expectedOutgoing: z.number().int().min(0).max(500).nullable(),
});

const feeder = z.object({
  id: z.string().uuid(),
  nameAr: z.string().trim().min(1).max(150),
  registered: z.number().int().min(0).max(2000),
  expectedPass: z.number().int().min(0).max(2000),
  enrolHerePct: z.number().min(0).max(100).nullable(), // middle: share joining us
  toST: z.number().int().min(0).nullable(),             // secondary only
  toL: z.number().int().min(0).nullable(),
}); // refine: expectedPass ≤ registered; toST + toL ≤ expectedPass

export const organizationSettingsBodySchema = z.object({
  general: z.object({
    defaultMaxPerGroup: z.number().int().min(1).max(60).default(40),
    minGroupSize: z.number().int().min(0).max(60).default(20),
    overcrowdingTolerance: z.number().int().min(0).max(10).default(0),
    rooms: z.number().int().min(0).max(300).nullable().default(null),
  }),
  rows: z.record(rowKey, rowSettings).default({}),
  extraRows: z.array(rowKey).default([]),        // rows opened for next year with no class today
  feeders: z.array(feeder).max(60).default([]),
  flows: z.record(rowKey, z.record(rowKey, z.number().min(0).max(100))).default({}), // absent source = default
});
```

The schema makes `maxPerGroup = 0` impossible (fixes defect 7). The school type decides which fields are shown: no
flow matrix in middle school, and `toST`/`toL` only in secondary.

---

## 6. Algorithm (pure functions in `packages/shared/src/domain/educational-organization/`)

### 6.1 Student classification

A function of the organization module, which does not import `pre-orientation/classify.ts` **(user)**:

```
classifyPromotion(average | null, ageAtReference, repeatCount, rule)
  → PASS | REPEAT | LEAVE | UNKNOWN
```

- Age at a reference date (31/12), not today's date.
- `UNKNOWN` (missing average) is neither counted as 0 nor dropped. It is shown in a «غير مصنَّف» (unclassified)
  column, and in the estimate it is spread over the pass/repeat/leave shares observed in the same class with the
  **largest-remainder** method (the total is kept exactly), with a warning line **(call, open)**.
- `TRANSFERRED` and `REMOVED` students are excluded.
- Manual status override with a mandatory reason.

### 6.2 Next-year headcount per (level L, stream/specialty s)

```
headcount(L, s) = repeaters(L, s)
                + from below(L, s)
                + expected arrivals(L, s)
                − expected transfers out(L, s)
from below:
  entry level         → Σ feeder schools (expected passers × share joining) [× core-stream share, secondary]
  level with no streams → passers(L−1)
  level with streams    → Σ_source passers(L−1, source) × rate(source → s)
groups(L, s)       = ⌈ headcount / max per group ⌉   (max = 0 is rejected by the schema)
average per group  = headcount / groups
difference         = groups − approved groups        (shortfall / surplus, §6.6)
```

- Top level (4AM, 3AS): passers leave the school (to lycée / with the diploma); shown as «مغادرون بالنجاح» (leaving
  with a pass).
- 3AS: when an "expected BAC pass rate" is set, it replaces the average-based classification to compute repeaters.
- **Level headcount = sum of its streams' headcounts**, always (fixes defect 4).
- Distribution over streams with the **largest-remainder** (Hamilton) method: flows add up to the passers exactly
  (fixes 1, 2, 3).
- Each source stream's rates must total 100%, otherwise the run is blocked (readiness blocker).

### 6.3 Where the default flow rates come from (in priority order)

1. **Any level with streams:** last year's actual flows from enrollments (who was in 1AS core stream X last year and
   is now in 2AS stream Y). This is student-record data, not an analysis result.
   - Counted: students enrolled with this adviser in both years who moved up one level.
   - Not counted: repeaters (same level both years; they are counted as repeaters), new arrivals (no class last year),
     transfers and leavers (no class this year).
   - Specialties: the flow is computed per specialty.
2. **2AS → 3AS:** identity (same stream/specialty) by default.
3. Otherwise: typed by the adviser.

No rate is taken from pre-orientation or from wishes **(user)**. Each rate shows its source («تدفق السنة الماضية: 84
من 140», last year's flow: 84 of 140), and the adviser can edit it.

Worked example: of last year's 1AS `ST` students, 140 are in 2AS here this year: 84 SE, 28 M, 16 TM, 12 GE →
60% · 20% · 11.4% · 8.6%. This year 150 passers are expected: 90 · 30 · 17.14 · 12.86 → floors 90 · 30 · 17 · 12 =
149; the remaining student goes to the largest fraction (0.86) → **90 · 30 · 17 · 13 = 150**.

Limits, stated in the UI:
- The first year of use has no history, so rates are typed by hand (the system is not released yet, so every adviser
  starts that way).
- Small numbers make the shares noisy; that is why the count ("84 of 140") is shown, not only the %.
- A newly opened stream/specialty has no history and starts at 0 until edited.
- Rates reflect last year's directorate quotas; the adviser corrects them when quotas change.
- Later: average the last two or three years when available **(call)**.

### 6.4 Arrivals and transfers

The student records do not know next year's transfers, but they know this year's (`status = TRANSFERRED`,
`enrolledOn` after the start of the year). They are used as an **editable default**, and the "why" line says so.

### 6.5 The "why" line

Per cell, for example:
> 2AS علوم تجريبية: 6 repeaters + 112 passers from ج.م علوم وتكنولوجيا × 55% = 62 + 3 arrivals − 1 transfer =
> **70** → ⌈70 / 40⌉ = **2 groups** (35 / group) · approved 3 → **surplus 1**

Per student:
> ف1 average = 8.75 < 10 · age 16 ≤ 17 · repeats 0 < 1 → **expected to repeat**

(The UI renders these lines in Arabic.)

### 6.6 Proposing new groups (on a shortfall) **(user)**

After each run, for every open row the function compares the **need** with what is **approved**:

```
effective max            = max per group + overcrowding margin
approved capacity        = approved groups × effective max
students without a seat  = max(0, headcount − approved capacity)
groups needed            = ⌈ headcount / effective max ⌉
proposed new groups      = max(0, groups needed − approved groups)
average after opening    = headcount / (approved groups + proposed new groups)
```

- **A row in shortfall** (proposed new groups > 0) is shown in red in the table, with a "why" line:
  > 1AM: expected headcount 172 · approved 4 groups × 40 = 160 · **12 students without a seat** → ⌈172/40⌉ = 5 →
  > **open 1 new group** (34.4 students/group after opening)
- **A newly opened row** (no class today, §5.2): approved groups = 0, so all its groups are proposals.
- **Rooms:** if (Σ approved + Σ proposed) > available rooms, the **room shortfall** is computed and stated in the
  request.
- **Surplus** (more approved groups than needed) is shown for information only and never enters the request.
- **The adviser decides per proposed row:** accept as is, change the number, or reject it and accept the
  overcrowding. Changing or rejecting needs a reason (an override of kind `GROUP_REQUEST`), which appears in the
  document.
- A seeded rules-engine rule "group shortfall" produces a diagnosis on the level and stream cards (§6.7).

### 6.7 Conditions (rules engine)

**Two kinds of conditions, kept apart:**

| | Promotion rules (§5.4) | Diagnostic conditions (this section) |
|---|---|---|
| Who sets them | The adviser, in the organization settings | The admin, in the existing rules pages (`/admin/diagnoses/[id]/rules`, `ConditionEditor`) |
| What they do | Drive the computation: pass / repeat / leave, headcounts, groups | Produce **diagnoses** (catalogue entries) and **proposed guidance groups**. They never change a number of the organization |
| Stored | `organization_settings` | `analysis_rules` with `analysis = EDUCATIONAL_ORGANIZATION` |

**What the old app had (TCO005), and where each part goes:**

| Old condition | Fields | New equivalent |
|---|---|---|
| `TCO005StudentCondition` | general average band; key-subject averages of the student's stream, "all" or "one" of them | STUDENT rule: `GENERAL_AVERAGE` band, and `SUBJECT_AVERAGE` bands combined with **AND** (= all) or **OR** (= one). The subjects are picked in the rule, not read from pre-orientation's stream profiles **(user: independence)** |
| `TCO005ClasseCondition` | rate band + average band | CLASS rule: `PROMOTION_RATE` (or `REPEAT_RATE`, `LEAVE_RATE`) band AND `GENERAL_AVERAGE` band |
| `TCO005EstablishmentCondition` | rate band + average band (its method always returned `false`) | No `ESTABLISHMENT` rule target exists in the engine today. LEVEL/STREAM rules cover the cases; establishment totals show in the card **(call, open)** |
| `ShedSetting.hasGroup` / `groupName` | Matching students put in a guidance group automatically | `proposeGroup` on a STUDENT rule: the matched students are **proposed** as a group; the adviser creates it with one click, as in the other analyses |
| — | The old app deleted diagnostics on every run but never evaluated a condition (defect 6) | Rules are evaluated on every run; a saved snapshot keeps its findings frozen |

**How it fits the engine (shared infrastructure, allowed by the core decision):**
- A new `ANALYSIS_RULE_META[EDUCATIONAL_ORGANIZATION]` entry: targets `STUDENT`, `CLASS`, `LEVEL`, `STREAM`;
  `supportsLevels: true` (a rule can be limited to some levels, e.g. only 1AM).
- New `Metric` kinds in `domain/conditions.ts`, listed in an `ORGANIZATION_ONLY_METRICS` set (like
  `PROGRESSIVE_ONLY_METRICS`), with `METRIC_BOUND_RANGE`, Arabic labels and value formatting.
- **No wish or orientation metric is allowed** for this analysis (`WISH_PROFILE`, `GRANTED_WISH`, `PROPOSAL_CHANGED`…):
  the meta entry does not list them, so `analysisRuleInputSchema` rejects them. The independence is enforced by the
  schema, not only by convention.
- Same engine semantics as everywhere: a missing value makes the condition unknown (`؟`), never 0, and an unknown
  condition does not match.
- Findings carry the usual "why" line (`whyLine`), e.g.
  «الفارق عن معدل الانتقال −0.40 ✓ (−1 ≤ الفارق < 0)».

**Student metrics** (`studentMetrics`)

| Metric | Value | Range |
|---|---|---|
| `GENERAL_AVERAGE` (existing) | The station's general average (T1, or T1+T2) | 0–20 |
| `SUBJECT_AVERAGE` (existing) | One subject's average at the station | 0–20 |
| `PROMOTION_GAP` | General average − the row's promotion average, in points (−0.40 = just below) | −20–20 |
| `EXPECTED_REPEAT` | 1 if classified REPEAT, else 0 | 0–1 |
| `EXPECTED_LEAVE` | 1 if classified LEAVE, else 0 | 0–1 |
| `REPEAT_COUNT` | Previous repeats (`enrollments.repeatCount`) | 0–5 |
| `AGE_MARGIN` | Max repeat age − age at the reference date, in years (0 = last year a repeat is allowed) | −10–10 |

**Group metrics** (`groupMetrics`)

| Metric | Value | Targets | Range |
|---|---|---|---|
| `GENERAL_AVERAGE` (existing) | Mean general average of the members | CLASS, LEVEL, STREAM | 0–20 |
| `PROMOTION_RATE` | % classified PASS | CLASS, LEVEL, STREAM | 0–100 |
| `REPEAT_RATE` | % classified REPEAT | CLASS, LEVEL, STREAM | 0–100 |
| `LEAVE_RATE` | % classified LEAVE | CLASS, LEVEL, STREAM | 0–100 |
| `UNCLASSIFIED_RATE` | % with no average | CLASS, LEVEL, STREAM | 0–100 |
| `GROUP_SHORTFALL` | Proposed new groups for next year (§6.6) | LEVEL, STREAM | 0–50 |
| `SEATLESS_STUDENTS` | Students without a seat in the approved groups | LEVEL, STREAM | 0–500 |
| `AVERAGE_GROUP_SIZE` | Next-year headcount ÷ groups actually kept (after the adviser's group decisions) | LEVEL, STREAM | 0–60 |
| `HEADCOUNT_CHANGE` | Next-year headcount vs current students, in % | LEVEL, STREAM | −100–100 |

- CLASS rules only use this year's metrics; next-year metrics do not exist per class.
- In secondary, a STREAM rule is evaluated **per organization row**, so each specialty is evaluated on its own and
  labelled «هندسة مدنية — الهندسة» **(call)**: groups are opened per specialty.
- The metric names in the UI are Arabic (e.g. `PROMOTION_GAP` = «الفارق عن معدل الانتقال», `AGE_MARGIN` = «السنوات
  المتبقية قبل سن الإعادة», `GROUP_SHORTFALL` = «الأفواج الناقصة»).

**Seeded default rules** (so it works on day one; the admin can edit or delete them) **(call)**

| # | Target | Condition | Diagnosis | Group |
|---|---|---|---|---|
| 1 | STUDENT | −1 ≤ `PROMOTION_GAP` < 0 | على عتبة الانتقال (just below the promotion average) | yes (دعم) |
| 2 | STUDENT | `EXPECTED_LEAVE` = 1 | خطر التسرب (risk of leaving the system) | yes (متابعة) |
| 3 | STUDENT | `EXPECTED_REPEAT` = 1 AND `REPEAT_COUNT` ≥ 1 | إعادة متكررة متوقعة (expected second repeat) | no |
| 4 | STUDENT | `EXPECTED_REPEAT` = 1 AND `AGE_MARGIN` = 0 | آخر فرصة للإعادة (last allowed repeat) | yes |
| 5 | CLASS | `REPEAT_RATE` ≥ 30 | نسبة إعادة مرتفعة في القسم | — |
| 6 | LEVEL, STREAM | `GROUP_SHORTFALL` ≥ 1 | عجز في الأفواج | — |
| 7 | LEVEL, STREAM | `AVERAGE_GROUP_SIZE` > 40 | اكتظاظ متوقع (catches proposals the adviser rejected) | — |
| 8 | LEVEL, STREAM | `UNCLASSIFIED_RATE` ≥ 10 | نقص في النقاط | — |

Each seeded rule points to a diagnosis catalogue entry; where no fitting entry exists, the seed adds one. The
thresholds (30%, 40, 10%) are the author's proposal and should be checked against practice **(open)**.

**Where the findings show:**
- A «التشخيصات» (diagnoses) tab in the organization workspace: findings grouped by diagnosis
  (`groupFindingsByDiagnosis`), each with its "why" line, and the proposed groups with a create button.
- The card part (§8.1): a student's diagnoses on the STUDENT card; class, level and stream diagnoses on their cards.
- The minutes: a summary of diagnoses per level (counts), not per student **(call)**.
- Findings are stored in the saved snapshot, like the numbers.

---

## 7. UI/UX — built like the term analysis page **(user)**

The workspace reuses the layout, wording and behaviour of `/analyses/term-analysis` (`app/(app)/analyses/term-analysis/page.tsx`),
so an adviser who knows the term analysis already knows this page. Where the term analysis has no equivalent (settings,
group proposals, flows), the addition uses the same building blocks (`ListPage`, `ListPage.Card`, the tab strip, the
segmented switch, `StatsTable`-style tables).

**Lifecycle = the term analysis's, not a draft (user, 2026-12-09):** readiness → «تنفيذ التحليل»
(live result, nothing stored) → «حفظ النتيجة» (stores a snapshot for the station; every save is kept in the history) →
«طباعة التقرير الرسمي» and «طلب فتح أفواج جديدة» from the saved snapshot. There is no finalize/reopen step: what is
printed is always the last saved snapshot, and re-running never changes it until the adviser saves again. A later save can replace a snapshot that was already
printed; the history keeps every earlier copy.

### 7.1 Page anatomy

**Route and header** — `/analyses/educational-organization`, linked from the analyses hub (`/analyses`, entry
«التنظيم التربوي» already listed there) and from the reference-card step «دراسة التنظيم التربوي وتقدير الخريطة التربوية»
(the step only opens the page; it passes no data). Shown to middle and secondary advisers.

```
التحليلات › التنظيم التربوي
التنظيم التربوي                       [سجل النسخ المحفوظة] [تصدير Excel] [طباعة التقرير الرسمي] [طلب فتح أفواج جديدة] [■ حفظ النتيجة]
تقدير تعداد السنة القادمة وعدد الأفواج لكل مستوى وشعبة، مع سبب كل رقم.
```

| Header action | Like the term analysis | Shown when |
|---|---|---|
| «سجل النسخ المحفوظة» | `SnapshotHistoryModalButton`: saved copies of this station, newest first, with «الفرق عن النسخة السابقة» | At least one save |
| «تصدير Excel» | Same button | A result is shown. Exports the organization table |
| «طباعة التقرير الرسمي» | Same green link, `studioUrl('organization-minutes', …)` | A saved snapshot exists |
| «طلب فتح أفواج جديدة» | Same style as the print link, `studioUrl('organization-group-request', …)` (§7.3) | A saved snapshot exists **and** it has a shortfall |
| «حفظ النتيجة» | Same dark primary button | A result is shown, current year only |

**Toolbar card** (same white rounded card under the header):

```
[ الفصل الأول | الفصلان 1+2 ]   المستوى: [كل المستويات (612 تلميذ) ▾]          نطاق العرض: 1AM   [▶ تنفيذ التحليل]
```

- **Station switch** = the `TermSwitch` segmented control with two options: «الفصل الأول» (ف1, T1) and «الفصلان الأول
  والثاني» (ف2, T1+T2). A later "annual" station adds a third option. Kept in the URL (`?station=`), like `?term=`.
- **Level filter** — the same select «كل المستويات (N تلميذ)» / one level; filters every tile, card and tab; shows the
  «نطاق العرض» badge. It never changes the computation (the level below still feeds the level above).
- **Run button** — «تنفيذ التحليل» → «إعادة التحليل» once a result is shown, spinning icon «جاري التحليل…» while it
  runs; disabled while readiness blocks.

**Body, top to bottom** (same order as the term analysis):

1. `ListPage.Alert` for action messages.
2. **Stale notice** (amber), as in the term analysis: «تغيّرت المعطيات بعد آخر حفظ — احفظ النتيجة من جديد» when
   grades, enrollments or settings changed after the saved snapshot.
3. **Settings card** «إعدادات التنظيم التربوي» — the collapsible card of §5 (shape of `PreOrientationSettingsForm`).
   Collapsed when every section is complete, open when readiness reports a settings gap; its own «حفظ الإعدادات»
   button. This is the one block the term analysis does not have **(call)**.
4. **Readiness banner** «جاهزية البيانات» — same component behaviour as `TermReadinessBanner`: problems with a
   «إصلاح» link (to the settings row, the grades import, the classes page), passed checks in green, and «تنبيهات تؤثر
   على دقة التحليل» for warnings. Codes and wording:

   | Code | Blocks | Problem (Arabic) | OK (Arabic) |
   |---|---|---|---|
   | `NO_ENROLLMENTS` | yes | لا يوجد تلاميذ مسجلون | التلاميذ مسجلون |
   | `NO_TERM_GRADES` | yes | نتائج الفصل غير مستوردة | نتائج الفصل مستوردة |
   | `STUDENTS_WITHOUT_AVERAGE` | no | تلاميذ دون معدل (يُصنَّفون «غير مصنَّف») | لكل التلاميذ معدل |
   | `RULES_INCOMPLETE` | yes | قواعد الانتقال ناقصة في N صفوف | قواعد الانتقال مكتملة |
   | `FLOWS_NOT_100` | yes | نسب التدفق لا تساوي 100٪ في N مصادر | نسب التدفق مكتملة |
   | `FLOW_TO_CLOSED_ROW` | yes | نسبة تدفق نحو شعبة مغلقة | — |
   | `NO_FEEDERS` | no | لا توجد مؤسسات مغذية لمستوى الدخول | المؤسسات المغذية محددة |
   | `NO_RULES` | no | شروط التشخيص غير محددة | شروط التشخيص محددة |
   | `PAST_YEAR_HISTORY_ONLY` | — | same as term analysis: past years show the saved copy only | |

5. **Empty state** (readiness passes, nothing run yet) — same card: «البيانات جاهزة لدراسة التنظيم التربوي
   (الفصل الأول)» · «اضغط على «تنفيذ التحليل» لعرض تعداد السنة القادمة والأفواج.» · [▶ بدء التحليل].
6. **Loading** — the same three pulsing skeleton bars, for the page load and for a run.
7. **Summary tiles** (like `SummaryTiles`): التعداد الحالي · ناجحون متوقعون (٪) · معيدون (٪) · متسربون (٪) ·
   غير مصنَّفين · تعداد السنة القادمة · الأفواج: اللازمة / المعتمدة · **أفواج جديدة مقترحة** (red when > 0) ·
   الحجرات: اللازمة / المتاحة (when rooms are set).
8. **Overview card** (like `DistributionOverviewCard`): per level, one stacked bar pass / repeat / leave / unclassified
   with counts and %, and next to it the next-year headcount with groups needed vs approved.
9. **Comparison card** (like `YearOverYearCard`): on ف2, «المقارنة مع الفصل الأول» — per level/row: headcount, groups
   and shortfall at ف1 (last saved ف1 snapshot) vs now, with the difference. Hidden when ف1 has never been saved.
10. **Tabbed card** — same tab strip (icon, label, count badge), tab kept in the URL (`?tab=`):

| Tab | Icon | Count badge | Content |
|---|---|---|---|
| «التنظيم» | `Building2` | rows | The organization table (§7.2). Sub-tabs like `GroupsTab`: «المستويات» · «الشعب والتخصصات» (secondary only), with the legend dots: red «عجز», amber «فائض», green «كافٍ». Clicking a row opens its "why" panel |
| «الأفواج الجديدة» | `PlusSquare` | rows in shortfall | One line per row in shortfall: "why" line, proposed number, the adviser's decision (قبول / تعديل / رفض) with the reason field (§6.6). Empty state «الأفواج المعتمدة كافية» |
| «الأقسام» | `School` | classes | This year per class: registered, pass / repeat / leave / unclassified (count and %), average of passers; legend «مكتمل/ناقص» as in the term analysis. Clicking a class opens «التلاميذ» filtered on it, like `onSelectClass` |
| «التلاميذ» | `Users` | students | Like `StudentsTable`: search «ابحث عن تلميذ أو قسم», filter by status (ناجح / معيد / متسرب / غير مصنَّف), columns average, age, repeats, status, "why" line; status override with reason from the row menu |
| «التدفقات» | `GitFork` | sources | Secondary only: for each source row, the passers and how they split over the targets (count and %), with the rate's source badge |
| «التشخيصات» | `Stethoscope` | diagnosed students | `DiagnosesPanel` behaviour unchanged: grouped by diagnosis with the "why" line, «أفواج إرشادية مقترحة» with «إنشاء فوج», «برمجة مقابلة», «بطاقة متابعة», «ضبط شروط التشخيص» and «استعراض دليل التشخيص» links; actions need a saved result («احفظ النتيجة أولا») |

**What if** — a «ماذا لو» toggle in the toolbar. While on, edits in the settings card recompute in the browser with the
same pure function without saving, and the «التنظيم» table shows a «الفرق» column against the last run; «اعتماد في
الإعدادات» saves the settings and re-runs. The term analysis has no such mode; it is added in the same visual
language **(call)**.

**Shared UI pieces** — the term analysis components live in its route folder. To reuse them without importing from
another analysis, the generic ones (`TermSwitch` → a generic segmented switch, the readiness banner, the snapshot
history modal, the tab strip) move to `components/analyses/`, and both pages import them from there. This is a
behaviour-preserving refactor of the term analysis page, done in its own slice **(call)**.

### 7.2 The organization table («التنظيم» tab)

One row per level / stream / specialty, grouped under level headings, specialties under their stream:

| Column | Arabic header |
|---|---|
| Row | المستوى / الشعبة |
| Registered | المسجلون |
| Pass · Repeat · Leave · Unclassified | ناجح · معيد · متسرب · غير مصنَّف |
| Leaving with a pass (top level) | مغادرون بالنجاح |
| From below · Arrivals · Transfers out | قادمون من المستوى الأدنى · وافدون · محوَّلون |
| **Next-year headcount** | **تعداد السنة القادمة** |
| **Groups needed** · average per group | **الأفواج اللازمة** · متوسط الفوج |
| Current · Approved | الحالية · المعتمدة |
| Shortfall / surplus | عجز / فائض |
| **Proposed new groups** | **أفواج جديدة مقترحة** |

- A level heading row carries the level totals (= sum of its rows).
- Shortfall rows have a red marker; surplus amber; enough green — the same dot legend as the term analysis.
- Clicking a cell or row opens a side panel with its "why" line (§6.5) and the students behind the number.
- Cell overrides (headcount or groups) with a mandatory reason are made from that panel, and marked «يدوي».

### 7.3 Document «طلب فتح أفواج تربوية جديدة» (request to open new groups) to the Directorate of Education

- **Display only (user):** the document opens in the **file viewer**, i.e. the documents studio
  (`/documents/studio/[template]`) through `studioUrl(...)`, the same way as «طباعة التقرير الرسمي» in
  pre-orientation:
  `studioUrl('organization-group-request', '/educational-organization/group-request/data?station=…', 'طلب فتح أفواج
  جديدة (ف1)', '/analyses/educational-organization?station=…')`. There the adviser previews, edits, prints or saves it as PDF.
- **When:** the «طلب فتح أفواج جديدة» header button appears only when a **saved snapshot** exists (numbers frozen), and
  only when that snapshot has a shortfall.
- **No request tracking (user):** no status (sent, answered…), no requests table, no record of the directorate's
  reply. What happens after printing is outside the system: the director signs and sends it. If the directorate grants
  groups, the adviser types them into "approved groups" and regenerates.
- **Content** (Arabic, official form; the wording is the author's proposal, as no official template was found in the
  old app **(call)**):
  1. Header: الجمهورية · وزارة التربية الوطنية · مديرية التربية لولاية (from `establishments.wilaya`) · the school ·
     the next school year · reference and date.
  2. Subject: «طلب فتح أفواج تربوية إضافية بعنوان السنة الدراسية …».
  3. A generated opening paragraph: «بناءً على نتائج الفصل الأول (أو الفصلين) ودراسة التنظيم التربوي، يتبين أن الأفواج
     المعتمدة لا تكفي لاستقبال التلاميذ المتوقعين…».
  4. A table of every row in shortfall: level · stream/specialty · expected headcount · approved groups · capacity ·
     students without a seat · **new groups requested** · average per group after opening · justification (short "why"
     line).
  5. Totals, and the room situation (available · needed · shortfall).
  6. The adviser's note (free text), and signatures: مستشار التوجيه · مدير المؤسسة.
- **No shortfall:** the button is hidden, and «الأفواج المعتمدة كافية» (the approved groups are enough) is shown.
- **ف1 and ف2:** each station has its own document, built from its last saved snapshot.
- **Data:** `GET /educational-organization/group-request/data?station=` returns the document content from the
  last saved snapshot and its `GROUP_REQUEST` decisions, with no extra storage.

---

## 8. Boundaries with the rest of the system

| With | What |
|---|---|
| **Any other analysis** | **Nothing, in either direction (user).** No reads, no writes, no code imports |
| Student records, enrollments, classes, grades | Inputs only (read) |
| Generic rules engine | Its own `ANALYSIS_RULE_META` entry and organization-only metrics → diagnoses and proposed guidance groups (fixes defect 6). Seeded default rules (§6.7) |
| Cards (mandatory contract) | Part `EDUCATIONAL_ORGANIZATION` (§8.1), shown next to the other parts without reading them |

### 8.1 Card part `EDUCATIONAL_ORGANIZATION`

| Scope | Content |
|---|---|
| STUDENT | Expected status (pass/repeat/leave/unclassified) + "why" line + override, if any |
| CLASS | Registered; pass/repeat/leave as counts and %; average of passers |
| LEVEL | Next-year headcount, groups, average per group, shortfall/surplus, new groups requested |
| STREAM (secondary) | Same as LEVEL for the stream + flows in and out |
| ESTABLISHMENT | Totals, groups vs rooms, total new groups requested, main warnings |

SUBJECT is not concerned.

---

## 9. Golden tests (fixture school)

- Each defect in §2.2 is a test that fails on the old logic and passes on the new one, in particular: flows = passers ·
  level headcount = Σ streams · the entry level receives from feeder schools · max 0 rejected by the schema · missing
  average ≠ 0 · age at the reference date.
- Boundary test: no file in `educational-organization/` (shared, api and web) imports from another analysis module
  (ESLint `no-restricted-imports` on the folder) **(call)**.
- `UNKNOWN` spread with the largest remainder, nothing lost.
- Group proposals: 172 students, approved 4 × 40 → 1 new group · same case with margin 3 (4 × 43 = 172) → no proposal ·
  newly opened row → all its groups proposed · room shortfall computed · no document without a shortfall.
- Conditions: each seeded rule matches its fixture students and only them · a missing average gives an unknown
  condition, not a match · a rule using a wish/orientation metric is rejected by `analysisRuleInputSchema` for this
  analysis · CLASS rules cannot use next-year metrics · findings of a saved snapshot do not change on a re-run.
- A saved snapshot changes only on «حفظ النتيجة»; every save adds a history row; the stale notice appears when inputs
  change after the save.
- UI (web tests, like the term analysis page tests): readiness shown before any run, run button disabled while
  blocked, print and request buttons hidden until saved, request button hidden without a shortfall, level filter
  changes tiles and tabs, tab and station kept in the URL.
- Adviser isolation (tenant scoping) in the repository.

---

## 10. Data model (one migration, re-seedable data)

- `organization_settings(adviser_id, school_year_id, body jsonb, version, updated_at)` — unique (adviser, year).
- `organization_snapshots(adviser_id, school_year_id, station, saved_at, inputs_version, payload jsonb)` — unique
  (adviser, year, station); the latest «حفظ النتيجة», like `term_analysis_snapshots`.
- `organization_snapshot_history(adviser_id, school_year_id, station, saved_at, inputs_version, payload jsonb)` —
  append-only, one row per save, for «سجل النسخ المحفوظة» and its diff, like `term_analysis_snapshot_history`.
- `organization_overrides(adviser_id, school_year_id, station, kind 'STUDENT_STATUS'|'CELL'|'GROUP_REQUEST', student_id NULL, cell_key NULL,
  value, reason_ar)`.
- No foreign keys to any other analysis's tables, and no change to the pre-orientation or progressive-orientation
  tables.

---

## 11. Delivery in vertical slices

1. **shared:** `classifyPromotion` and the organization functions inside their own module + schemas + golden tests +
   the import-boundary rule. No change to other analysis modules.
2. **api:** migration, settings, readiness, run (`?run=false|true`, like the term analysis), overrides, save result +
   history + stale check, card refresh on save.
3. **web, shared pieces:** move the term analysis's generic UI (segmented switch, readiness banner, snapshot history
   modal, tab strip) to `components/analyses/`; behaviour-preserving, term analysis tests stay green.
4. **web, the page:** `/analyses/educational-organization` as in §7 (header actions, toolbar, settings card, readiness,
   tiles, overview, ف1 comparison, the six tabs, what if), card part renderer.
5. **Official minutes** and the **request to open new groups**, both as documents-studio templates.
6. **Conditions:** the `ANALYSIS_RULE_META` entry, the organization metrics in `domain/conditions.ts` (labels,
   ranges, formatting), the analysis in the admin rules pages and `ConditionEditor`, the seeded rules, the diagnoses
   tab. `conditions.ts`, `analysis-rules.ts` and `ConditionEditor.tsx` have uncommitted changes in the working tree
   today (2026-12-09); this slice starts only once that work has landed (AGENTS.md §2.4).
7. **Later:** a third "annual" station on the three terms' averages (straight from grades, not from class councils),
   and teacher needs (groups × weekly hours per subject).

---

## 12. Open questions for the product owner

1. **Settled:** complete independence from every other analysis **(user, 2026-12-09)**.
2. Default flow rates from last year's flows in enrollments (§6.3): accepted, or typed only?
3. Unclassified policy: spread with the largest remainder over the class shares, or excluded with a blocker above a
   given share?
4. The third "annual" station (three terms): now or later?
5. Default promotion rules (average 10, age and repeats per level): which official text is the reference?
6. Conditions: add an `ESTABLISHMENT` rule target to the engine (the old app had establishment conditions), or keep
   LEVEL/STREAM only? And are the seeded thresholds (repeat rate 30%, 40 per group, 10% unclassified) right?
7. **Settled:** lifecycle = the term analysis's «حفظ النتيجة» + history, no finalize/reopen lock **(user,
   2026-12-09)**.
