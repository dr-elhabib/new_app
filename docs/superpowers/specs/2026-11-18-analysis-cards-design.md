# Analysis Cards (بطاقات المتابعة): Stored, Part-Composed Tracking Cards

## Intent & Why

School guidance advisers need the origin app's per-entity "analysis
cards" (بطاقة متابعة): pick a student / class / level / subject /
specialty / establishment + school year and see the origin's
statistical tables — subject averages, grade-range distributions,
success/repeat/dropout situation, and the guidance follow-up summary.
The new project has all the raw data (grades, enrollments, casework)
but no such card.

Five firm decisions from the adviser (project owner) shape this design:

1. **Statistical tables, origin-style** — computed tables (averages,
   the 18-20 / 16-18 / … buckets, success/dropout), not only the
   rule-based diagnostic findings.
2. **Compute belongs to the analysis; the card only reads.** Computing
   and **storing** the card data happens when the adviser runs the
   analysis. A card page never computes and has no generate/refresh
   button.
3. **All six scopes:** Student, Class, Level, Subject, Specialty,
   Establishment.
4. **Each analysis contributes a part; cards are assembled from parts.**
   A card is an ordered list of **parts**. Every analysis produces its
   own part(s). Adding a new analysis later adds a part that appears in
   the cards automatically, with no card-page change.
5. **Levels and Specialties are real tables, not varchars; seeded;
   Specialty only for secondary.** Level and Specialty become proper
   FK'd lookup tables, and `classes` references them by id. The tables
   are seeded. Specialty (شعبة/تخصص) applies only to secondary
   establishments.
6. **An authoritative markdown guide governs adding a new analysis.**
   A checked-in `.md` file documents the Card Part Contract and the
   exact steps to add a new analysis + its card part. It must be
   respected (followed and kept current) whenever a new analysis is
   created — the contract lives in docs, not only in people's heads.

Storing the computed result is the "saved results" the `past-schooling`
service already anticipates in its comments (decision 3.4).

## Prerequisites & Migration (this work does these first)

### P0 — Merge the curriculum branch into main

The `worktree-curriculum` branch already defines the lookup tables this
design needs (`apps/api/src/db/schema/curriculum.ts`) and their seed
(`apps/api/src/db/seeds/curriculum.ts`):

- `levels` — `id`, `code` (`1AM`, `2AS`, …), `nameAr`, `schoolType`
  (`PRIMARY` | `MIDDLE` | `SECONDARY`), `orderIndex`.
- `streams` — `id`, `code` (`ST`, `SE`, …), `nameAr`. **This is the
  Specialty table.**
- `curriculum` — subject × level × (optional) stream + coefficient.

Merge that branch to main (owner-approved). This brings the tables and
seed in one place; the cards work builds on top. Assumes the curriculum
branch is review-complete; its merge is a precondition, resolved by
normal conflict resolution (never by discarding either side).

### P1 — `classes` FK migration (deferred on both branches; picked up here)

`classes.level` / `classes.stream` are varchar today. Migrate to FKs:

1. Add nullable `level_id` int → `levels.id` and `specialty_id` int →
   `streams.id` to `classes`.
2. Backfill `level_id` from `levels WHERE code = classes.level`.
3. Backfill `specialty_id` from `streams WHERE code = classes.stream`
   **only where the class's level is SECONDARY**; leave null otherwise.
4. Make `level_id` NOT NULL + FK; `specialty_id` stays nullable (only
   secondary classes carry one).
5. Drop `classes.level` / `classes.stream` varchars.
6. Update code referencing the old columns (ripple table below).

Specialty-only-for-secondary is enforced by the data: non-secondary
classes get `specialty_id = NULL`, so no specialty cards are produced
for them.

### Ripple effects of P1

| File / area | Change |
|-------------|--------|
| `apps/api/src/db/schema/students.ts` | `classes.level` → `levelId` FK, `stream` → `specialtyId` FK |
| `packages/shared/src/schemas/classes.ts` | level/stream string fields → id fields (+ resolved name for display) |
| `apps/api/src/students/classes.service.ts` | resolve level code → levelId, stream code → specialtyId on create |
| `apps/api/src/grades/lock.service.ts` | join `levels` instead of reading varchar, if it uses level |
| `apps/api/src/analyses/past-schooling/` | group by `levelId` / `streams` instead of varchar |
| `apps/api/src/imports/*` | resolve level/stream codes to ids on import |
| Frontend class pages | display level/specialty `nameAr` from joined data |

