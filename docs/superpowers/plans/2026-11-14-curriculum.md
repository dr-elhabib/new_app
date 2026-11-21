# Curriculum Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `levels`, `streams`, and `curriculum` tables to map subjects with coefficients to each (level, stream) combination in the Algerian education system, and integrate them into grade completeness, grade grid, and grade import.

**Architecture:** Three new reference tables seeded at startup. A `CurriculumService` resolves expected subjects for a class by its level+stream. Existing `LockService`, `GradesService`, and `GradeImportDef` delegate to it instead of ad-hoc subject lists. The shared `Level` enum stays for type safety; the DB `levels` table is the seed-of-truth for curriculum lookups.

**Tech Stack:** Drizzle ORM (PostgreSQL), NestJS, TypeScript, Vitest

**Spec:** `docs/superpowers/specs/2026-11-14-curriculum-design.md`

## Global Constraints

- Drizzle schema in `apps/api/src/db/schema/`; migration via `pnpm drizzle-kit generate`
- Seed data in `apps/api/src/db/seeds/`; called from `apps/api/src/db/seed.ts`
- Shared domain types in `packages/shared/src/domain/`
- All Arabic names use the normalized forms already in `STREAM_ARABIC` and `formatLevelAr`
- Stream codes: `ST`, `L`, `SE`, `M`, `TM`, `GE`, `LP`, `LE` — must match `classes.stream` values
- Level codes: `1AP`–`5AP`, `1AM`–`4AM`, `1AS`–`3AS` — must match `classes.level` values
- Coefficients from the official Algerian Ministry of National Education curriculum

## Review Focus

1. **Class with no stream in secondary** — a secondary class imported without a stream (e.g. `1AS3` with `stream: null`) should fall back to returning no curriculum subjects rather than crashing; the grade import still works, just without curriculum filtering.
2. **Amazigh (TAM) is optional** — not all schools teach it; curriculum rows include it but completeness should not penalize a class missing TAM grades.
3. **Subjects exist in `subjects` table but not in curriculum for a level** — e.g. PHIL exists in DB but not in the primary curriculum; the grade grid must not show it for a 3AP class.
4. **Duplicate curriculum seed rows** — the partial unique indexes must prevent double-seeding without erroring (`onConflictDoNothing`).
5. **Empty curriculum result** — when no curriculum rows match (new or unrecognized level/stream combo), completeness returns 0% rather than 100%, and grade grid shows all DB subjects as fallback.

---

### Task 1: Schema — `levels`, `streams`, `curriculum` tables

**Files:**
- Create: `apps/api/src/db/schema/curriculum.ts`
- Modify: `apps/api/src/db/schema/index.ts`
- Modify: `apps/api/src/db/schema/subjects.ts` (keep `schoolTypes` for now, add note)

**Interfaces:**
- Consumes: `schoolTypeEnum` from `schema/enums.ts`, `subjects` from `schema/subjects.ts`
- Produces: `levels` table, `streams` table, `curriculum` table — exported from schema index

- [ ] **Step 1: Create `apps/api/src/db/schema/curriculum.ts`**

Define three tables:

```typescript
// levels: id (serial PK), code (varchar(10) unique), nameAr (varchar(100)),
//         schoolType (schoolTypeEnum), orderIndex (integer)
// streams: id (serial PK), code (varchar(10) unique), nameAr (varchar(100))
// curriculum: id (serial PK), subjectCode (varchar(10) FK→subjects.code),
//             levelId (integer FK→levels.id), streamId (integer FK→streams.id, nullable),
//             coefficient (integer, notNull)
```

Two partial unique indexes on `curriculum`:
- `curriculum_no_stream_idx`: `UNIQUE(subject_code, level_id) WHERE stream_id IS NULL`
- `curriculum_with_stream_idx`: `UNIQUE(subject_code, level_id, stream_id) WHERE stream_id IS NOT NULL`

Use Drizzle's `uniqueIndex().on(...).where(sql\`...\`)` pattern.

- [ ] **Step 2: Export from `apps/api/src/db/schema/index.ts`**

Add `export * from './curriculum';` after the `subjects` line.

