# Design Document: Student Extended Fields & Manual Creation Dialog

**Date:** 2026-11-19  
**Status:** Approved for Implementation  
**Topic:** Adding missing student registry fields (civil, schooling, social, health, guardian) and manual student creation & editing dialog.

---

## 1. Intent & The Why

In the original Algerian school counseling application (`oriachad`), students carried detailed civil, schooling, social, and health attributes (e.g., place of birth, schooling system, parents' occupations, guardian contacts, orphan status breakdown, needy status, and chronic disease indicators). These fields are mandatory for generating official ministerial statistical reports (such as TCO005, TCO006, and orphan/needy/disease lists) and issuing official documents.

In `newversion`, the student model was previously stripped down to a bare minimum (`fullName`, `birthDate`, `sex`, generic `isOrphan`, and loose tags), and students could *only* be created via batch Excel import. There was no way to add an individual student manually (e.g., when a student transfers in mid-year).

This project restores the required registry fields (excluding `nbr_rakmana` and `code_student` per user specification) and introduces an intuitive manual student creation and editing dialog following the Odoo-inspired UI system.

---

## 2. Goals, Non-Goals, & Anti-Goals

### Goals
- **Data Model Parity:** Extend `students` and `enrollments` schemas with the missing registry fields:
  - `placeOfBirth`
  - `isFatherOrphan`, `isMotherOrphan`, and `isNeedy`
  - `fatherProfession`, `motherProfession`
  - `tutorName`, `tutorPhone`, `tutorEmail`
  - `hasChronicDisease`
  - `schoolingSystem` (EXTERNAL, HALF_BOARD, BOARDING)
  - `isClassLeader`
  - `enrolledOn` (date of inscription)
  - `repeatCount` (total repeat years)
- **Manual Student Creation:** Provide a unified `POST /students` endpoint and an Odoo-style modal dialog on the `/students` page to quickly create and enroll students manually.
- **Manual Student Editing:** Provide an `EditStudentDialog` on `/students/[id]` reusing the modal form to update civil, schooling, and family fields seamlessly.
- **Excel Import Sync:** Update student import mappings so Excel uploads can populate these fields automatically when columns are present.
- **Student Profile Upgrade:** Display and edit these new attributes across organized tabs in the student 360 profile (`/students/[id]`).
- **Data Privacy & GDPR/Purge Alignment:** Ensure sensitive fields (health notes, chronic illness, special needs, orphan/needy status) continue to be safely purged when a student record undergoes retention purge (`sensitivePurgedAt`).

### Non-Goals
- **Do NOT add `nbr_rakmana` or `code_student`** (explicit user requirement).
- No complex multi-year archive migration for historical legacy databases beyond standard Drizzle schema migrations.
- No separate standalone guardian portal login.

### Anti-Goals
- Avoid multi-step wizards with mandatory blank fields that block advisers from quickly registering a new student.
- Do not break existing API consumers or tests expecting `isOrphan` (preserve `isOrphan` as a getter/computed field or synchronized property).

---

## 3. Constraints

- **Multi-Tenant / Adviser Scope:** All student additions, queries, and updates must be strictly scoped to `adviserId` via `@AdviserScoped()`.
- **Active School Year Context:** Enrolling a newly added student manually requires an active school year for the adviser. In schools, an active student registration must belong to a class (`classId` is required in the creation dialog).
- **Arabic UI & RTL:** All UI elements, labels, place of birth hints, schooling systems, and status indicators must follow established Arabic terminology.
- **Design Consistency:** Match the existing Odoo-style layout (`ControlPanel`, `OdooSheet`, `OdooGroup`, `Dialog`).

---

## 4. Approaches Considered

### Approach A: Single Modal Dialog with Collapsible Sections (Chosen)
- **Description:** A clean dialog with essential fields (Name, Birth date, Birth place, Sex, Class, Schooling system, Repeating) at the top, and collapsible sections for Family/Social and Health.
- **Trade-offs:** Fast 10-second data entry if only basic transfer data is available, with instant access to family/medical fields if the full paper file is on hand.
- **Why Chosen:** Minimal clicks, high flexibility, fits modern Odoo UX.

### Approach B: 4-Step Stepper Wizard (Legacy `oriachad` replica)
- **Description:** 4 rigid steps matching the legacy frontend.
- **Trade-offs:** Forces 3 "Next" button clicks even when the user only wants to input basic identity and class.
- **Why Dropped:** Higher interaction friction.

### Approach C: Minimal Quick-Create + Immediate Redirect
- **Description:** Pop-up with bare minimum, then redirects to `/students/[id]`.
- **Trade-offs:** Fast popup, but disrupts batch manual entry workflows when an adviser is adding 3 or 4 students one after another.
- **Why Dropped:** Disruptive workflow.

---

## 5. Detailed Technical Design

### 5.1 Database Schema Changes (`apps/api/src/db/schema/students.ts`)

#### 1. Enums
```typescript
export const schoolingSystemEnum = pgEnum('schooling_system', [
  'EXTERNAL',     // خارجي
  'HALF_BOARD',   // نصف داخلي
  'BOARDING',     // داخلي
]);
```

#### 2. Table `students` Additions
```typescript
// Civil
placeOfBirth: varchar('place_of_birth', { length: 255 }),

// Social & Family
isFatherOrphan: boolean('is_father_orphan').notNull().default(false),
isMotherOrphan: boolean('is_mother_orphan').notNull().default(false),
isNeedy: boolean('is_needy').notNull().default(false),
fatherProfession: varchar('father_profession', { length: 255 }),
motherProfession: varchar('mother_profession', { length: 255 }),
tutorName: varchar('tutor_name', { length: 255 }),
tutorPhone: varchar('tutor_phone', { length: 50 }),
tutorEmail: varchar('tutor_email', { length: 255 }),

// Health
hasChronicDisease: boolean('has_chronic_disease').notNull().default(false),
```
*Backward Compatibility Note:* `isOrphan` remains on the table as a boolean column. On create or update, it is automatically synchronized: `isOrphan = isFatherOrphan || isMotherOrphan`. In the Drizzle migration, existing rows with `isOrphan = true` are migrated with `isFatherOrphan = true` to preserve orphan tracking.

#### 3. Table `enrollments` Additions
```typescript
schoolingSystem: schoolingSystemEnum('schooling_system').notNull().default('EXTERNAL'),
isClassLeader: boolean('is_class_leader').notNull().default(false),
enrolledOn: date('enrolled_on', { mode: 'string' }),
repeatCount: integer('repeat_count').notNull().default(0),
```

---

### 5.2 Shared Schemas & DTOs (`packages/shared/src/schemas/students.ts`)

```typescript
export const schoolingSystemSchema = z.enum(['EXTERNAL', 'HALF_BOARD', 'BOARDING']);
export type SchoolingSystem = z.infer<typeof schoolingSystemSchema>;

export const createStudentSchema = z.object({
  fullName: z.string().min(2, 'الاسم الكامل مطلوب'),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'صيغة التاريخ YYYY-MM-DD غير صالحة'),
  sex: studentSexSchema,
  placeOfBirth: z.string().optional().nullable(),
  
  // Enrolment (Required for manual active creation)
  classId: z.number().int({ message: 'القسم مطلوب' }),
  schoolingSystem: schoolingSystemSchema.default('EXTERNAL'),
  repeating: z.boolean().default(false),
  repeatCount: z.number().int().min(0).default(0),
  isClassLeader: z.boolean().default(false),
  enrolledOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),

  // Family & Guardian
  isFatherOrphan: z.boolean().default(false),
  isMotherOrphan: z.boolean().default(false),
  isNeedy: z.boolean().default(false),
  fatherProfession: z.string().optional().nullable(),
  motherProfession: z.string().optional().nullable(),
  tutorName: z.string().optional().nullable(),
  tutorPhone: z.string().optional().nullable(),
  tutorEmail: z.string().email().optional().nullable().or(z.literal('')),

  // Health
  hasChronicDisease: z.boolean().default(false),
  healthNotes: z.string().optional().nullable(),
  specialNeeds: z.string().optional().nullable(),
});
export type CreateStudentInput = z.infer<typeof createStudentSchema>;

export const updateStudentSchema = createStudentSchema.partial().extend({
  isOrphan: z.boolean().optional(),
});
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

export const studentDetailViewSchema = studentRowViewSchema.extend({
  placeOfBirth: z.string().nullable(),
  isFatherOrphan: z.boolean(),
  isMotherOrphan: z.boolean(),
  isNeedy: z.boolean(),
  fatherProfession: z.string().nullable(),
  motherProfession: z.string().nullable(),
  tutorName: z.string().nullable(),
  tutorPhone: z.string().nullable(),
  tutorEmail: z.string().nullable(),
  hasChronicDisease: z.boolean(),
  specialNeeds: z.string().nullable(),
  healthNotes: z.string().nullable(),
  isOrphan: z.boolean().nullable(),
  leftOn: z.string().nullable(),
  schoolingSystem: schoolingSystemSchema.nullable(),
  isClassLeader: z.boolean().nullable(),
  enrolledOn: z.string().nullable(),
  repeatCount: z.number().int().nullable(),
  enrollments: z.array(studentEnrollmentHistorySchema),
});
```

---

### 5.3 Backend API (`apps/api/src/students/`)

1. **`POST /students`**:
   - Validates payload with `createStudentSchema`.
   - Normalizes `fullName` using `normalizeArabic`.
   - Checks for existing student under `(adviserId, normalizedName, birthDate)`:
     - If the student is already enrolled in the active school year -> throws `409 Conflict` ("التلميذ مسجل بالفعل في هذه السنة الدراسية").
     - If the student exists from a prior school year or was previously inactive (`TRANSFERRED`/`REMOVED`) -> reactivates the student, updates profile fields, and adds the active year enrollment.
     - If no student exists -> creates the new record in `students` and inserts the enrollment record in `enrollments`.
   - Returns the created `StudentDetail`.

2. **`GET /students/:id`**:
   - Returns enriched `StudentDetail` including place of birth, family, guardian, health, and current year enrollment details (`schoolingSystem`, `isClassLeader`, `repeatCount`, `enrolledOn`).

3. **`PATCH /students/:id`**:
   - Updates student fields and synchronizes active year enrollment fields (`schoolingSystem`, `isClassLeader`, `repeatCount`, `repeating`).
   - Automatically keeps `isOrphan` synced if `isFatherOrphan` or `isMotherOrphan` is updated.

4. **Import Enhancements (`packages/shared/src/imports/students.ts`):**
   - **All new fields are strictly optional (`required: false`)**: If present in the Excel spreadsheet, they are imported and stored; if absent, safe defaults are applied (`EXTERNAL` for schooling system, `false` for orphan/needy/disease flags, `0` for repeat count, `null` for text fields).
   - Add aliases for:
     - مكان الازدياد / مكان الميلاد -> `placeOfBirth` (optional)
     - نظام التمدرس -> `schoolingSystem` (optional, maps 'خارجي' -> EXTERNAL, 'نصف داخلي' -> HALF_BOARD, 'داخلي' -> BOARDING; defaults to EXTERNAL)
     - مهنة الأب / مهنة الأم -> `fatherProfession`, `motherProfession` (optional)
     - الولي / اسم الولي / هاتف الولي / بريد الولي -> `tutorName`, `tutorPhone`, `tutorEmail` (optional)
     - يتيم الأب / يتيم الأم -> `isFatherOrphan`, `isMotherOrphan` (optional)
     - معوز -> `isNeedy` (optional)
     - مرض مزمن -> `hasChronicDisease` (optional)
     - عدد سنوات الإعادة / سنوات الإعادة -> `repeatCount` (optional)
     - يتيم الأب / يتيم الأم -> `isFatherOrphan`, `isMotherOrphan`
     - معوز -> `isNeedy`
     - مرض مزمن -> `hasChronicDisease`
     - عدد سنوات الإعادة / سنوات الإعادة -> `repeatCount`

---

### 5.4 Frontend Implementation (`apps/web/`)

1. **Create Student Dialog (`StudentFormDialog.tsx`):**
   - Built with Radix / Shadcn `Dialog`.
   - Can operate in `mode="create"` or `mode="edit"`.
   - Primary action in `/students` `ControlPanel`: button labeled **"إضافة تلميذ"** with a `Plus` icon.
   - Secondary action: **"استيراد التلاميذ"** (Excel import).
   - Form layout:
     - **Main Grid (Required):** Full Name, Sex, Birth Date, Place of Birth, Class Picker, Schooling System, Repeating status.
     - **Section 1 (الولي والأسرة):** Tutor Name, Phone, Email, Father & Mother occupations, Father/Mother orphan checkboxes, Needy checkbox.
     - **Section 2 (الحالة الصحية والخاصة):** Chronic illness toggle, Health tags, Special needs tags.
   - On success: refreshes table without full reload and shows success notification.

2. **Student Profile (`/students/[id]/page.tsx`):**
   - **Header Actions:** Adds **"تعديل البيانات"** (Edit Details) button that opens `StudentFormDialog` in edit mode.
   - **General Tab:** Displays place of birth, current class code, schooling system badge, and class delegate badge.
   - **Family & Social Tab (New):** Displays guardian contact card, parent professions, and social indicators (يتيم الأب، يتيم الأم، معوز).
   - **Guidance & Health Tab:** Displays chronic disease indicator, health tags, and special needs tags.
   - **Enrollments History Table:** Enhanced columns: Year, Class, Repeating, Schooling System, Inscription Date.

---

## 7. Calls Made by Builder Review

1. **`classId` is Required on Creation:** An active student registration in a school must belong to a class. Requiring `classId` ensures immediate visibility in the active year's roster without breaking inner-join queries.
2. **Graceful Re-enrollment Handling:** If a student with the same name and birth date already exists from a prior school year, `POST /students` re-activates them for the new year rather than creating duplicate identity records.
3. **Unified Create/Edit Dialog:** The form inside `StudentFormDialog` is shared between creating a new student and editing an existing one, keeping validation and UI synchronized.
4. **Excel Import Full Field Support (Optional):** All new fields receive standard Arabic column aliases so ministerial spreadsheets can populate them on import when present. Crucially, **none of the new columns are required** (`required: false`); files lacking them import seamlessly with safe defaults.