### P2 — Seed

Ensure `seeds/curriculum.ts` (levels + streams + curriculum) is wired
into `apps/api/src/db/seed.ts` and runs. Levels seeded for all school
types with `schoolType` + `orderIndex`; streams seeded for the
secondary specialties. (Comes from the merged branch; this step just
confirms it is active on main.)

## Goals

1. Six analysis card views (read-only): **Student, Class, Level,
   Subject, Specialty, Establishment**.
2. A card is rendered from an ordered list of **parts**; each part is
   produced by one analysis for the scopes it declares.
3. Ship two built-in parts: **`GRADES`** (origin-style statistical
   tables) and **`PAST_SCHOOLING`** (matched diagnoses + reasons).
4. The analysis computes the whole six-scope, all-parts dataset for the
   adviser's current year and **stores** it as one snapshot (triggered
   from the analysis area, not a card).
5. Card pages are pure readers: fetch the snapshot, filter to the
   selected entity, render each part via a renderer keyed by part type.
6. Level and Specialty resolve through the FK tables (labels from
   `levels.nameAr` / `streams.nameAr`); Specialty cards exist only for
   secondary.
7. Extensible but lightweight: a new analysis = one backend producer +
   one frontend renderer.
8. Ship the **analysis-author guide** (`docs/analyses/adding-an-analysis.md`)
   that any new analysis must follow, referenced from the code so it is
   respected.

## Non-Goals

- A compute/refresh control on a card. Compute is an analysis action.
- The heavy origin script registry (TCScriptService) / per-user script
  binding.
- Auto-recompute on grade import / term lock, PDF/print export, and a
  compare-two-entities view (deferred).

## Anti-Goals

- Don't recompute card data on card open — read the stored snapshot.
- Don't put the compute trigger in the card UI.
- Don't hardcode card parts into the page — loop over snapshot parts.
- Don't resolve the curriculum merge by discarding either side.
- Don't leave `classes.level`/`stream` as varchar once migrated — the
  FK is the source of truth.
- Don't hardcode grade-bucket thresholds inside SQL — one shared
  constant.
- Don't show a stale snapshot as fresh — surface `computedAt`.

## Constraints

- Drizzle ORM + PostgreSQL; migrations via drizzle-kit.
- Shared package holds domain types + the pure part producers; API holds
  DB schema, storage, and the compute service. Frontend is Next.js App
  Router + existing Odoo-style components and `apiFetch`.
- After P1, `classes` carries `levelId` (NOT NULL) and `specialtyId`
  (nullable, secondary only). Level/Specialty cards group on these ids.
- `streams` has no `schoolType`; secondary-ness comes from the level.
  Only secondary classes carry a `specialtyId`, so only secondary
  specialties ever get a card.
- Establishment card scopes to the adviser's own data for the year.
- Adviser-scoped; past years are history/read-only.
- Grades live per (student, year, term, subjectCode, classId) with a
  nullable numeric `mark` and an `isAbsent` flag.

## Approaches Considered

How the card data is produced, stored, and composed. (The *what* is
decided.)

### A. On-demand aggregation per card endpoint
Recompute from `grades` on every open. **Rejected** — contradicts
"compute in the analysis, card only reads."

### B. Analysis computes once → stores a part-composed snapshot → cards read it (chosen)
Each analysis exposes part producers; running the analysis assembles one
snapshot row (JSONB) per adviser+year holding, per entity, its ordered
parts. Card pages fetch the snapshot, filter, and render each part via a
keyed renderer. **Pros:** matches all decisions; card opens are one row
read; producers are pure/golden-testable; new analysis = producer +
renderer. **Cons:** staleness between runs (shown via `computedAt`);
JSONB opaque to SQL (fine — read whole).

### C. Snapshot row per entity, or per (entity, part)
**Rejected for now** — finer-grained than needed; dataset is computed
and read together.

## Card Part Contract

Minimal extensibility mechanism.

**Backend (shared package)** — a part producer is a pure function:

