# Secondary Student Stream Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ensure secondary school student exports (from the Algerian Ministry portal) properly detect and assign academic streams (`ST`, `L`, `SE`, `TM`, `M`, `GE`, `LP`, `LE`) during import, preventing misclassification as middle school students.

**Architecture:** Extend the student import column definition in `@oriachad/shared` to detect the `stream` (`الشعبة`) column. Enable `studentRowSchema` to assemble secondary stream class labels and respect the establishment `schoolType` context (`PRIMARY`, `MIDDLE`, `SECONDARY`). Pass the effective school type from `ImportsService` in `apps/api` during check and commit.

**Tech Stack:** TypeScript, Node.js, Zod, Vitest, Jest/Supertest, Drizzle ORM.

**Spec:** [docs/superpowers/specs/2026-11-14-secondary-students-stream-import-design.md](file:///home/dr-elhabib/projects/abk-apps/newversion/docs/superpowers/specs/2026-11-14-secondary-students-stream-import-design.md)

## Global Constraints

- Ministry high school files use headers like `السنة`, `الشعبة`, `القسم`.
- Academic streams must map to canonical stream codes: `ST`, `L`, `SE`, `M`, `TM`, `GE`, `LP`, `LE`.
- Spelling variation `جدع` (with `د`) must be normalized to `جذع` (with `ذ`).
- Middle school imports and primary school imports must remain 100% backward-compatible.
- No database migrations required (`classes` table already has `stream` and `level` columns).

## Review Focus

1. File has `الشعبة` column with `جدع مشترك آداب`: must produce code `1AS-L1` (stream `L`, level `1AS`), not `1AM1`.
2. File has `السنة` = `ثانية`, `الشعبة` = `علوم تجريبية`, `القسم` = `2`: must produce code `2AS-SE2` (stream `SE`, level `2AS`).
3. File has `السنة` = `ثالثة`, `الشعبة` = `تقني رياضي`, `القسم` = `1`: must produce code `3AS-TM1` (stream `TM`, level `3AS`).
4. File has no `الشعبة` column, but active school is `SECONDARY`: must produce `1AS01`, never `متوسط` (`1AM`).
5. Standard middle school file with `السنة` and `القسم`: must continue producing `أولى متوسط 01` (`1AM1`).

---

### Task 1: Add `stream` Column & Stream-Aware Class Assembly in Shared Schema

**Files:**
- Modify: `packages/shared/src/imports/students.ts`
- Modify: `packages/shared/src/imports/students.test.ts`

**Interfaces:**
- Consumes: `parseClassCode` from `packages/shared/src/domain/classes.ts`, `SchoolType` from `packages/shared/src/domain/enums.ts`.
- Produces: `studentImportColumns` with `stream` column, `studentRowSchema` with stream & schoolType support, `extractStudentRowDynamic`.

- [ ] **Step 1: Write the failing tests in `packages/shared/src/imports/students.test.ts`**

Add tests for:
1. Parsing secondary students with `السنة`, `الشعبة` (`جدع مشترك آداب`), and `القسم` producing `1AS-L1` with stream `L`.
2. Parsing secondary students with `السنة`, `الشعبة` (`علوم تجريبية`), and `القسم` producing `2AS-SE1` with stream `SE`.
3. Parsing secondary student row when `schoolType: 'SECONDARY'` is provided in options but `stream` is absent: produces `أولى ثانوي 01` (`1AS1`) instead of `متوسط`.
4. Ensuring middle school regression test continues to produce `أولى متوسط 01` (`1AM1`).

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test students.test.ts`
Expected: FAIL (unknown header `الشعبة`, classLabel remains `أولى متوسط 01`).

- [ ] **Step 3: Implement stream column and assembly in `packages/shared/src/imports/students.ts`**

1. Add `stream` column to `studentImportColumns`:
   ```ts
   {
     key: 'stream',
     headers: ['الشعبة', 'الجذع', 'المسار', 'الجذع المشترك', 'filiere', 'branche'],
     required: false,
   }
   ```
2. Add `stream` and `schoolType` to `rawStudentSchema`:
   ```ts
   stream: z.preprocess((v) => String(v ?? '').trim(), z.string().optional().default('')),
   schoolType: z.preprocess((v) => (v ? String(v).trim().toUpperCase() : undefined), z.enum(['PRIMARY', 'MIDDLE', 'SECONDARY']).optional()),
   ```
3. Update `extractStudentRowDynamic` and register it on `studentImportDef`:
   ```ts
   export function extractStudentRowDynamic(
     _row: string[],
     _match: import('./types').HeaderMatch,
     _headerRow: string[],
     options?: unknown,
   ): { schoolType?: SchoolType } {
     const schoolType = (options as { schoolType?: SchoolType } | undefined)?.schoolType;
     return schoolType ? { schoolType } : {};
   }
   ```
4. Update `buildArabicClassName`:
   ```ts
   function buildArabicClassName(yearNum: string, section: string, schoolType?: SchoolType, stream?: string): string {
     const arabicYear = YEAR_NUM_TO_ARABIC[yearNum] ?? yearNum;
     const paddedSection = section.padStart(2, '0');
     if (stream) {
       const normStream = normalizeArabic(stream).replace(/جدع/g, 'جذع');
       return `${arabicYear} ثانوي ${normStream} ${section}`;
     }
     if (schoolType === 'SECONDARY') {
       return `${arabicYear} ثانوي ${paddedSection}`;
     }
     if (schoolType === 'PRIMARY') {
       return `${arabicYear} ابتدائي ${paddedSection}`;
     }
     return `${arabicYear} متوسط ${paddedSection}`;
   }
   ```
5. In `studentRowSchema`, pass `row.schoolType` and `row.stream` to `buildArabicClassName`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/shared test students.test.ts`
Expected: PASS.

- [ ] **Step 5: Build shared package**

Run: `pnpm --filter @oriachad/shared build`
Expected: PASS with no TypeScript errors.

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/imports/students.ts packages/shared/src/imports/students.test.ts
git commit -m "feat(shared): add stream column and school-type awareness to student import schema"
```

---

### Task 2: Propagate School Type in API `ImportsService` & Student Import Definition

**Files:**
- Modify: `apps/api/src/imports/imports.service.ts`
- Modify: `apps/api/src/students/student-import.def.ts`
- Test: `apps/api/test/students.e2e.test.ts`

**Interfaces:**
- Consumes: `studentImportDef` with `extractDynamic`, `expectedType` from `loadAndVerifyFile`.
- Produces: API passes `{ schoolType }` to `checkRows()` in `check` and `commit` for `STUDENTS` imports.

- [ ] **Step 1: Write an e2e test in `apps/api/test/students.e2e.test.ts`**

Add a test case for importing a secondary student spreadsheet with `السنة`, `الشعبة`, and `القسم`:
Verify that:
1. `POST /api/imports/STUDENTS/check` returns valid rows without blocking issues, and preview classLabel has secondary class code with stream.
2. `POST /api/imports/STUDENTS/commit` commits students and creates classes with `level = '1AS'` and `stream = 'L'` (or `'ST'`).

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test students.e2e.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `apps/api/src/students/student-import.def.ts` and `apps/api/src/imports/imports.service.ts`**

1. In `student-import.def.ts`:
   Add `readonly optionsSchema = z.object({ schoolType: z.enum(['PRIMARY', 'MIDDLE', 'SECONDARY']).optional() }).optional();`
2. In `imports.service.ts`:
   In `check()` and `commit()`, when `kind === 'STUDENTS'`:
   Pass `schoolType: expectedType ?? detectedType` in `parsedOptions` to `checkRows()`.

- [ ] **Step 4: Run e2e test to verify it passes**

Run: `pnpm --filter @oriachad/api test students.e2e.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/imports/imports.service.ts apps/api/src/students/student-import.def.ts apps/api/test/students.e2e.test.ts
git commit -m "feat(api): pass establishment schoolType to student import definition"
```

---

### Task 3: Full Verification on Real Ministry Files (`Eleve 25-26-pw.xlsx` & `Eleve 26-27-pw.xlsx`)

**Files:**
- Test: Integration script / test against `/home/dr-elhabib/Downloads/kadifod.zadouta@gmail.com - pour HMK/PW-test-Lycee1 lycee/تلاميذ PW-test-Lycee1/` files.

- [ ] **Step 1: Run verification script against real files**

Write and run a verification script that reads `Eleve 25-26-pw.xlsx` and `Eleve 26-27-pw.xlsx` using `locateHeader`, `checkRows`, and `parseClassCode`:
Verify:
1. 0 unknown headers for `الشعبة`.
2. All 292 rows in both files parse with valid secondary levels (`1AS`, `2AS`, `3AS`) and valid streams (`L`, `ST`, `SE`, `TM`, `M`, `LP`, `LE`).
3. Zero rows classified as `AM` or `AP`.

- [ ] **Step 2: Run all workspace tests**

Run: `pnpm test`
Expected: All unit and e2e test suites pass.

- [ ] **Step 3: Commit verification and clean up**

```bash
git commit --allow-empty -m "chore: verify secondary student import on real Ministry spreadsheets"
```