- [ ] **Step 3: Generate migration**

Run: `cd apps/api && pnpm drizzle-kit generate`
Verify the migration SQL creates the three tables with correct indexes.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/db/schema/curriculum.ts apps/api/src/db/schema/index.ts
git add apps/api/drizzle/
git commit -m "feat(schema): add levels, streams, curriculum tables"
```

---

### Task 2: Seed data — levels, streams, and full Algerian curriculum

**Files:**
- Create: `apps/api/src/db/seeds/curriculum.ts`
- Modify: `apps/api/src/db/seed.ts`

**Interfaces:**
- Consumes: `levels`, `streams`, `curriculum` tables from Task 1
- Produces: `seedCurriculum(db)` function

- [ ] **Step 1: Create `apps/api/src/db/seeds/curriculum.ts`**

Export `seedCurriculum(db: Database)` containing three arrays and three upserts.

**LEVELS_SEED** (12 rows):

| code | nameAr | schoolType | orderIndex |
|------|--------|------------|------------|
| 1AP | أولى ابتدائي | PRIMARY | 1 |
| 2AP | ثانية ابتدائي | PRIMARY | 2 |
| 3AP | ثالثة ابتدائي | PRIMARY | 3 |
| 4AP | رابعة ابتدائي | PRIMARY | 4 |
| 5AP | خامسة ابتدائي | PRIMARY | 5 |
| 1AM | أولى متوسط | MIDDLE | 6 |
| 2AM | ثانية متوسط | MIDDLE | 7 |
| 3AM | ثالثة متوسط | MIDDLE | 8 |
| 4AM | رابعة متوسط | MIDDLE | 9 |
| 1AS | أولى ثانوي | SECONDARY | 10 |
| 2AS | ثانية ثانوي | SECONDARY | 11 |
| 3AS | ثالثة ثانوي | SECONDARY | 12 |

**STREAMS_SEED** (8 rows):

| code | nameAr |
|------|--------|
| ST | جذع مشترك علوم وتكنولوجيا |
| L | جذع مشترك آداب |
| SE | علوم تجريبية |
| M | رياضيات |
| TM | تقني رياضي |
| GE | تسيير واقتصاد |
| LP | آداب وفلسفة |
| LE | لغات أجنبية |

**CURRICULUM_SEED** — full Algerian coefficients. The seed function resolves level/stream codes to IDs after inserting them, then inserts curriculum rows.

Primary coefficients (same for 1AP–2AP; French added from 3AP):

| Subject | 1AP | 2AP | 3AP | 4AP | 5AP |
|---------|-----|-----|-----|-----|-----|
| AR | 3 | 3 | 3 | 3 | 3 |
| MATH | 2 | 2 | 2 | 2 | 2 |
| ISL | 1 | 1 | 1 | 1 | 1 |
| CIV | 1 | 1 | 1 | 1 | 1 |
| HG | 1 | 1 | 1 | 1 | 1 |
| SVT | 2 | 2 | 2 | 2 | 2 |
| ART | 1 | 1 | 1 | 1 | 1 |
| SPORT | 1 | 1 | 1 | 1 | 1 |
| FR | — | — | 2 | 2 | 2 |
| TAM | 1 | 1 | 1 | 1 | 1 |

Middle coefficients:

| Subject | 1AM | 2AM | 3AM | 4AM |
|---------|-----|-----|-----|-----|
| AR | 3 | 3 | 3 | 3 |
| MATH | 3 | 3 | 3 | 3 |
| FR | 2 | 2 | 2 | 2 |
| EN | 2 | 2 | 2 | 2 |
| PHY | 2 | 2 | 2 | 2 |
| SVT | 2 | 2 | 2 | 2 |
| ISL | 2 | 2 | 2 | 2 |
| HG | 2 | 2 | 2 | 2 |
| CIV | 1 | 1 | 1 | 1 |
| TECH | 1 | 1 | 1 | 1 |
| INFO | 1 | 1 | 1 | 1 |
| ART | 1 | 1 | 1 | 1 |
| SPORT | 1 | 1 | 1 | 1 |
| TAM | 1 | 1 | 1 | 1 |

Secondary — 1AS-ST (جذع مشترك علوم وتكنولوجيا):

| Subject | Coeff |
|---------|-------|
| MATH | 5 |
| PHY | 4 |
| SVT | 3 |
| AR | 3 |
| FR | 2 |
| EN | 2 |
| ISL | 2 |
| HG | 2 |
| INFO | 2 |
| TECH | 2 |
| SPORT | 1 |
| TAM | 1 |

Secondary — 1AS-L (جذع مشترك آداب):

| Subject | Coeff |
|---------|-------|
| AR | 5 |
| FR | 4 |
| EN | 3 |
| HG | 3 |
| ISL | 3 |
| PHIL | 2 |
| MATH | 2 |
| SVT | 2 |
| PHY | 2 |
| SPORT | 1 |
| TAM | 1 |

Secondary — 2AS/3AS-SE (علوم تجريبية):

| Subject | 2AS | 3AS |
|---------|-----|-----|
| SVT | 5 | 6 |
| MATH | 4 | 5 |
| PHY | 4 | 5 |
| AR | 3 | 3 |
| FR | 2 | 3 |
| EN | 2 | 2 |
| PHIL | 2 | 2 |
| ISL | 2 | 2 |
| HG | 2 | 2 |
| SPORT | 1 | 1 |
| TAM | 1 | 1 |
| INFO | 1 | — |

Secondary — 2AS/3AS-M (رياضيات):

| Subject | 2AS | 3AS |
|---------|-----|-----|
| MATH | 5 | 7 |
| PHY | 4 | 5 |
| SVT | 3 | 4 |
| AR | 3 | 3 |
| FR | 2 | 3 |
| EN | 2 | 2 |
| PHIL | 2 | 2 |
| ISL | 2 | 2 |
| HG | 2 | 2 |
| SPORT | 1 | 1 |
| TAM | 1 | 1 |
| INFO | 1 | — |

Secondary — 2AS/3AS-TM (تقني رياضي):

| Subject | 2AS | 3AS |
|---------|-----|-----|
| TECH | 4 | 6 |
| MATH | 4 | 5 |
| PHY | 4 | 5 |
| AR | 3 | 3 |
| FR | 2 | 3 |
| EN | 2 | 2 |
| PHIL | 2 | 2 |
| ISL | 2 | 2 |
| HG | 2 | 2 |
| SPORT | 1 | 1 |
| TAM | 1 | 1 |
| INFO | 1 | — |

Secondary — 2AS/3AS-GE (تسيير واقتصاد):

| Subject | 2AS | 3AS |
|---------|-----|-----|
| ECO | 4 | 6 |
| GEST | 4 | 5 |
| MATH | 3 | 4 |
| AR | 3 | 3 |
| FR | 2 | 3 |
| EN | 2 | 2 |
| PHIL | 2 | 2 |
| ISL | 2 | 2 |
| HG | 2 | 2 |
| SPORT | 1 | 1 |
| TAM | 1 | 1 |
| INFO | 1 | — |

Secondary — 2AS/3AS-LP (آداب وفلسفة):

| Subject | 2AS | 3AS |
|---------|-----|-----|
| PHIL | 4 | 6 |
| AR | 4 | 5 |
| HG | 3 | 4 |
| FR | 3 | 3 |
| EN | 2 | 3 |
| ISL | 2 | 3 |
| MATH | 2 | 2 |
| SVT | 2 | 2 |
| PHY | 2 | 2 |
| SPORT | 1 | 1 |
| TAM | 1 | 1 |

Secondary — 2AS/3AS-LE (لغات أجنبية):

| Subject | 2AS | 3AS |
|---------|-----|-----|
| FR | 4 | 5 |
| EN | 4 | 5 |
| AR | 3 | 4 |
| PHIL | 2 | 3 |
| HG | 2 | 3 |
| ISL | 2 | 2 |
| MATH | 2 | 2 |
| SVT | 2 | 2 |
| PHY | 2 | 2 |
| SPORT | 1 | 1 |
| TAM | 1 | 1 |

Use `onConflictDoNothing()` for all inserts so the seed is idempotent.

- [ ] **Step 2: Wire into `apps/api/src/db/seed.ts`**

After the `seedHelp(db)` call, add:
```typescript
import { seedCurriculum } from './seeds/curriculum';
// ...
await seedCurriculum(db);
```

- [ ] **Step 3: Run seed against a local database**

Run: `cd apps/api && pnpm tsx src/db/seed.ts`
Verify: no errors, check curriculum rows: `SELECT count(*) FROM curriculum;` returns ~380.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/db/seeds/curriculum.ts apps/api/src/db/seed.ts
git commit -m "feat(seed): add Algerian curriculum levels, streams, coefficients"
```

