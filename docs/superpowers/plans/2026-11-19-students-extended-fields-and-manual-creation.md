# Student Extended Fields & Manual Creation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the student data model with missing registry fields (place of birth, schooling system, parents' occupations, guardian contacts, orphan breakdown, needy, and chronic disease flags) and implement a manual student creation & editing dialog.

**Architecture:** Add new columns to `students` and `enrollments` via Drizzle migrations. Update shared Zod schemas and import column definitions (marking new import columns strictly optional). Add `POST /students` to the NestJS API with re-enrollment support, and build an Odoo-style `StudentFormDialog` used for both creation on `/students` and editing on `/students/[id]`.

**Tech Stack:** TypeScript, Next.js 15 (React 19), NestJS, Drizzle ORM, PostgreSQL, Zod, Radix UI / Shadcn, Vitest.

**Spec:** [docs/superpowers/specs/2026-11-19-students-fields-and-manual-creation-design.md](file:///home/dr-elhabib/projects/abk-apps/newversion/docs/superpowers/specs/2026-11-19-students-fields-and-manual-creation-design.md)

## Global Constraints

- Multi-tenant adviser scoping: all queries, mutations, and duplicate checks are scoped to `adviserId`.
- Active school year context: creating a student manually requires enrollment in a class under the adviser's active school year.
- Do NOT add `nbr_rakmana` or `code_student` (explicitly excluded).
- Excel import compatibility: all new import columns are strictly optional (`required: false`) and default safely when omitted.
- Backward compatibility: `isOrphan` remains supported on `students` and automatically synchronizes as `isFatherOrphan || isMotherOrphan`.
- RTL & Arabic typography: all form labels, options, error messages, and table headers use proper Algerian educational Arabic terminology.

## Review Focus

- Empty string email: user submits an empty string for `tutorEmail`; should be accepted as `null` or valid empty without throwing Zod format errors.
- Name normalization collision: user enters a student whose normalized Arabic name matches an existing student with the same birth date; if already in active year, must fail with 409 Conflict, but if from a past year, must reactivate/re-enroll cleanly.
- Partial Excel upload: an uploaded Excel file has standard core columns but none of the new optional columns; must import all rows without validation errors.
- Orphan status patch: updating `isFatherOrphan: true` on an existing student must set `isOrphan: true`, and unchecking both must set `isOrphan: false`.
- Class delegate toggle: toggling `isClassLeader` must persist on the student's active enrollment record without altering previous years' enrollments.

---

### Task 1: Shared Domain Schemas & DTOs

**Files:**
- Modify: `packages/shared/src/schemas/students.ts`
- Modify: `packages/shared/src/imports/students.ts`
- Test: `packages/shared/src/imports/students.test.ts`
- Test: `packages/shared/src/schemas/students.test.ts` (create)

**Interfaces:**
- Produces: `schoolingSystemSchema`, `type SchoolingSystem`, `createStudentSchema`, `type CreateStudentInput`, updated `updateStudentSchema`, updated `studentDetailViewSchema`.
- Produces: updated `studentImportColumns` with optional column definitions for `placeOfBirth`, `schoolingSystem`, `isFatherOrphan`, `isMotherOrphan`, `isNeedy`, `hasChronicDisease`, `repeatCount`, `fatherProfession`, `motherProfession`, `tutorName`, `tutorPhone`, `tutorEmail`.

- [ ] **Step 1: Write the failing tests for shared schemas and import columns**

Create `packages/shared/src/schemas/students.test.ts` testing `createStudentSchema` validation and `packages/shared/src/imports/students.test.ts` testing that all new columns have `required: false`.

```typescript
// packages/shared/src/schemas/students.test.ts
import { describe, expect, it } from 'vitest';
import { createStudentSchema, schoolingSystemSchema } from './students';

describe('createStudentSchema', () => {
  it('validates a valid create student input', () => {
    const input = {
      fullName: 'أحمد بن علي',
      birthDate: '2010-05-12',
      sex: 'M',
      classId: 10,
      placeOfBirth: 'الوادي',
      schoolingSystem: 'HALF_BOARD',
      isFatherOrphan: true,
      tutorPhone: '0661234567',
      tutorEmail: '',
    };
    const parsed = createStudentSchema.parse(input);
    expect(parsed.fullName).toBe('أحمد بن علي');
    expect(parsed.schoolingSystem).toBe('HALF_BOARD');
    expect(parsed.isFatherOrphan).toBe(true);
    expect(parsed.isMotherOrphan).toBe(false);
  });

  it('fails when classId is missing', () => {
    const input = {
      fullName: 'أحمد بن علي',
      birthDate: '2010-05-12',
      sex: 'M',
    };
    expect(() => createStudentSchema.parse(input)).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test -- src/schemas/students.test.ts`
Expected: FAIL (cannot find `createStudentSchema`, `schoolingSystemSchema`).

- [ ] **Step 3: Implement shared schemas in `packages/shared/src/schemas/students.ts` and `packages/shared/src/imports/students.ts`**

Define `schoolingSystemSchema = z.enum(['EXTERNAL', 'HALF_BOARD', 'BOARDING'])`, `createStudentSchema`, update `updateStudentSchema` and `studentDetailViewSchema`. Add optional columns to `studentImportColumns` with `required: false`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @oriachad/shared test -- src/schemas/students.test.ts src/imports/students.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/schemas/students.ts packages/shared/src/imports/students.ts packages/shared/src/schemas/students.test.ts packages/shared/src/imports/students.test.ts
git commit -m "feat(shared): add student extended fields schemas and optional import columns"
```

---

### Task 2: Database Schema & Migration

**Files:**
- Modify: `apps/api/src/db/schema/students.ts:1-140`
- Create: `apps/api/src/db/migrations/0042_extended_student_fields.sql`
- Modify: `apps/api/src/db/migrations/meta/_journal.json`

**Interfaces:**
- Consumes: `schoolingSystemEnum` in PostgreSQL schema.
- Produces: `students` table columns (`placeOfBirth`, `isFatherOrphan`, `isMotherOrphan`, `isNeedy`, `fatherProfession`, `motherProfession`, `tutorName`, `tutorPhone`, `tutorEmail`, `hasChronicDisease`).
- Produces: `enrollments` table columns (`schoolingSystem`, `isClassLeader`, `enrolledOn`, `repeatCount`).

- [ ] **Step 1: Write migration test / schema check test**

In `apps/api/test/students.e2e.test.ts`, add a test asserting database schema columns exist by creating/querying students with the new fields.

- [ ] **Step 2: Update `apps/api/src/db/schema/students.ts`**

Add `schoolingSystemEnum` and the new columns to `students` and `enrollments` as specified in Section 5.1 of the design doc.

- [ ] **Step 3: Generate and apply Drizzle migration**

Create migration file `apps/api/src/db/migrations/0042_extended_student_fields.sql`:
```sql
DO $$ BEGIN
 CREATE TYPE "public"."schooling_system" AS ENUM('EXTERNAL', 'HALF_BOARD', 'BOARDING');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "place_of_birth" varchar(255);
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "is_father_orphan" boolean DEFAULT false NOT NULL;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "is_mother_orphan" boolean DEFAULT false NOT NULL;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "is_needy" boolean DEFAULT false NOT NULL;
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "father_profession" varchar(255);
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "mother_profession" varchar(255);
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "tutor_name" varchar(255);
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "tutor_phone" varchar(50);
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "tutor_email" varchar(255);
ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "has_chronic_disease" boolean DEFAULT false NOT NULL;

-- Backfill is_father_orphan from existing is_orphan
UPDATE "students" SET "is_father_orphan" = true WHERE "is_orphan" = true;

ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "schooling_system" "schooling_system" DEFAULT 'EXTERNAL' NOT NULL;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "is_class_leader" boolean DEFAULT false NOT NULL;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "enrolled_on" date;
ALTER TABLE "enrollments" ADD COLUMN IF NOT EXISTS "repeat_count" integer DEFAULT 0 NOT NULL;
```
Register migration in `apps/api/src/db/migrations/meta/_journal.json`.

- [ ] **Step 4: Run migration script / build API**

Run: `pnpm --filter @oriachad/api build`
Expected: Build succeeds with 0 errors.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/db/schema/students.ts apps/api/src/db/migrations/
git commit -m "feat(api): add database schema and migration for extended student fields"
```

---

### Task 3: Backend Student Service & Controller API

**Files:**
- Modify: `apps/api/src/students/students.service.ts`
- Modify: `apps/api/src/students/students.controller.ts`
- Test: `apps/api/test/students.e2e.test.ts`

**Interfaces:**
- Produces: `POST /students` endpoint returning `StudentDetail`.
- Produces: updated `GET /students/:id` returning all extended civil, social, and enrollment fields.
- Produces: updated `PATCH /students/:id` handling updates to extended fields and synchronizing `isOrphan`.

- [ ] **Step 1: Write failing e2e tests for `POST /students`, enriched `GET`, and `PATCH`**

In `apps/api/test/students.e2e.test.ts`:
```typescript
it('POST /students creates a student and enrolls in active class', async () => {
  const payload = {
    fullName: 'يوسف بن زيان',
    birthDate: '2011-03-15',
    sex: 'M',
    classId: testClassId,
    placeOfBirth: 'البياضة',
    schoolingSystem: 'HALF_BOARD',
    isFatherOrphan: true,
    tutorName: 'عمر بن زيان',
    tutorPhone: '0661234567',
  };

  const res = await request(app.getHttpServer())
    .post('/students')
    .set('Authorization', `Bearer ${token}`)
    .send(payload)
    .expect(201);

  expect(res.body.fullName).toBe('يوسف بن زيان');
  expect(res.body.placeOfBirth).toBe('البياضة');
  expect(res.body.schoolingSystem).toBe('HALF_BOARD');
  expect(res.body.isFatherOrphan).toBe(true);
  expect(res.body.isOrphan).toBe(true);
  expect(res.body.classId).toBe(testClassId);
});

it('POST /students rejects duplicate enrollment in active year with 409', async () => {
  const payload = {
    fullName: 'يوسف بن زيان',
    birthDate: '2011-03-15',
    sex: 'M',
    classId: testClassId,
  };
  await request(app.getHttpServer())
    .post('/students')
    .set('Authorization', `Bearer ${token}`)
    .send(payload)
    .expect(409);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test -- test/students.e2e.test.ts`
Expected: FAIL (404 on `POST /students` or missing handler).

- [ ] **Step 3: Implement `create`, `get`, and `update` in `StudentsService` & `StudentsController`**

In `apps/api/src/students/students.service.ts`:
- Implement `create(scope: OwnerScope, body: CreateStudentInput)`:
  - Normalize name with `normalizeArabic`.
  - Check for existing student `(adviserId, normalizedName, birthDate)`.
  - Check active year enrollment. If present, throw `ConflictException('التلميذ مسجل بالفعل في هذه السنة الدراسية')`.
  - If existing student found (inactive/prior year), reactivate and use existing `id`. If not, insert into `students`.
  - Insert into `enrollments` with `schoolingSystem`, `isClassLeader`, `repeatCount`, `enrolledOn`, `repeating`.
  - Return `this.get(scope, studentId)`.
- Update `get(scope, id)` to select all extended fields from `students` and active `enrollments`.
- Update `update(scope, id, body)` to update extended fields in `students` and active `enrollments`, synchronizing `isOrphan = isFatherOrphan || isMotherOrphan`.
In `apps/api/src/students/students.controller.ts`:
- Add `@Post()` method with `createStudentSchema` validation pipe returning status 201.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @oriachad/api test -- test/students.e2e.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/students/students.service.ts apps/api/src/students/students.controller.ts apps/api/test/students.e2e.test.ts
git commit -m "feat(api): implement student creation and extended fields in service and controller"
```

---

### Task 4: Excel Import Integration for Extended Fields

**Files:**
- Modify: `apps/api/src/students/student-import.def.ts`
- Test: `apps/api/test/students-import-edge.e2e.test.ts`

**Interfaces:**
- Consumes: `studentImportColumns` optional keys (`placeOfBirth`, `schoolingSystem`, `isFatherOrphan`, `isMotherOrphan`, `isNeedy`, `hasChronicDisease`, `repeatCount`, `fatherProfession`, `motherProfession`, `tutorName`, `tutorPhone`, `tutorEmail`).
- Produces: Populated extended fields during student import when columns exist, with safe defaults when omitted.

- [ ] **Step 1: Write tests for partial and full extended Excel imports**

In `apps/api/test/students-import-edge.e2e.test.ts`, add a test importing an Excel file containing optional columns like `نظام التمدرس`, `مكان الازدياد`, `مهنة الأب`, and a test importing a file with only minimal columns.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test -- test/students-import-edge.e2e.test.ts`
Expected: FAIL (extended fields not populated in DB after import).

- [ ] **Step 3: Update `student-import.def.ts` to map optional fields**

In `apps/api/src/students/student-import.def.ts`:
- Extract optional parsed values from row data:
  - `placeOfBirth = row.placeOfBirth ?? null`
  - Parse `schoolingSystem`: map Arabic values ("نصف داخلي" -> 'HALF_BOARD', "داخلي" -> 'BOARDING', default 'EXTERNAL').
  - Parse booleans: map Arabic ("نعم" -> true, default false) for orphan, needy, disease flags.
  - Parse `repeatCount`: integer parse or 0.
- Update `studentInsert` and `enrollmentInsert` / update queries with the mapped values.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @oriachad/api test -- test/students-import-edge.e2e.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/students/student-import.def.ts apps/api/test/students-import-edge.e2e.test.ts
git commit -m "feat(api): support optional extended fields in student Excel import"
```

---

### Task 5: Frontend `StudentFormDialog` Component

**Files:**
- Create: `apps/web/src/components/students/StudentFormDialog.tsx`
- Test: `apps/web/src/components/students/student-form-dialog.test.tsx`

**Interfaces:**
- Produces: `<StudentFormDialog open={boolean} onOpenChange={(open) => void} mode="create" | "edit" initialData?: StudentDetail classes: ClassRow[] onSuccess: () => void />`.
- Internal form fields: Full Name, Sex, Birth Date, Place of Birth, Class, Schooling System, Repeating, Guardian info, Parental jobs, Social/Orphan checkboxes, Health info.

- [ ] **Step 1: Write unit tests for `StudentFormDialog`**

Create `apps/web/src/components/students/student-form-dialog.test.tsx`:
- Test that dialog renders core fields (name, birth date, place of birth, class select, schooling system).
- Test validation error when required fields are empty.
- Test successful submission calling `POST /students` in create mode.
- Test successful submission calling `PATCH /students/:id` in edit mode.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- src/components/students/student-form-dialog.test.tsx`
Expected: FAIL (file does not exist).

- [ ] **Step 3: Implement `StudentFormDialog`**

In `apps/web/src/components/students/StudentFormDialog.tsx`:
- Use Radix/Shadcn `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogFooter`.
- Core inputs on top in grid:
  - Name (`fullName`)
  - Sex (`sex`)
  - Birth date (`birthDate`)
  - Place of birth (`placeOfBirth`)
  - Class picker (`classId`)
  - Schooling system (`schoolingSystem`: خارجي، نصف داخلي، داخلي)
  - Repeating toggle (`repeating`)
- Collapsible section for "معلومات الولي والأسرة":
  - `tutorName`, `tutorPhone`, `tutorEmail`
  - `fatherProfession`, `motherProfession`
  - Checkboxes for `isFatherOrphan`, `isMotherOrphan`, `isNeedy`
- Collapsible section for "الحالة الصحية والخاصة":
  - `hasChronicDisease` toggle
  - `healthNotes` text / tags
  - `specialNeeds` text / tags
- Submit button with loading state, calling API and triggering `onSuccess()`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/web test -- src/components/students/student-form-dialog.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/students/StudentFormDialog.tsx apps/web/src/components/students/student-form-dialog.test.tsx
git commit -m "feat(web): add StudentFormDialog component for creating and editing students"
```

---

### Task 6: Frontend Integration on List (`/students`) & Detail Profile (`/students/[id]`)

**Files:**
- Modify: `apps/web/src/app/(app)/students/page.tsx`
- Modify: `apps/web/src/app/(app)/students/[id]/page.tsx`
- Test: `apps/web/src/app/(app)/students/students.test.tsx`
- Test: `apps/web/src/app/(app)/students/[id]/student-profile.test.tsx`

**Interfaces:**
- Updates `/students` page `ControlPanel` primary action to "إضافة تلميذ" opening `StudentFormDialog`, and adds secondary action "استيراد التلاميذ" for Excel import.
- Updates `/students/[id]` header with "تعديل البيانات" button opening `StudentFormDialog` in edit mode.
- Updates General Tab to display place of birth, schooling system, and class delegate status.
- Adds Family & Social Tab displaying tutor contact card, parents' jobs, and orphan/needy flags.
- Updates Enrollments table with schooling system and repeat count.

- [ ] **Step 1: Write integration tests for list and profile pages**

In `apps/web/src/app/(app)/students/students.test.tsx`:
- Verify clicking "إضافة تلميذ" opens `StudentFormDialog`.
In `apps/web/src/app/(app)/students/[id]/student-profile.test.tsx`:
- Verify place of birth, schooling system, and family/social data are rendered.
- Verify clicking "تعديل البيانات" opens `StudentFormDialog` with pre-filled data.

- [ ] **Step 2: Run tests to verify failure**

Run: `pnpm --filter @oriachad/web test -- src/app/(app)/students/students.test.tsx src/app/(app)/students/[id]/student-profile.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Integrate dialog in `/students/page.tsx` and update `/students/[id]/page.tsx`**

- In `apps/web/src/app/(app)/students/page.tsx`:
  - Add `createDialogOpen` state.
  - Set `primaryAction` to `{ label: 'إضافة تلميذ', onClick: () => setCreateDialogOpen(true) }`.
  - Set `secondaryActions` to include the import button.
  - Mount `<StudentFormDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} mode="create" classes={classesList} onSuccess={loadStudents} />`.
- In `apps/web/src/app/(app)/students/[id]/page.tsx`:
  - Add `editDialogOpen` state and "تعديل البيانات" button.
  - Render place of birth in General Tab.
  - Render new "المعلومات الأسرية والاجتماعية" (Family & Social) tab with guardian cards, parents' occupations, and orphan/needy indicators.
  - Update Academic Tab enrollment table columns to show Schooling System (`schoolingSystem`) and repeat years.
  - Mount `<StudentFormDialog open={editDialogOpen} onOpenChange={setEditDialogOpen} mode="edit" initialData={student} classes={classesList} onSuccess={loadData} />`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @oriachad/web test -- src/app/(app)/students/students.test.tsx src/app/(app)/students/[id]/student-profile.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/(app)/students/page.tsx apps/web/src/app/(app)/students/[id]/page.tsx apps/web/src/app/(app)/students/students.test.tsx apps/web/src/app/(app)/students/[id]/student-profile.test.tsx
git commit -m "feat(web): integrate student creation dialog and profile extended fields display"
```

---

### Task 7: Full Stack Verification & Build

**Files:**
- None (verification across monorepo)

- [ ] **Step 1: Run all unit & e2e test suites across monorepo**

Run:
```bash
pnpm --filter @oriachad/shared test -- --run
pnpm --filter @oriachad/api test -- --run
pnpm --filter @oriachad/web test -- --run
```
Expected: All tests pass with 0 failures.

- [ ] **Step 2: Run monorepo typecheck and build**

Run: `pnpm build`
Expected: Clean build across all packages and apps (`shared`, `api`, `web`).

- [ ] **Step 3: Final branch commit and status check**

Run: `git status`
Expected: Clean working tree.
