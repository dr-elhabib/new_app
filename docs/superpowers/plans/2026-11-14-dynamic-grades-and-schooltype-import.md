# Dynamic Grades Import & School Type Enforcement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable dynamic spreadsheet imports for both Middle School and High School Ministry files, skipping footer/summary rows, filtering multi-term columns by selected term, supporting inverted student names, and enforcing establishment school type restrictions.

**Architecture:** Extend `@oriachad/shared` import checkers to detect summary rows and term-tagged columns. Update `subject-resolver` to clean term markers and recognize secondary school subjects. Enhance `MatchingService` to handle inverted Arabic name tokens for matching. Add file school-type detection and enforcement in `ImportsService`.

**Tech Stack:** TypeScript, NestJS, Vitest, Zod, Drizzle ORM, ExcelJS.

**Spec:** [docs/superpowers/specs/2026-11-14-dynamic-grades-and-schooltype-import-design.md](file:///home/dr-elhabib/projects/abk-apps/newversion/docs/superpowers/specs/2026-11-14-dynamic-grades-and-schooltype-import-design.md)

## Global Constraints

- Never mutate database schemas or create schema migrations.
- Strict backward compatibility with existing single-term sheets and golden fixture tests.
- All Arabic text comparison must pass through `normalizeArabic()` or `normalizeName()`.

## Review Focus

1. **Footer summary row with numbers (`معدلات المواد`):** Must be skipped entirely; must never trigger `INVALID_DATE` on `birthDate`.
2. **Multi-term sheet (`ف 1`, `ف 2`, `ف 3`):** When importing `T1`, columns for `ف 2` and `ف 3` must not be present in `marks` or overwrite `T1`.
3. **Mismatched school type:** A middle-school adviser uploading a lycée file must receive a 400 Bad Request with `FILE_SCHOOL_TYPE_MISMATCH`.
4. **Inverted student name (`prenom nom` vs `nom prenom`):** When `birthDate` matches and the name has the exact reversed tokens, it must match as `EXACT`.
5. **Class code with secondary stream:** Secondary streams like `2AS` Experimental Science and Math Technique must produce distinct class codes (e.g., `2AS-SE-1` vs `2AS-TM-1`), never colliding.

---

### Task 1: Footer and Summary Row Skipping

**Files:**
- Modify: `packages/shared/src/imports/check.ts`
- Modify: `packages/shared/src/imports/check.test.ts`

**Interfaces:**
- Produces: `isSummaryRow(row: string[]): boolean` in `packages/shared/src/imports/check.ts`
- Consumed by: `checkRows()` in `packages/shared/src/imports/check.ts`

- [ ] **Step 1: Write the failing test**

In `packages/shared/src/imports/check.test.ts`, add a test case verifying that a sheet containing a footer row (`معدلات المواد`) skips that row rather than returning schema validation errors:

```ts
it('skips summary footer rows like معدلات المواد without reporting schema errors', () => {
  const gridWithFooter = [
    ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
    ['أحمد بن علي', '2008-02-01', '14'],
    ['معدلات المواد', '13.50', '0.00'],
  ];
  const match = locateHeader(gridWithFooter, gradeImportDef.columns)!;
  const { rows, issues } = checkRows(gridWithFooter, match, gradeImportDef);
  expect(rows).toHaveLength(1);
  expect(rows[0]!.value.fullName).toBe('أحمد بن علي');
  expect(issues).toHaveLength(0);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test packages/shared/src/imports/check.test.ts`
Expected: FAIL with `issues` containing `INVALID_DATE` on row 3.

- [ ] **Step 3: Implement `isSummaryRow` and integrate in `checkRows`**

In `packages/shared/src/imports/check.ts`:
Define summary keywords:
```ts
const SUMMARY_ROW_STARTS = new Set([
  'معدلات المواد',
  'معدل المواد',
  'المعدل العام',
  'معدل الفصل',
  'المجموع',
  'النسبة المئوية',
  'نسبة النجاح',
  'عدد الناجحين',
  'عدد الراسبين',
].map((s) => normalizeArabic(s)));

export function isSummaryRow(row: string[]): boolean {
  for (const cell of row) {
    if (!cell || cell.trim() === '') continue;
    const norm = normalizeArabic(cell.trim());
    if (SUMMARY_ROW_STARTS.has(norm) || norm.startsWith('معدلات المواد') || norm.startsWith('معدل المواد')) {
      return true;
    }
    break; // Only check the first non-empty cell in the row
  }
  return false;
}
```
In `checkRows`, after checking `allEmpty`, add:
```ts
if (allEmpty || isSummaryRow(grid[r] ?? [])) continue;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/shared test packages/shared/src/imports/check.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/imports/check.ts packages/shared/src/imports/check.test.ts
git commit -m "feat(shared): skip summary and footer rows during import checks"
```

---

### Task 2: Multi-Term Detection & Selected Term Column Filtering

**Files:**
- Modify: `packages/shared/src/imports/grades.ts`
- Modify: `packages/shared/src/imports/grades.test.ts`

**Interfaces:**
- Produces: `parseHeaderTerm(header: string): 'T1' | 'T2' | 'T3' | null`
- Produces: updated `extractSubjectColumns(headerRow: string[], columnIndex: Record<string, number>, targetTerm?: string)`
- Consumes: `NON_SUBJECT_HEADERS` in `packages/shared/src/imports/grades.ts`

- [ ] **Step 1: Write the failing test**

In `packages/shared/src/imports/grades.test.ts`, add tests for multi-term column filtering and non-subject headers:

```ts
it('extracts only columns for the requested term when sheet contains multi-term headers', () => {
  const headers = [
    'اللقب والاسم',
    'تاريخ الميلاد',
    'الرياضيات ف 1',
    'الرياضيات ف 2',
    'الرياضيات ف 3',
    'معدل الفصل 1',
    'معدل الفصل 2',
  ];
  const colIndex = { fullName: 0, birthDate: 1 };
  const t1Cols = extractSubjectColumns(headers, colIndex, 'T1');
  expect(t1Cols).toEqual([{ colIndex: 2, header: 'الرياضيات ف 1' }]);

  const t2Cols = extractSubjectColumns(headers, colIndex, 'T2');
  expect(t2Cols).toEqual([{ colIndex: 3, header: 'الرياضيات ف 2' }]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test packages/shared/src/imports/grades.test.ts`
Expected: FAIL because `extractSubjectColumns` does not accept `targetTerm` or filter by term.

- [ ] **Step 3: Implement term parsing & column filtering in `packages/shared/src/imports/grades.ts`**

1. Add `m.match(/(?:^|\s)(?:ف|فصل|الفصل|t|trimestre)\s*([1-3])(?:\s|$)/i)` in `parseHeaderTerm(header: string): 'T1' | 'T2' | 'T3' | null`.
2. Add `'معدل الفصل 1'`, `'معدل الفصل 2'`, `'معدل الفصل 3'`, `'معدل 1'`, `'معدل 2'`, `'معدل 3'` to `NON_SUBJECT_HEADERS`.
3. In `extractSubjectColumns(headerRow, columnIndex, targetTerm?: string)`:
   If `targetTerm` is specified (`'T1' | 'T2' | 'T3'`):
   - Check `const term = parseHeaderTerm(header)`.
   - If `term !== null && term !== targetTerm`, exclude column.
4. In `extractGradeRowDynamic(row, match, headerRow, options)`: pass `options?.term` to `extractSubjectColumns`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/shared test packages/shared/src/imports/grades.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/imports/grades.ts packages/shared/src/imports/grades.test.ts
git commit -m "feat(shared): filter grade subject columns by selected term and ignore term averages"
```

---

### Task 3: Secondary Subject Synonyms & Term Suffix Stripping in Subject Resolver

**Files:**
- Modify: `apps/api/src/subjects/subject-resolver.ts`
- Test: `apps/api/test/grades-import.e2e.test.ts`

**Interfaces:**
- Produces: `cleanSubjectHeader(raw: string): string`
- Updates: `resolveSubject(raw: string, ...)` to strip term markers before lookup
- Updates: `SUBJECT_SYNONYMS` with secondary subjects

- [ ] **Step 1: Write the failing test**

In `apps/api/test/grades-import.e2e.test.ts`, add an e2e test verifying that headers like `'اللغة العربية وآدابها ف 1'`, `'ت البدنية و الرياضية ف 1'`, and `'التربية الفنية ف 1'` resolve correctly:

```ts
it('resolves secondary school subject headers with term suffixes', async () => {
  // Test resolveSubject directly
  expect(await resolveSubject('اللغة العربية وآدابها ف 1', 1)).toBe('AR');
  expect(await resolveSubject('الرياضيات ف 1', 1)).toBe('MATH');
  expect(await resolveSubject('ت البدنية و الرياضية ف 1', 1)).toBe('SPORT');
  expect(await resolveSubject('التربية الفنية ف 1', 1)).toBe('ART');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test test/grades-import.e2e.test.ts`
Expected: FAIL with `expected 'AR' received null`.

- [ ] **Step 3: Implement cleanSubjectHeader and update synonyms in `subject-resolver.ts`**

In `apps/api/src/subjects/subject-resolver.ts`:
1. Add `cleanSubjectHeader`:
```ts
export function cleanSubjectHeader(raw: string): string {
  return raw.replace(/(?:^|\s)(?:ف|فصل|الفصل|t|trimestre)\s*[1-3](?:\s|$)/gi, ' ').trim();
}
```
2. In `resolveSubject`, clean raw input:
```ts
const cleaned = cleanSubjectHeader(raw);
```
Use `cleaned` when checking `DEFAULT_SUBJECTS`, `SUBJECT_SYNONYMS`, and aliases.
3. Update `SUBJECT_SYNONYMS`:
- `AR`: add `'اللغة العربية وآدابها'`, `'اللغة العربية وادابها'`, `'اللغة العربية و ادابها'`
- `ART`: add `'التربية الفنية'`, `'تربية فنية'`
- `SPORT`: add `'ت البدنية و الرياضية'`, `'ت بدنية و رياضية'`, `'ت بدنية'`, `'ت. بدنية'`
- `TECH`: add `'معلوماتية'`, `'المعلوماتية'`, `'اعلام الي'`, `'الإعلام الآلي'`, `'الاعلام الالي'`, `'informatique'`

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/api test test/grades-import.e2e.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/subjects/subject-resolver.ts apps/api/test/grades-import.e2e.test.ts
git commit -m "feat(api): strip term suffixes and add secondary subject synonyms to subject resolver"
```

---

### Task 4: Inverted Student Name Matching

**Files:**
- Modify: `apps/api/src/grades/matching.service.ts`
- Modify: `apps/api/test/grades-import.e2e.test.ts`

**Interfaces:**
- Consumes: `normalizeName` from `@oriachad/shared`
- Updates: `MatchingService.match()`

- [ ] **Step 1: Write the failing test**

In `apps/api/test/grades-import.e2e.test.ts`, add a test for inverted student name matching:

```ts
it('matches student when name order is inverted (prenom nom vs nom prenom) and birthDate matches', async () => {
  const agent = await adviserWithGolden();
  // Golden student 170: fullName: 'إيمان بروك', birthDate: '2012-05-15'
  // Grade file enters reversed: 'بروك إيمان'
  const fileId = await upload(agent, [
    ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
    ['بروك إيمان', '2012-05-15', '16'],
  ]);
  const check = await agent.post('/api/imports/GRADES/check').set('x-oriachad', '1').send({ fileId, options });
  expect(check.status).toBe(200);
  expect(check.body.canCommit).toBe(true);
  expect(check.body.validRows).toBe(1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test test/grades-import.e2e.test.ts`
Expected: FAIL with `STUDENT_UNMATCHED`.

- [ ] **Step 3: Implement inverted name checking in `MatchingService`**

In `apps/api/src/grades/matching.service.ts`:
After Rule 1 (direct match), add Rule 1b:
```ts
// Rule 1b: Inverted name order with same birthDate (e.g. "prenom nom" vs "nom prenom")
const tokens = normName.split(/\s+/).filter(Boolean);
if (tokens.length >= 2) {
  const invertedNormName = tokens.slice().reverse().join(' ');
  const byInverted = allStudents.filter(
    (s) => s.normalizedName === invertedNormName && s.birthDate === birthDate,
  );
  if (byInverted.length === 1) {
    resultMap.set(r.row, { kind: 'EXACT', studentId: byInverted[0]!.id });
    continue;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/api test test/grades-import.e2e.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/grades/matching.service.ts apps/api/test/grades-import.e2e.test.ts
git commit -m "feat(api): support inverted student name matching when birthDate matches"
```

---

### Task 5: Secondary School Stream Class Codes & Spelling Support

**Files:**
- Modify: `packages/shared/src/domain/classes.ts`
- Modify: `packages/shared/src/domain/classes.test.ts`

**Interfaces:**
- Produces: `parseClassCode(raw: string): ParsedClassCode | null`
- Format: `ParsedClassCode = { code: string; level: Level; stream: string | null }`

- [ ] **Step 1: Write the failing test**

In `packages/shared/src/domain/classes.test.ts`, add test cases for distinct secondary streams and `جدع` spelling:

```ts
it('generates distinct class codes for secondary streams and accepts جدع with د', () => {
  const res1 = parseClassCode('1جدع مشترك علوم وتكنولوجي 1');
  expect(res1).not.toBeNull();
  expect(res1?.stream).toBe('ST');
  expect(res1?.code).toBe('1AS-ST1');

  const res2 = parseClassCode('2 علوم تجريبية 1');
  const res3 = parseClassCode('2 تقني رياضي 1');
  expect(res2?.code).toBe('2AS-SE1');
  expect(res3?.code).toBe('2AS-TM1');
  expect(res2?.code).not.toBe(res3?.code);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test packages/shared/src/domain/classes.test.ts`
Expected: FAIL because `1جدع...` returns null and secondary codes do not include stream prefix.

- [ ] **Step 3: Update `parseClassCode` in `packages/shared/src/domain/classes.ts`**

1. Support optional space after initial digit:
   `/^(1|2|3|اولى|أولى|ثانية|ثانيه|ثالثة|ثالثه)(?:\s*(?:ثانوي(?:ة)?|ث))?\s*(.+?)\s*(\d+)$/`
2. Normalize `جدع` to `جذع` when evaluating stream.
3. When `stream` is present, construct code as `${year}AS-${stream}${num}` (e.g., `1AS-ST1`, `2AS-SE1`).

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/shared test packages/shared/src/domain/classes.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/domain/classes.ts packages/shared/src/domain/classes.test.ts
git commit -m "feat(shared): include stream in secondary class code and tolerate جدع spelling"
```

---

### Task 6: School Type Detection and Import Enforcement

**Files:**
- Modify: `packages/shared/src/errors.ts`
- Modify: `apps/api/src/imports/imports.service.ts`
- Modify: `apps/api/test/imports.e2e.test.ts`

**Interfaces:**
- Produces: `detectFileSchoolType(grid: string[][], options?: unknown): SchoolType | null`
- Consumes: `scope.adviserId` to lookup `establishments.schoolType` (or `users.schoolType`)
- Produces: `ErrorCode.FILE_SCHOOL_TYPE_MISMATCH`

- [ ] **Step 1: Write the failing test**

In `apps/api/test/imports.e2e.test.ts`, add a test verifying that an adviser from a Middle School cannot import a Secondary School file:

```ts
it('blocks import when file school type does not match establishment school type', async () => {
  // Adviser is MIDDLE school
  const { user, password } = await createUser(t.db, {
    role: 'ADVISER',
    status: 'ACTIVE',
    establishmentId: middleEstId, // schoolType: MIDDLE
  });
  const agent = await loginAgent(t, user.email, password);

  // Upload secondary school grade file (starts with ثانوية ...)
  const fileId = await upload(agent, [
    ['ثانوية الشهيد فلان'],
    ['تحليل النتائج الفصل الأول 2023-2024 أولى ثانوي 1'],
    ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
    ['أحمد بن علي', '2008-01-01', '15'],
  ]);

  const res = await agent.post('/api/imports/GRADES/check').set('x-oriachad', '1').send({
    fileId,
    options: { term: 'T1', classCode: '1AS1' },
  });

  expect(res.status).toBe(400);
  expect(res.body.code).toBe('FILE_SCHOOL_TYPE_MISMATCH');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test test/imports.e2e.test.ts`
Expected: FAIL (no school type check exists, returns 200).

- [ ] **Step 3: Implement school type detection & check in `imports.service.ts`**

1. Add `FILE_SCHOOL_TYPE_MISMATCH: 'FILE_SCHOOL_TYPE_MISMATCH'` in `packages/shared/src/errors.ts`.
2. In `apps/api/src/imports/imports.service.ts`:
   Implement `detectFileSchoolType(grid: string[][], options?: unknown): SchoolType | null`:
   - Search the first 10 rows (above the header row):
     - If text includes `ثانوية` or `ثانوي` or `AS` -> `SECONDARY`
     - If text includes `متوسطة` or `متوسط` or `AM` -> `MIDDLE`
     - If text includes `ابتدائية` or `ابتدائي` or `AP` -> `PRIMARY`
   - If not determined from banner, inspect `options.classCode` using `parseClassCode()`.
3. In `loadAndVerifyFile(scope, kind, fileId, options)`:
   - Query user's establishment `schoolType`:
     ```ts
     const [user] = await this.db.select({ schoolType: users.schoolType, establishmentId: users.establishmentId })
       .from(users).where(eq(users.id, scope.adviserId)).limit(1);
     let expectedType = user?.schoolType;
     if (!expectedType && user?.establishmentId) {
       const [est] = await this.db.select({ schoolType: establishments.schoolType })
         .from(establishments).where(eq(establishments.id, user.establishmentId)).limit(1);
       expectedType = est?.schoolType;
     }
     ```
   - If `expectedType`:
     ```ts
     const detectedType = detectFileSchoolType(grid, options);
     if (detectedType && detectedType !== expectedType) {
       throw new AppError(ErrorCode.FILE_SCHOOL_TYPE_MISMATCH, {
         expected: expectedType,
         detected: detectedType,
       });
     }
     ```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/api test test/imports.e2e.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/errors.ts apps/api/src/imports/imports.service.ts apps/api/test/imports.e2e.test.ts
git commit -m "feat(api): enforce establishment school type on spreadsheet imports"
```

---

### Task 7: Full Verification on Real Download Files

**Files:**
- Test verification script / E2E run

- [ ] **Step 1: Run comprehensive tests on Middle School download files**
Verify that all 12 files in `/home/dr-elhabib/Downloads/القائمة الاسمية + النتائج- متوسط` parse with 0 errors and valid birth dates.
- [ ] **Step 2: Run comprehensive tests on High School download files**
Verify that all 13 files in `/home/dr-elhabib/Downloads/kadifod.zadouta@gmail.com - pour HMK/PW-test-Lycee1 lycee/نتائج PW-test-Lycee1/25-26-pw` filter by term (e.g. `T1`), resolve all subjects, and match students with 100% rate.
- [ ] **Step 3: Run entire workspace test suite**
Run: `pnpm test` across all packages and apps to guarantee no regression.