---

### Task 3: `CurriculumService` — resolve expected subjects for a class

**Files:**
- Create: `apps/api/src/subjects/curriculum.service.ts`
- Create: `apps/api/src/subjects/curriculum.service.spec.ts`
- Create: `apps/api/src/subjects/subjects.module.ts`

**Interfaces:**
- Consumes: `levels`, `streams`, `curriculum`, `subjects` tables from schema
- Produces:
  - `CurriculumService.getSubjectsForClass(level: string, stream: string | null, db?: Database): Promise<CurriculumEntry[]>`
  - `CurriculumEntry = { subjectCode: string; nameAr: string; coefficient: number }`

- [ ] **Step 1: Write the failing test in `curriculum.service.spec.ts`**

```typescript
describe('CurriculumService', () => {
  it('returns subjects with coefficients for a middle class', async () => {
    const entries = await service.getSubjectsForClass('1AM', null);
    expect(entries).toContainEqual(
      expect.objectContaining({ subjectCode: 'MATH', coefficient: 3 }),
    );
    expect(entries.find(e => e.subjectCode === 'PHIL')).toBeUndefined();
  });

  it('returns stream-specific subjects for secondary', async () => {
    const entries = await service.getSubjectsForClass('2AS', 'SE');
    expect(entries).toContainEqual(
      expect.objectContaining({ subjectCode: 'SVT', coefficient: 5 }),
    );
    expect(entries.find(e => e.subjectCode === 'ECO')).toBeUndefined();
  });

  it('returns empty for unknown level', async () => {
    const entries = await service.getSubjectsForClass('9XX', null);
    expect(entries).toEqual([]);
  });

  it('returns empty for secondary class with no stream', async () => {
    const entries = await service.getSubjectsForClass('1AS', null);
    expect(entries).toEqual([]);
  });
});
```

