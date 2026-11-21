# Curriculum: Subjects per Level & Stream with Coefficients

## Intent & Why

The Algerian education system assigns different subjects to each grade level,
and for secondary schools, each stream (شعبة) has its own subject list with
specific coefficients. The app currently has a flat `subjects` table that only
knows "MATH is taught in PRIMARY, MIDDLE, SECONDARY" — no per-level or
per-stream breakdown, no coefficients. This means:

- Grade completeness can't tell which subjects a class **should** have
- Weighted averages can't be computed
- The grade grid shows all subjects instead of only the relevant ones
- Import validation can't reject subjects that don't belong to a class's stream

The original oriachad-backend solved this with `Subject`, `SubjectLevel`,
`Speciality`, `SpecialityLevel` entities. We port that concept with a cleaner
schema.

## Goals

1. Know exactly which subjects apply to a given (level + stream) combination
2. Store the official coefficient for each subject in that combination
3. Use this to drive grade completeness, grid display, and import validation
4. Seed with the official Algerian curriculum data
5. Make levels and streams proper DB entities (not just code enums)

## Non-Goals

- Subject time scheduling (the old `SubjectTimeSetting`) — separate feature
- Admin CRUD UI for managing curriculum — can use DB seeds for now
- Changing how classes are parsed from import files — `parseClassCode` stays
- Migrating `classes.level` (varchar) to a FK in this phase — follow-up

## Anti-Goals

- Don't hardcode curriculum in TypeScript constants — must be DB-driven
- Don't break existing grade import/export flows

## Constraints

- The `subjects` table (`code` PK, `name_ar`, `school_types` jsonb) already
  exists with data. It stays; curriculum references it by `subject_code` FK.
- Classes already store `level` as varchar (`1AM`, `2AS`, etc.) and `stream`
  as varchar (`ST`, `SE`, etc.). These strings must match the new entity codes.
- Drizzle ORM with PostgreSQL; migrations via drizzle-kit.
- Shared package holds domain enums; API holds DB schema.

## Approach Chosen: Seed-data-driven curriculum table (A)

**Why not B (JSONB blob):** No referential integrity, hard to query by
level+stream, unwieldy for 100+ curriculum rows.

**Why not C (TypeScript constants):** Can't be edited at runtime, requires
deploy to fix a coefficient.

## Data Model

### `levels` table (new)

| Column       | Type                    | Notes                          |
|--------------|-------------------------|--------------------------------|
| id           | serial PK               |                                |
| code         | varchar(10) UNIQUE      | `1AP`, `2AM`, `3AS`, etc.      |
| name_ar      | varchar(100)            | أولى ابتدائي, ثانية متوسط...  |
| school_type  | school_type enum FK     | PRIMARY / MIDDLE / SECONDARY   |
| order_index  | integer                 | For sorting: 1–12              |

12 rows seeded (5 primary + 4 middle + 3 secondary).

### `streams` table (new)

| Column  | Type                | Notes                              |
|---------|---------------------|------------------------------------|
| id      | serial PK           |                                    |
| code    | varchar(10) UNIQUE  | ST, L, SE, M, TM, GE, LP, LE      |
| name_ar | varchar(100)        | جذع مشترك علوم وتكنولوجيا...      |

8 rows seeded. Secondary only. A "common trunk" row is a stream
(1AS has ST and L; 2AS/3AS have the 6 specializations).

### `curriculum` table (new)

| Column       | Type                   | Notes                                      |
|--------------|------------------------|--------------------------------------------|
| id           | serial PK              |                                            |
| subject_code | varchar(10) FK→subjects| e.g. MATH, PHY                             |
| level_id     | integer FK→levels      |                                            |
| stream_id    | integer FK→streams     | NULL for primary/middle, required for secondary |
| coefficient  | integer NOT NULL       | 1–7 typically                              |

Two partial unique indexes (Postgres NULL handling):
- `UNIQUE(subject_code, level_id) WHERE stream_id IS NULL` — primary/middle
- `UNIQUE(subject_code, level_id, stream_id) WHERE stream_id IS NOT NULL` — secondary

Coefficients vary per level in ALL school types, not just secondary.
1AM Math may have coeff 4 while 4AM Math has coeff 5. Each row is
independently specified.

For primary: ~8 subjects × 5 levels ≈ 40 rows.
For middle: ~13 subjects × 4 levels ≈ 52 rows.
For secondary: ~12 subjects × 3 levels × 8 streams ≈ 288 rows.
Total: ~380 rows of seed data.

### Existing tables — changes

- `subjects`: drop `school_types` jsonb column (derivable from curriculum).
  Or keep it for backward compat during migration — builder's call.
- `classes`: `level` and `stream` stay as varchar for now. Code that resolves
  subjects for a class joins through level code + stream code.

## How It Gets Used

### Grade completeness (`LockService.getCompleteness`)

Currently builds expected subjects from professor assignments or existing
grades. With curriculum:

```
SELECT c.subject_code, c.coefficient
FROM curriculum c
JOIN levels l ON c.level_id = l.id
LEFT JOIN streams s ON c.stream_id = s.id
WHERE l.code = :classLevel
  AND (s.code = :classStream OR (c.stream_id IS NULL AND :classStream IS NULL))
```

### Grade grid (`GradesService.getGrid`)

Currently shows all DB subjects. With curriculum: shows only subjects for the
class's level+stream, ordered by coefficient desc.

### Grade import validation

Currently accepts any resolved subject. With curriculum: **warns and skips**
when an imported subject doesn't belong to the class's curriculum. The subject
column is dropped from the import (grades for it are not saved), and the user
sees a warning listing the skipped subjects. The rest of the import proceeds
normally.

### Weighted average computation (new)

```
average = SUM(mark × coefficient) / SUM(coefficient)
```

Available wherever grades are aggregated (term analysis, past schooling).

## Seed Data

The official Algerian curriculum coefficients. Need to be confirmed from
Ministry documents. Key examples:

**1AM (متوسط):** Arabic(5), Math(4), French(3), English(2), Physics(2),
Natural Sciences(2), Islamic Ed(2), History/Geography(2), Civic Ed(1),
Informatics(1), Art(1), Sport(1), Amazigh(1), Technology(1)

**2AS-SE (علوم تجريبية):** Natural Sciences(6), Math(5), Physics(5),
Arabic(3), French(3), English(2), Philosophy(2), Islamic Sciences(2),
History/Geography(2), Sport(1), Informatics(1), Amazigh(1)

**2AS-M (رياضيات):** Math(7), Physics(5), Natural Sciences(4), Arabic(3),
French(3), English(2), Philosophy(2), Islamic Sciences(2),
History/Geography(2), Sport(1), Informatics(1)

(Full seed data to be populated from official documents during implementation.)

## Deferred (not in this phase)

- Weighted average integration into past-schooling analysis and `conditions.ts`
- Migrating `classes.level` varchar to FK `classes.level_id`
- Admin CRUD UI for curriculum management
- `stream_levels` junction table (stream validity per level enforced by seed data only)

## What's Left to the Builder

- Exact Drizzle migration and seed script
- Whether to drop `subjects.school_types` now or keep it
- The query joins in completeness/grid/import services
- Seed data verification against official Ministry coefficients
- Whether the shared `Level` enum stays alongside the DB entity or gets replaced
- Test updates for grade completeness, grid, and import
