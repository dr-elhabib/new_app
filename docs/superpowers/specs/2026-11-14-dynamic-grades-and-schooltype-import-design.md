# Design Document: Dynamic Grades Import & School Type Enforcement

## 1. Context & Motivation
Advisers import student rosters and grade sheets exported from the Algerian Ministry of Education portal.
Two distinct spreadsheet formats are common:
1. **Middle School (المتوسط):** Exported as single-term HTML-based `.xls` files with a summary footer row (`معدلات المواد`) at the bottom. The parser currently attempts to parse this footer as a student, causing a validation failure on `birthDate` (`INVALID_DATE: 0.00`).
2. **High School (الثانوي - Lycée):** Exported as multi-term `.xlsx` files with columns for all three terms side-by-side (`الرياضيات ف 1`, `الرياضيات ف 2`, `الرياضيات ف 3`). In addition, student names are frequently entered in inverted order (`prenom nom` vs `nom prenom`), and stream class codes may collide if the stream identifier is missing.

Furthermore, each educational establishment has a designated school type (`PRIMARY`, `MIDDLE`, `SECONDARY`). Establishments must only be permitted to import files matching their own school type.

---

## 2. Goals & Non-Goals

### Goals
- **Selected Term Filtering:** When an adviser imports grades for a selected term (e.g., `T1`), the dynamic column extractor only retains columns corresponding to `T1` (`ف 1`, `T1`, or untagged subjects), filtering out columns belonging to other terms (`ف 2`, `ف 3`).
- **Footer/Summary Row Skipping:** Detect and skip summary/footer rows (`معدلات المواد`, `المعدل العام`, `المجموع`, etc.) during row validation so that footer averages are never treated as students.
- **School Type Enforcement:** Validate that the uploaded file matches the adviser's establishment school type (`PRIMARY`, `MIDDLE`, or `SECONDARY`). Reject mismatched files with a clear error.
- **Dynamic Subject Normalization:** Automatically clean term suffixes from subject headers before resolving them against canonical subject codes, and add high-school subject synonyms (`اللغة العربية وآدابها`, `التربية الفنية`, `المعلوماتية`, `ت البدنية و الرياضية`).
- **Inverted Name Matching:** When matching grades to existing students, recognize reversed name order (`prenom nom` vs `nom prenom`) when the `birthDate` matches exactly.
- **Stream-Aware Class Codes:** Ensure secondary class codes incorporate stream identifiers (e.g., `2AS-SE-1`, `2AS-TM-1`) and accommodate spelling variants (e.g., `جدع` with `د`).

### Non-Goals
- Altering the database schema or requiring database migrations.
- Importing all three terms simultaneously in a single transaction (the user selected Approach 2: filter by selected term).

---

## 3. Approaches Considered & Decision

### Approach 1: Multi-Term Simultaneous Import
- Parse all 3 terms in one go and insert grades into `T1`, `T2`, and `T3` in a single batch.
- *Rejected:* Requires complex lock checks across multiple terms and alters the established 1-term-per-batch workflow.

### Approach 2: Dynamic Filter by Selected Term (Chosen)
- The adviser selects the target term (e.g., `T1`) and class code. The importer dynamically identifies and filters columns matching that term.
- Reusable: The same multi-term file can be imported for `T2` and `T3` simply by selecting the appropriate term in the UI.

---

## 4. Detailed Specification

### 4.1 Term Detection & Filtering (`packages/shared/src/imports/grades.ts`)
1. **Term Regex:** Detect Arabic and Latin term markers in headers:
   `/(?:^|\s)(?:ف|فصل|الفصل|t|trimestre)\s*([1-3])(?:\s|$)/i`
2. **Column Extraction:**
   - If a subject header has term marker `1`, it is assigned to `T1`.
   - If marker `2`, assigned to `T2`.
   - If marker `3`, assigned to `T3`.
   - If no term marker is found, it defaults to the active `options.term`.
   - Only columns matching `options.term` are retained in `r.marks`.
3. **Non-Subject Headers:** Add `معدل الفصل 1`, `معدل الفصل 2`, `معدل الفصل 3`, `معدل 1`, `معدل 2`, `معدل 3` to `NON_SUBJECT_HEADERS`.

### 4.2 Summary/Footer Row Detection (`packages/shared/src/imports/check.ts`)
- Define `isSummaryRow(row: string[])`: Returns `true` if the first non-empty cell (or rank/ID column) matches summary phrases:
  `معدلات المواد`, `معدل المواد`, `المعدل العام`, `المجموع`, `النسبة`, `نسبة النجاح`, `عدد الناجحين`.
- In `checkRows()`, rows flagged as summary rows are skipped before running schema validation.

### 4.3 Subject Resolver Enhancements (`apps/api/src/subjects/subject-resolver.ts`)
- Before looking up synonyms, strip trailing term indicators:
  `header.replace(/(?:^|\s)(?:ف|فصل|الفصل|t|trimestre)\s*[1-3](?:\s|$)/gi, ' ').trim()`
- Add synonyms to `SUBJECT_SYNONYMS`:
  - `AR`: `['اللغة العربية وآدابها', 'اللغة العربية و ادابها', 'اللغة العربية وادابها']`
  - `ART`: `['التربية الفنية', 'تربية فنية']`
  - `SPORT`: `['ت البدنية و الرياضية', 'ت بدنية و رياضية', 'ت بدنية', 'ت. بدنية']`
  - `INFO`: `['معلوماتية', 'المعلوماتية', 'اعلام الي', 'الإعلام الآلي', 'الاعلام الالي', 'informatique']` (mapped to `TECH` or `INFO`)

### 4.4 Inverted Name Matching (`apps/api/src/grades/matching.service.ts`)
- If direct `normalizedName === normName && birthDate === birthDate` has no match:
  - Check inverted name: `normName.split(' ').reverse().join(' ')`.
  - If exactly one active student matches `invertedNormName && birthDate`, resolve as `EXACT`.

### 4.5 Establishment School Type Enforcement (`apps/api/src/imports/imports.service.ts`)
1. **Adviser School Type:** Retrieve the adviser's establishment `schoolType` from `users.schoolType` or `establishments.schoolType`.
2. **File School Type Detection:**
   - Scan the top banner rows of the spreadsheet grid (rows 0 through header row):
     - `متوسطة`, `متوسط`, `تعليم متوسط`, `AM` -> `MIDDLE`
     - `ثانوية`, `ثانوي`, `تعليم ثانوي`, `جذع مشترك`, `جدع مشترك`, `AS` -> `SECONDARY`
     - `ابتدائية`, `ابتدائي`, `تعليم ابتدائي`, `AP` -> `PRIMARY`
   - If not found in banner, infer from `options.classCode` via `parseClassCode()`.
3. **Validation:** If the detected file school type differs from the establishment's school type, throw `AppError(ErrorCode.FILE_SCHOOL_TYPE_MISMATCH)` with a descriptive error message in Arabic and English.