Integration test against a seeded test database.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && pnpm vitest run src/subjects/curriculum.service.spec.ts`
Expected: FAIL — `CurriculumService` not defined.

- [ ] **Step 3: Implement `CurriculumService` in `curriculum.service.ts`**

NestJS injectable with `@Inject(DB)`. The `getSubjectsForClass` method:
1. Query `levels` by `code = level`
2. If secondary (level starts with a digit + "AS") and stream is null, return `[]`
3. Query `curriculum` joined with `subjects` and optionally `streams`, filtered by `levelId` and `streamId` (resolved from stream code or null)
4. Return `CurriculumEntry[]` sorted by `coefficient` desc

- [ ] **Step 4: Create `subjects.module.ts`**

Export `CurriculumService` for injection into `GradesModule` and others.

- [ ] **Step 5: Run test to verify it passes**

Run: `cd apps/api && pnpm vitest run src/subjects/curriculum.service.spec.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/subjects/
git commit -m "feat(subjects): add CurriculumService for level+stream subject lookup"
```

---

### Task 4: Integrate curriculum into grade completeness

**Files:**
- Modify: `apps/api/src/grades/lock.service.ts`
- Modify: `apps/api/src/grades/grades.module.ts`
- Test: `apps/api/src/grades/lock.service.spec.ts` (new or extend existing)

**Interfaces:**
- Consumes: `CurriculumService.getSubjectsForClass()` from Task 3
- Produces: `LockService.getCompleteness()` now uses curriculum as primary source for expected subjects; falls back to professor assignments + grade subjects when curriculum returns empty

- [ ] **Step 1: Write the failing test**

```typescript
it('uses curriculum subjects for expected list when curriculum is available', async () => {
  // Setup: seed a 1AM class, enroll students, import grades for MATH and AR only
  // Expected: completeness shows all 14 curriculum subjects for 1AM, not just 2
  const result = await lockService.getCompleteness(scope, 'T1');
  expect(result.classes[0].subjectsTotal).toBe(14); // all 1AM subjects
  expect(result.classes[0].missingSubjects.length).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && pnpm vitest run src/grades/lock.service.spec.ts`
Expected: FAIL — completeness returns only 2 subjects (from grades), not 14.

- [ ] **Step 3: Modify `LockService`**

Inject `CurriculumService` into `LockService`. In `getCompleteness`, replace the "expected subjects" logic (lines ~120–178 of current `lock.service.ts`):

```
// Old: subjects from assignments or grades
// New:
// 1. Get curriculum subjects for this class's level+stream
// 2. If curriculum is non-empty, use it as expected subjects
// 3. If curriculum is empty (unknown level/stream), fall back to existing logic
```

Keep TAM (Amazigh) in the list but mark it optional — if a class has no TAM grades, don't count it as "missing" in completeness. Implement by filtering TAM from `missingSubjects` after computing.

- [ ] **Step 4: Update `GradesModule` to import `SubjectsModule`**

Add `SubjectsModule` to `GradesModule` imports so `CurriculumService` is available.

- [ ] **Step 5: Run test to verify it passes**

Run: `cd apps/api && pnpm vitest run src/grades/lock.service.spec.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/grades/lock.service.ts apps/api/src/grades/grades.module.ts
git add apps/api/src/grades/lock.service.spec.ts
git commit -m "feat(grades): use curriculum for completeness expected subjects"
```

---

### Task 5: Integrate curriculum into grade grid

**Files:**
- Modify: `apps/api/src/grades/grades.service.ts`
- Test: `apps/api/src/grades/grades.service.spec.ts` (new or extend)

**Interfaces:**
- Consumes: `CurriculumService.getSubjectsForClass()` from Task 3, `classes` table for level+stream lookup
- Produces: `GradesService.getGrid()` returns only curriculum-relevant subjects with their coefficients in `GradeGridSubject`

- [ ] **Step 1: Write the failing test**

```typescript
it('returns only curriculum subjects for a 2AS-SE class grid', async () => {
  // Setup: 2AS-SE class with enrolled students
  const grid = await gradesService.getGrid(scope, classId, 'T1');
  const codes = grid.subjects.map(s => s.code);
  expect(codes).toContain('SVT');
  expect(codes).toContain('MATH');
  expect(codes).not.toContain('ECO'); // GE-only subject
  expect(codes).not.toContain('CIV'); // middle-only subject
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && pnpm vitest run src/grades/grades.service.spec.ts`
Expected: FAIL — grid currently returns all DB subjects.

- [ ] **Step 3: Modify `GradesService.getGrid()`**

1. Look up the class's `level` and `stream` from the `classes` table
2. Call `CurriculumService.getSubjectsForClass(level, stream)`
3. If curriculum entries returned, use them as `gridSubjects` (with `coefficient` added to `GradeGridSubject`)
4. If empty, fall back to all DB subjects (current behavior)
5. Update the shared `GradeGridSubject` type to include `coefficient?: number`

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/api && pnpm vitest run src/grades/grades.service.spec.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/grades/grades.service.ts
git add packages/shared/src/schemas/grades.ts
git add apps/api/src/grades/grades.service.spec.ts
git commit -m "feat(grades): filter grid subjects by curriculum"
```

---

### Task 6: Integrate curriculum into grade import (warn + skip)

**Files:**
- Modify: `apps/api/src/grades/grade-import.def.ts`
- Modify: `packages/shared/src/imports/types.ts` (add `SUBJECT_NOT_IN_CURRICULUM` code)
- Test: `apps/api/src/grades/grade-import.def.spec.ts` (new or extend)

**Interfaces:**
- Consumes: `CurriculumService.getSubjectsForClass()` from Task 3
- Produces: Grade import `resolve()` adds `SUBJECT_NOT_IN_CURRICULUM` issues; `commit()` skips those subjects

- [ ] **Step 1: Write the failing test**

```typescript
it('warns and skips a subject not in curriculum', async () => {
  // Setup: class is 1AM, import file has PHIL column (not in middle curriculum)
  const issues = await importDef.resolve(rows, ctx);
  expect(issues).toContainEqual(
    expect.objectContaining({ code: 'SUBJECT_NOT_IN_CURRICULUM', value: 'PHIL' }),
  );
  // On commit, PHIL grades should not be saved
  await importDef.commit(rows, commitCtx);
  const philGrades = await db.select().from(grades)
    .where(eq(grades.subjectCode, 'PHIL'));
  expect(philGrades).toHaveLength(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && pnpm vitest run src/grades/grade-import.def.spec.ts`
Expected: FAIL — PHIL grades are saved, no warning issued.

- [ ] **Step 3: Implement in `GradeImportDef`**

In `resolve()`:
1. After resolving subject headers, look up the class's curriculum from `ctx.options.classCode` → parse level+stream → `CurriculumService.getSubjectsForClass()`
2. For each resolved subject code, check if it's in the curriculum
3. If not, push a `SUBJECT_NOT_IN_CURRICULUM` issue and mark it for skipping

In `commit()`:
1. Build the curriculum subject set for the class
2. When iterating over marks, skip any `subjectCode` not in the curriculum set

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/api && pnpm vitest run src/grades/grade-import.def.spec.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/grades/grade-import.def.ts
git add packages/shared/src/imports/types.ts
git add apps/api/src/grades/grade-import.def.spec.ts
git commit -m "feat(import): warn and skip subjects not in class curriculum"
```

---

### Task 7: Add `Stream` enum to shared domain

**Files:**
- Modify: `packages/shared/src/domain/enums.ts`
- Modify: `packages/shared/src/domain/classes.ts` (use `Stream` enum values instead of inline strings)

**Interfaces:**
- Consumes: nothing new
- Produces: `Stream` enum with values `ST`, `L`, `SE`, `M`, `TM`, `GE`, `LP`, `LE`; `STREAMS_BY_LEVEL` mapping; `STREAM_ARABIC` moved to use `Stream` keys

- [ ] **Step 1: Add `Stream` enum and `STREAMS_BY_LEVEL` to `enums.ts`**

```typescript
export const Stream = {
  ST: 'ST',   // جذع مشترك علوم وتكنولوجيا
  L: 'L',     // جذع مشترك آداب
  SE: 'SE',   // علوم تجريبية
  M: 'M',     // رياضيات
  TM: 'TM',   // تقني رياضي
  GE: 'GE',   // تسيير واقتصاد
  LP: 'LP',   // آداب وفلسفة
  LE: 'LE',   // لغات أجنبية
} as const;
export type Stream = (typeof Stream)[keyof typeof Stream];

export const STREAMS_BY_LEVEL: Partial<Record<Level, readonly Stream[]>> = {
  [Level.AS1]: [Stream.ST, Stream.L],
  [Level.AS2]: [Stream.SE, Stream.M, Stream.TM, Stream.GE, Stream.LP, Stream.LE],
  [Level.AS3]: [Stream.SE, Stream.M, Stream.TM, Stream.GE, Stream.LP, Stream.LE],
};
```

- [ ] **Step 2: Update `STREAM_ARABIC` in `classes.ts` to use `Stream` enum keys**

Replace the inline `Record<string, string>` with `Record<Stream, string>`.

- [ ] **Step 3: Verify shared package builds**

Run: `cd packages/shared && pnpm build`
Expected: no errors.

- [ ] **Step 4: Run existing class parsing tests**

Run: `cd packages/shared && pnpm vitest run`
Expected: all pass (no behavior change).

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/domain/enums.ts packages/shared/src/domain/classes.ts
git commit -m "feat(shared): add Stream enum and STREAMS_BY_LEVEL mapping"
```
