# Design Document: Secondary Student Import Stream Detection & School Type Enforcement

## 1. Intent & Context
When advisers in secondary schools (ثانوية) import student rosters exported from the Algerian Ministry of Education digital platform (رقمونة وزارة التربية الوطنية), the system currently fails to identify the academic streams (الشعبة) and instead misclassifies all students as middle school (`AM`) students.

Inspection of actual user export files (`Eleve 25-26-pw.xlsx` and `Eleve 26-27-pw.xlsx`) revealed:
1. Column 11 (`السنة`): Academic year (`أولى`, `ثانية`, `ثالثة`).
2. Column 12 (`الشعبة`): Secondary stream (`جدع مشترك آداب`, `جدع مشترك علوم وتكنولوجيا`, `علوم تجريبية`, `رياضيات`, `تقني رياضي`, `آداب وفلسفة`, `لغات أجنبية`).
3. Column 13 (`القسم`): Group/section number (`1`, `2`, `3`).

Because `studentImportColumns` lacks a definition for `stream` (`الشعبة`), the stream column was ignored as an unknown header. When combining year and section, `buildArabicClassName()` hardcoded `"متوسط"`, producing `"أولى متوسط 01"` (parsed as `1AM1`), instead of secondary class codes like `1AS-L1` or `2AS-SE1`.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Detect Secondary Stream Column:** Add `stream` to `studentImportColumns` matching headers `['الشعبة', 'الجذع', 'المسار', 'الجذع المشترك', 'filiere', 'branche']`.
- **Stream-Aware Class Code Generation:** When `stream` is present, combine `year + stream + class` so that `parseClassCode` resolves standard secondary codes (`1AS-L1`, `1AS-ST1`, `2AS-SE1`, `2AS-TM1`, `3AS-LP1`, etc.).
- **Tolerate Stream Spelling Variants:** Normalize common spelling variants such as `جدع` -> `جذع`.
- **School Type Awareness:** Pass `schoolType` (`PRIMARY`, `MIDDLE`, `SECONDARY`) into the student import pipeline.
  - If `schoolType === 'SECONDARY'`, never default to injecting `"متوسط"`.
  - If `schoolType === 'MIDDLE'`, format as middle school (`AM` / `متوسط`).
  - If `schoolType === 'PRIMARY'`, format as primary school (`AP` / `ابتدائي`).
- **Seamless Database Insertion:** Ensure `ClassesService.ensureClasses` automatically creates classes with their correct level and secondary stream (`stream: 'ST' | 'SE' | 'L' | ...`).

### Non-Goals
- Changing the database schema (the `classes` table already has `level`, `stream`, and `code` columns).
- Altering the grade import workflow.

### Anti-Goals
- Breaking middle school or primary school imports. Existing tests for middle and primary school formats must continue to pass.

---

## 3. Approaches Considered & Decision

### Approach 1: Add `stream` Column Only
- Add `stream` to `studentImportColumns` and combine `year + stream + class` in `studentRowSchema`.
- *Trade-off:* Fixes sheets with a `الشعبة` column, but if a secondary sheet lacks a stream column and has numbers only (e.g. year "1", section "1"), it would still fall back to middle school `"متوسط"`.

### Approach 2: Hybrid (Stream Column + School-Type Awareness) - **Selected**
- Add `stream` column to `studentImportColumns`.
- Pass establishment / detected `schoolType` into the student import context and options.
- If `stream` is present, assemble the secondary stream class label.
- If `stream` is absent:
  - When `schoolType === 'SECONDARY'`, format as secondary (`AS`) without stream, never `"متوسط"`.
  - When `schoolType === 'PRIMARY'`, format as primary (`AP`).
  - When `schoolType === 'MIDDLE'` or unspecified, format as middle (`AM`).
- *Reason for selection:* Eliminates cross-tier misclassification completely and handles all three school types cleanly.

---

## 4. Detailed Specification

### 4.1 Schema & Columns (`packages/shared/src/imports/students.ts`)
1. **Add `stream` Column:**
   ```ts
   {
     key: 'stream',
     headers: ['الشعبة', 'الجذع', 'المسار', 'الجذع المشترك', 'filiere', 'branche'],
     required: false,
   }
   ```
2. **Dynamic Context Extraction:**
   Implement `extractDynamic` in `studentImportDef` to capture `schoolType` from `options`:
   ```ts
   extractDynamic: (_row, _match, _headerRow, options) => {
     const schoolType = (options as { schoolType?: SchoolType } | undefined)?.schoolType;
     return schoolType ? { schoolType } : {};
   }
   ```
3. **Class Label Assembly in `studentRowSchema`:**
   - If `stream` is provided:
     Normalize stream string (replacing `جدع` with `جذع`).
     Combine: `${arabicYear} ${normalizedStream} ${section}`.
     Example: `'أولى' + 'جدع مشترك آداب' + '1'` -> `'أولى جذع مشترك آداب 1'` -> `parseClassCode` produces `{ code: '1AS-L1', level: '1AS', stream: 'L' }`.
   - If `stream` is not provided:
     - If `schoolType === 'SECONDARY'`: `${arabicYear} ثانوي ${paddedSection}`.
     - If `schoolType === 'PRIMARY'`: `${arabicYear} ابتدائي ${paddedSection}`.
     - Else: `${arabicYear} متوسط ${paddedSection}`.

### 4.2 API Import Context (`apps/api/src/imports/imports.service.ts` & `student-import.def.ts`)
1. In `ImportsService.loadAndVerifyFile`, `expectedType` or `detectedType` is determined.
2. In `ImportsService.check` and `ImportsService.commit`:
   When `kind === 'STUDENTS'`, pass `{ schoolType: expectedType ?? detectedType, ...parsedOptions }` as `options` into `checkRows()`.
3. In `StudentImportDef`:
   Add `optionsSchema: z.object({ schoolType: z.enum(['PRIMARY', 'MIDDLE', 'SECONDARY']).optional() }).optional()`.

### 4.3 Database and Class Creation (`apps/api/src/students/classes.service.ts`)
- `ClassesService.ensureClasses` already calls `parseClassCode(code)`.
- When passed `1AS-L1`, `parseClassCode` returns `level: '1AS'` and `stream: 'L'`.
- The inserted class row will have `code = '1AS-L1'`, `level = '1AS'`, and `stream = 'L'`.

---

## 5. Verification Plan
1. **Unit Tests in `packages/shared` (`students.test.ts`):**
   - Test importing row with `السنة`, `الشعبة`, `القسم` produces `1AS-L1`, `1AS-ST1`, `2AS-SE1`, etc.
   - Test spelling tolerance (`جدع` vs `جذع`).
   - Test fallback when `schoolType === 'SECONDARY'` without stream column.
   - Verify existing middle school tests continue to produce `1AM1`, etc.
2. **API E2E Tests:**
   - Run student import check and commit for secondary school adviser and verify classes are created with `level: '1AS'` and appropriate `stream`.
3. **Live File Verification:**
   - Verify `Eleve 25-26-pw.xlsx` parses all 292 students without errors into their respective secondary classes (`1AS-L1`, `1AS-ST1`, `1AS-ST2`, `1AS-ST3`, `2AS-SE1`, etc.).