```ts
type CardScope = 'STUDENT' | 'CLASS' | 'LEVEL' | 'SUBJECT' | 'SPECIALTY' | 'ESTABLISHMENT';

interface CardPartProducer {
  key: string;                 // 'GRADES' | 'PAST_SCHOOLING' | …
  titleAr: string;
  scopes: CardScope[];
  order: number;
  produce(input: CardComputeInput): PartsByEntity;  // pure
}

interface CardPart { key: string; titleAr: string; order: number; data: unknown; }
```

The compute service runs every producer and merges results so each
entity gets `parts: CardPart[]` sorted by `order`.

**Frontend** — a registry maps part key → renderer:

```ts
const CARD_PART_RENDERERS: Record<string, (data: unknown) => ReactNode> = {
  GRADES: renderGradesPart,
  PAST_SCHOOLING: renderPastSchoolingPart,
};
```

A card renders `entity.parts.map(p => CARD_PART_RENDERERS[p.key]?.(p.data))`,
skipping unknown keys. **Adding an analysis later** = one producer
(registered in the compute list) + one renderer (registered in the map).

### The analysis-author guide (`docs/analyses/adding-an-analysis.md`)

A checked-in markdown file is the authoritative contract for adding a
new analysis. It must be **respected**: followed when creating an
analysis, and updated in the same change if the contract itself moves.

**Placement & discoverability.** The guide lives at
`docs/analyses/adding-an-analysis.md`. It is referenced from where an
author will be working so it is not missed:
- `apps/api/src/analyses/README.md` (new, one line) → links the guide.
- A root `CLAUDE.md` (new) → links the guide, so an agent adding an
  analysis loads the contract automatically.
- A comment at the head of the producer-registry file points to it.

**Contents (what the guide spells out):**
1. What an analysis is here, and that **every analysis contributes at
   least one card part** (decision 4).
2. The Card Part Contract: `CardPartProducer` shape, pure `produce`,
   `scopes`, `order`, and the `CardPart` payload rule (typed `data`).
3. Backend checklist: write the producer (pure, in the shared package),
   add its `data` schema + type, register it in the compute producer
   list, write a golden test (like `past-schooling.golden.test.ts`).
4. Frontend checklist: write the renderer, register it in
   `CARD_PART_RENDERERS`, keep it tolerant of empty data.
5. Scope rules: which of the six scopes a part may target, and that
   non-applicable scopes simply receive no part.
6. Naming: stable uppercase `key`, Arabic `titleAr`, where files go.
7. Snapshot/compat note: parts are stored in the snapshot, so a key
   rename needs a recompute; unknown keys are skipped on read.
8. A worked mini-example (a trivial second part) end to end.

## Data Model

### Storage (new)

New table `analysis_card_snapshots` (`apps/api/src/db/schema/analyses.ts`):

| Column | Type | Notes |
|--------|------|-------|
| `id` | serial pk | |
| `adviser_id` | int not null → users | cascade |
| `school_year_id` | int not null → school_years | cascade |
| `computed_at` | timestamptz not null | shown in the UI |
| `payload` | jsonb not null | six-scope, part-composed dataset |
| unique | (`adviser_id`, `school_year_id`) | one per adviser-year; a run upserts |

```ts
interface EntityCard { label: string; parts: CardPart[]; }
interface AnalysisCardDataset {
  computedAt: string;
  students: Record<number, EntityCard>;
  classes: Record<number, EntityCard>;
  levels: Record<number, EntityCard>;       // by levelId
  subjects: Record<string, EntityCard>;     // by subject code
  specialties: Record<number, EntityCard>;  // by streamId (secondary)
  establishment: EntityCard;
}
```

### The two built-in parts

Grade buckets — shared constant:

```ts
export const GRADE_BANDS = [
  { key: '18_20', min: 18, max: 20.01 }, { key: '16_18', min: 16, max: 18 },
  { key: '14_16', min: 14, max: 16 },    { key: '12_14', min: 12, max: 14 },
  { key: '10_12', min: 10, max: 12 },    { key: 'lt_10', min: 0,  max: 10 },
] as const;
```

**Part `GRADES`** — `data` by scope:

```ts
// Class / Level / Specialty / Establishment
interface AggregatedGradesData {
  overallAverage: number | null; totalStudents: number; achieversCount: number;
  subjects: Array<{ subjectCode: string; nameAr: string; subjectAverage: number | null;
    bands: Record<BandKey, { count: number; pct: number }>; }>;
}
// Student
interface StudentGradesData {
  subjects: Array<{ subjectCode: string; nameAr: string;
    marks: Record<string, number | null>; average: number | null; }>;
  generalAverage: number | null;
}
// Subject — per-class breakdown of one subject
interface SubjectGradesData {
  subjectCode: string; nameAr: string;
  classes: Array<{ classId: number; classLabel: string; levelLabel: string;
    studentCount: number; average: number | null;
    bands: Record<BandKey, { count: number; pct: number }>; }>;
}
```

