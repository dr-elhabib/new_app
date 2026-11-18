# Analysis Cards (بطاقات المتابعة): 6-Scope Tracking Cards

## Intent & Why

School guidance advisers need aggregated views of their casework and
academic data, scoped to different entity levels. The original oriachad
app provides this through "analysis cards" — pages that compile
follow-ups, interviews, diagnoses, and grades into summary tables.
The new project has all the raw data but no aggregation views.

These cards answer: "How is this student/class/level/subject/specialty/
establishment doing across all casework and academic metrics?"

## Goals

1. Build 6 analysis card views: Student, Class, Level, Subject,
   Specialty, Establishment
2. Each card aggregates two data sections: **guidance** (follow-ups,
   interviews, diagnoses) and **grades** (subject averages, grade
   distribution categories)
3. Use the `levels` and `streams` tables from the curriculum branch
   (not varchar fields) once merged, with varchar fallback until then
4. Migrate `classes.level` → `classes.levelId` FK and
   `classes.stream` → `classes.specialtyId` FK as part of this work
5. Specialties (streams) apply only to secondary school types
6. Establishment card scopes to the adviser's own establishment

## Non-Goals

- Replicating the origin's plugin/script registry system (TCScriptService)
- User-script binding (all advisers see all analysis cards)
- Guardian card scope (origin had it, not needed here)
- Admin management UI for levels/specialties (covered by curriculum work)

## Anti-Goals

- Don't break existing class import parsing (`parseClassCode` stays)
- Don't duplicate the curriculum branch's `levels`/`streams` tables
- Don't hardcode aggregation thresholds — make grade categories
  configurable via constants in shared package

## Constraints

- The `levels` and `streams` tables exist on `worktree-curriculum`
  (not yet merged to main). The curriculum design doc explicitly
  deferred the `classes.level` → FK migration. This work picks that up.
- `classes.level` is currently varchar (`1AM`, `2AS`, etc.) and
  `classes.stream` is varchar (`ST`, `SE`, etc.) — matching the
  `levels.code` and `streams.code` values on the curriculum branch.
- Drizzle ORM with PostgreSQL; migrations via drizzle-kit.
- Shared package holds domain types; API holds DB schema and services.
- Frontend: Next.js App Router + shadcn/ui + tRPC-style fetch.

## Approaches Considered

### A. Direct service methods per scope (chosen)

One `AnalysisCardsService` with 6 methods (`getStudentCard`,
`getClassCard`, etc.), each calling two internal aggregators
(`GuidanceAggregator` and `GradesAggregator`). Single typed response
per scope.

**Pros:** Simple, type-safe, easy to test, matches NestJS patterns.
**Cons:** Adding a new aggregation section requires touching each method.

### B. Plugin-based script system (origin pattern)

A registry where "scripts" self-register and declare which scopes they
support. Each card endpoint collects contributions from all scripts.

**Rejected:** Over-engineered for 2 aggregation sections. The origin
needed it for 10+ scripts developed by different teams. We have 2
aggregators built by one team.

### C. Generic aggregation framework

A configurable pipeline that generates card data from declarative rules.

**Rejected:** YAGNI. The aggregation logic differs significantly
between guidance and grades — a generic framework would add abstraction
without reducing code.

## Prerequisite: FK Migration

Before the analysis cards, migrate `classes` to use proper FKs.
This depends on the curriculum branch's `levels` and `streams` tables.

### Migration steps

1. Merge `worktree-curriculum` branch (or rebase onto it)
2. Add `level_id` integer column to `classes` (nullable initially)
3. Add `specialty_id` integer column to `classes` (nullable initially)
4. Backfill: `UPDATE classes SET level_id = (SELECT id FROM levels WHERE code = classes.level)`
5. Backfill: `UPDATE classes SET specialty_id = (SELECT id FROM streams WHERE code = classes.stream)`
6. Make `level_id` NOT NULL, add FK constraint
7. `specialty_id` stays nullable (primary/middle have no specialty)
8. Drop `classes.level` and `classes.stream` varchar columns
9. Update all code referencing the old columns

### Ripple effects

| File/area | Change |
|-----------|--------|
| `apps/api/src/db/schema/students.ts` | `classes.level` → `levelId` FK, `stream` → `specialtyId` FK |
| `packages/shared/src/schemas/classes.ts` | `level: z.string()` → `levelId: z.number()` |
| `packages/shared/src/domain/classes.ts` | `parseClassCode` returns level/stream codes; service layer resolves to IDs |
| `apps/api/src/students/classes.service.ts` | Resolve level code → levelId, stream code → specialtyId on create |
| `apps/api/src/grades/lock.service.ts` | Join `levels` instead of reading varchar |
| `apps/api/src/analyses/past-schooling/` | Join `levels`/`streams` for grouping |
| `apps/api/src/imports/imports.service.ts` | Resolve school type from `levels.schoolType` |
| Frontend class pages | Display level/specialty names from joined data |