**Part `PAST_SCHOOLING`** — from existing findings (all scopes except
Subject):

```ts
interface PastSchoolingPartData {
  findings: Array<{ diagnosisTitleAr: string; whyAr: string }>;
  diagnosisCount: number;
}
```

### Backend API (new)

Adviser-scoped, under `apps/api/src/analyses/`:

| Endpoint | Area | Purpose |
|----------|------|---------|
| `POST /analyses/cards/compute` | analysis | Run all producers for current adviser+year, upsert the snapshot, return it. Invoked from the analysis UI. |
| `GET /analyses/cards` | card read | Return the stored snapshot (or `{ computedAt: null }`). Allowed for past years. |

Service `AnalysisCardsService`: loads classes (with `levelId` /
`specialtyId`), enrolled students, marks-per-term, subject names, level
& stream names, and findings (lean: reuse `PastSchoolingService.get`);
runs the producers; upserts on `compute`; plain read on `get`.

### Frontend (new)

Six **read-only** pages under `/analyses/cards/`. **The school year is
the app's globally selected year** — no per-page year picker. `apiFetch`
already sends the selected year as the `x-school-year` header, and
`GET /analyses/cards` / `POST …/compute` resolve the year from scope, so
the snapshot shown always matches the global year selector.

| Page | Route | Entity selector |
|------|-------|-----------------|
| Student | `/analyses/cards/student` | Class → Student |
| Class | `/analyses/cards/class` | Class |
| Level | `/analyses/cards/level` | Level (from `levels`) |
| Subject | `/analyses/cards/subject` | Subject |
| Specialty | `/analyses/cards/specialty` | Specialty (from `streams`, secondary only) |
| Establishment | `/analyses/cards/establishment` | (global year only) |

Each page: `GET /analyses/cards` once, filter to the selected entity,
render `entity.parts` via the renderer registry. No compute button;
show `computedAt`; empty state → analysis page when no snapshot. The
**compute/save** action ("حفظ النتائج") lives on the analysis page.

Update `HeaderQuickActions` links to the six routes. Shared pieces:
`CardEntityPicker`, `GradeBandTable`, `CardSection`, `CARD_PART_RENDERERS`.

### Shared types (new)

`packages/shared/src/schemas/analysis-cards.ts`: `AnalysisCardDataset`,
`EntityCard`, `CardPart`, `CardScope`, `CardPartProducer`,
`CardComputeInput`, the built-in part data shapes, `GRADE_BANDS`,
`BandKey`, snapshot response type. Re-exported from the index.

## Deferred (explicit follow-ups)

- Further analysis parts: comparative T1↔T2 (TCE004), TCO guidance /
  pre-orientation, interview/follow-up timeline (TCG001) — each a new
  producer + renderer.
- Auto-recompute on grade import / term lock.
- PDF/print export; compare-two-entities view.

## What's Left to the Builder

- The curriculum merge itself (conflict resolution on `schema/index.ts`,
  `seed.ts`, and any overlapping files).
- Exact Drizzle queries for classes/enrollments/marks/subject names and
  level/stream name joins after the FK migration.
- Findings source: reuse `PastSchoolingService.get` (lean) vs rule
  engine directly.
- Subject part per-class breakdown; Establishment aggregate over all
  classes.
- Empty-data handling: missing grades/students/marks render an empty
  part, not an error; a card with zero applicable parts shows an empty
  state. Non-secondary → no specialty cards.
- Where the "حفظ النتائج / Save results" action sits in the analysis UI.
- Loading/skeleton states and empty-state copy.
- Test strategy: golden tests per producer + an e2e for
  migration→seed→compute→get→read.
- Writing `docs/analyses/adding-an-analysis.md` and wiring its
  references (`apps/api/src/analyses/README.md`, root `CLAUDE.md`,
  producer-registry header comment) so it is respected.
- Whether absent marks (`isAbsent`) are excluded from averages like
  `past-schooling` excludes null marks (lean: yes).