## Data Model

### Backend API

**Controller:** `AnalysisCardsController` — 6 GET endpoints under
`/cards/analysis/`.

| Endpoint | Params | Scope filter |
|----------|--------|-------------|
| `GET student/:studentId` | studentId | Direct WHERE on studentId |
| `GET class/:classId` | classId | JOIN enrollments WHERE classId |
| `GET level/:levelId` | levelId | JOIN classes WHERE levelId |
| `GET subject/:subjectCode` | subjectCode | WHERE subjectCode (grades only) |
| `GET specialty/:specialtyId` | specialtyId | JOIN classes WHERE specialtyId (secondary only) |
| `GET establishment` | (none) | All data for adviser's establishmentId |

All endpoints are adviser-scoped (current user + school year).

**Service:** `AnalysisCardsService` with two aggregators:

#### GuidanceAggregator

Queries `follow_ups`, `interviews`, `diagnoses` tables.

```typescript
interface GuidanceSection {
  items: Array<{
    diagnosisId: number;
    diagnosisTitleAr: string;
    diagnosisCategoryAr: string;
    studentsAffected: number;
    followUpCount: number;
    interviewCount: number;
    resolvedCount: number;
  }>;
  totals: {
    totalStudents: number;
    totalFollowUps: number;
    totalInterviews: number;
  };
}
```

For the **student** scope, `studentsAffected` is always 1.
For the **subject** scope, guidance section is omitted (not meaningful).

#### GradesAggregator

Queries `grades`, `subjects`, `enrollments`, `curriculum` tables.

```typescript
// Student scope: raw marks per term
interface StudentGradesSection {
  subjects: Array<{
    subjectCode: string;
    nameAr: string;
    coefficient: number;
    marks: Record<string, number | null>; // T1, T2, T3
    average: number | null;
  }>;
  weightedAverage: number | null;
}

// Class/Level/Specialty/Establishment scope: averages + categories
interface AggregatedGradesSection {
  subjects: Array<{
    subjectCode: string;
    nameAr: string;
    coefficient: number;
    classAverage: number;
    categories: {
      "18-20": number;
      "16-18": number;
      "14-16": number;
      "12-14": number;
      "10-12": number;
      "<10": number;
    };
  }>;
  overallAverage: number;
}

// Subject scope: per-class breakdown
interface SubjectGradesSection {
  classes: Array<{
    classCode: string;
    levelNameAr: string;
    average: number;
    studentCount: number;
    categories: { ... }; // same 6 buckets
  }>;
}
```

Grade categories (18-20, 16-18, etc.) are defined as a constant in
the shared package, not hardcoded in queries.

### Frontend

6 pages under `/casework/cards/`:

| Page | Route | Cascading selects |
|------|-------|-------------------|
| Student | `/casework/cards/student` | SchoolYear → Class → Student |
| Class | `/casework/cards/class` | SchoolYear → Class |
| Level | `/casework/cards/level` | SchoolYear → Level (from `levels` table) |
| Subject | `/casework/cards/subject` | SchoolYear → Subject (from `subjects` table) |
| Specialty | `/casework/cards/specialty` | SchoolYear → Specialty (from `streams` table, secondary only) |
| Establishment | `/casework/cards/establishment` | SchoolYear only |

Shared components:
- `CascadingSelects` — reusable year/class/student/level/specialty picker
- `GuidanceTable` — renders the guidance section as a shadcn Table
- `GradeTable` — renders the grades section with category columns
- `CardSection` — wrapper with title and collapsible content

Each page renders 1–2 `CardSection` blocks (guidance + grades).

### Shared types

New file `packages/shared/src/schemas/analysis-cards.ts`:
- Response types for each scope
- Grade category thresholds as constants
- Validation schemas for query params

## Deferred

- Weighted average integration into past-schooling conditions
  (uses `curriculum.coefficient` — separate feature)
- Print/PDF export of cards
- Comparison view (compare two classes or two terms)
- Caching layer for expensive aggregations

## What's Left to the Builder

- Exact Drizzle query construction for each aggregator × scope
- Whether to split aggregators into separate injectable services or
  keep as private methods on `AnalysisCardsService`
- Error handling for missing data (class with no grades, level with
  no enrolled students)
- Loading/skeleton states for frontend pages
- Whether the establishment card shows all advisers' data or only
  the current adviser's (current proposal: current adviser only,
  since data is adviser-scoped)
- Test strategy: e2e tests with seeded data vs unit tests on
  aggregation logic
