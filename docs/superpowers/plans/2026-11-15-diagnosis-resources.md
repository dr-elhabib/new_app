# Diagnosis Resources Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 4 relational resource types (SupportStudent, SupportCounselor, RequiredProcedures, DirectionsShed) to the diagnosis system so advisers have concrete tools and reference materials when addressing diagnoses during interviews.

**Architecture:** Resources are standalone reusable entities managed by admin, linked to diagnoses via many-to-many join tables. When an interview is conducted, the linked resources are frozen into the DiagnosisSnapshot alongside existing supports. The adviser can select which resources they applied during the interview, stored as `selectedResourceIds` JSONB on the interview row.

**Tech Stack:** NestJS + Drizzle ORM + PostgreSQL (API), Next.js + shadcn/Tailwind (Web), Zod (shared schemas)

**Spec:** Scenario presented in conversation — migrating the 4 resource types from the original oriachad Java/Spring project to the new version's architecture.

## Global Constraints

- All user-facing text in Arabic
- Existing `supports` JSONB + `adviserSupports` + `tickedSupportKeys` flow is untouched
- Existing `legalProcedures` and `directions` JSONB columns remain for now (migration is a follow-up)
- No new npm dependencies required
- Resources use soft-delete via `archivedAt` (matching existing pattern)

## Review Focus

1. **Archived resource in snapshot**: If a resource is archived after being linked to a diagnosis but before an interview snapshots it, `getResourcesForDiagnosis` correctly filters it out via `isNull(*.archivedAt)` — the snapshot captures only active resources at conduct time.
2. **Empty resource arrays**: A diagnosis with zero linked resources of some type must return `[]` not `null` or `undefined` in `DiagnosisView` and `DiagnosisSnapshot`.
3. **Concurrent resource link update**: Two admins linking resources to the same diagnosis simultaneously — the delete-then-insert in `setDiagnosis*` is safe per-type because each operates on its own join table.
4. **Interview without diagnosis**: An interview with `diagnosisId: null` has no snapshot and no resources — the conduct form must gracefully hide the resource selection section.
5. **Large resource list performance**: `getResourcesForDiagnoses` loops N queries for N diagnoses — acceptable for catalogue list (typically <50 diagnoses) but should use a single batched query if the list grows.

---

### Task 1: Commit foundation and generate migration

The schema, service, controller, seeds, and shared schemas were already created in a premature implementation. This task commits them, registers the seed, generates the Drizzle migration, and verifies everything compiles.

**Files:**
- Stage (untracked): `apps/api/src/db/schema/diagnosis-resources.ts`, `apps/api/src/db/seeds/diagnosis-resources.ts`, `apps/api/src/admin/diagnosis-resources.service.ts`, `apps/api/src/admin/diagnosis-resources.controller.ts`, `packages/shared/src/schemas/diagnosis-resources.ts`
- Stage (modified): `apps/api/src/db/schema/index.ts`, `apps/api/src/admin/admin.module.ts`, `packages/shared/src/schemas/casework.ts`, `packages/shared/src/index.ts`
- Modify: `apps/api/src/db/seed.ts:7-118`

**Interfaces:**
- Produces: 4 resource tables (`support_students`, `support_counselors`, `required_procedures`, `direction_sheds`) + 4 join tables
- Produces: `DiagnosisResourcesService` injectable with CRUD + linking methods
- Produces: Admin REST endpoints under `/admin/` for all 4 types
- Produces: `DiagnosisView` extended with `supportStudents`, `supportCounselors`, `requiredProcedures`, `directionSheds` arrays
- Produces: `seedDiagnosisResources(db)` called after `seedDiagnoses(db)` in the seed runner

- [ ] **Step 1: Import and call `seedDiagnosisResources` in `seed.ts`**

Add `import { seedDiagnosisResources } from './seeds/diagnosis-resources'` at line 9. Call `await seedDiagnosisResources(db)` after line 116 (`seedDiagnoses`).

- [ ] **Step 2: Verify compilation**

Run: `cd apps/api && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Generate Drizzle migration**

Run: `cd apps/api && npx drizzle-kit generate`
Expected: Migration file with 8 new tables (4 resource + 4 join)

- [ ] **Step 4: Commit all foundation files**

```bash
git add apps/api/src/db/schema/diagnosis-resources.ts \
       apps/api/src/db/schema/index.ts \
       apps/api/src/db/seeds/diagnosis-resources.ts \
       apps/api/src/admin/diagnosis-resources.service.ts \
       apps/api/src/admin/diagnosis-resources.controller.ts \
       apps/api/src/admin/admin.module.ts \
       apps/api/src/db/seed.ts \
       apps/api/src/db/migrations/ \
       packages/shared/src/schemas/diagnosis-resources.ts \
       packages/shared/src/schemas/casework.ts \
       packages/shared/src/index.ts
git commit -m "feat: add diagnosis resource tables, service, controller, and seed (4 types)"
```

---

### Task 2: Wire resources into DiagnosesService

**Files:**
- Modify: `apps/api/src/casework/diagnoses.service.ts` — inject `DiagnosisResourcesService`, update `toMergedView`
- Modify: `apps/api/src/casework/casework.module.ts` — ensure `DiagnosisResourcesService` is available

**Interfaces:**
- Consumes: `DiagnosisResourcesService.getResourcesForDiagnosis(diagnosisId: number)` → `{ supportStudents: SupportStudentDto[], supportCounselors: SupportCounselorDto[], requiredProcedures: RequiredProcedureDto[], directionSheds: DirectionShedDto[] }`
- Consumes: `DiagnosisResourcesService.getResourcesForDiagnoses(ids: number[])` → `Map<number, ...>`
- Produces: Every `DiagnosisView` returned by `listCatalogue`, `getDiagnosis`, `adminList`, `adminGetById`, `adminCreate`, `adminUpdate` now includes the 4 resource arrays populated from the join tables

- [ ] **Step 1: Verify CaseworkModule can access DiagnosisResourcesService**

Check `apps/api/src/casework/casework.module.ts` — it imports `AdminModule` (or `CommonModule`). `AdminModule` exports `DiagnosisResourcesService`. If not importable, add the import.

- [ ] **Step 2: Inject `DiagnosisResourcesService` into `DiagnosesService`**

Add constructor parameter: `private readonly resourcesService: DiagnosisResourcesService`. Add the import.

- [ ] **Step 3: Update `toMergedView` signature**

Change to accept an optional `resources` parameter with shape `{ supportStudents: SupportStudentDto[], supportCounselors: SupportCounselorDto[], requiredProcedures: RequiredProcedureDto[], directionSheds: DirectionShedDto[] }`. When provided, spread into the return object. When absent, default all 4 to `[]`.

- [ ] **Step 4: Update `listCatalogue` to batch-load resources**

After fetching `rows`, call `const resourceMap = await this.resourcesService.getResourcesForDiagnoses(rows.map(r => r.id))`. Pass `resourceMap.get(r.id)` to each `toMergedView` call.

- [ ] **Step 5: Update `getDiagnosis` to load resources**

Call `const resources = await this.resourcesService.getResourcesForDiagnosis(id)`. Pass to `toMergedView`.

- [ ] **Step 6: Update `adminList` and `adminGetById` the same way**

Same pattern as steps 4 and 5.

- [ ] **Step 7: Update `adminCreate` and `adminUpdate`**

After inserting/updating, load resources for the created/updated diagnosis and pass to `toMergedView`. For `adminCreate`, the diagnosis has no linked resources yet so pass empty, but for consistency still call `getResourcesForDiagnosis`.

- [ ] **Step 8: Verify compilation**

Run: `cd apps/api && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 9: Commit**

```bash
git add apps/api/src/casework/diagnoses.service.ts apps/api/src/casework/casework.module.ts
git commit -m "feat(api): populate diagnosis resource arrays in DiagnosisView"
```

---

### Task 3: Extend DiagnosisSnapshot and interview conduct

**Files:**
- Modify: `packages/shared/src/schemas/casework.ts` — `DiagnosisSnapshot` interface, `interviewConductSchema`, `InterviewView`
- Modify: `apps/api/src/db/schema/casework.ts` — add `selectedResourceIds` column to `interviews`
- Modify: `apps/api/src/casework/diagnoses.service.ts:108-125` — `snapshot()` method
- Modify: `apps/api/src/casework/interviews.service.ts` — `conduct()` and view mapper

**Interfaces:**
- Consumes: `DiagnosisResourcesService.getResourcesForDiagnosis(id)` (via DiagnosesService)
- Produces: `DiagnosisSnapshot` adds `supportStudents: SupportStudentDto[]`, `supportCounselors: SupportCounselorDto[]`, `requiredProcedures: RequiredProcedureDto[]`, `directionSheds: DirectionShedDto[]`
- Produces: `SelectedResourceIds` type: `{ supportStudentIds: number[], supportCounselorIds: number[], requiredProcedureIds: number[], directionShedIds: number[] }`
- Produces: `interviewConductSchema` adds optional `selectedResourceIds`
- Produces: `InterviewView` adds `selectedResourceIds: SelectedResourceIds`
- Produces: `interviews` table adds `selected_resource_ids` JSONB column (default `{}`)

- [ ] **Step 1: Extend `DiagnosisSnapshot` interface in shared**

In `packages/shared/src/schemas/casework.ts`, add to `DiagnosisSnapshot`:
```typescript
supportStudents: SupportStudentDto[];
supportCounselors: SupportCounselorDto[];
requiredProcedures: RequiredProcedureDto[];
directionSheds: DirectionShedDto[];
```

The DTO imports from `./diagnosis-resources` are already present at the top of the file.

- [ ] **Step 2: Define `selectedResourceIdsSchema` and `SelectedResourceIds` type**

Add before `interviewConductSchema`:
```typescript
export const selectedResourceIdsSchema = z.object({
  supportStudentIds: z.array(z.number().int().positive()).default([]),
  supportCounselorIds: z.array(z.number().int().positive()).default([]),
  requiredProcedureIds: z.array(z.number().int().positive()).default([]),
  directionShedIds: z.array(z.number().int().positive()).default([]),
});
export type SelectedResourceIds = z.infer<typeof selectedResourceIdsSchema>;
```

- [ ] **Step 3: Add `selectedResourceIds` to `interviewConductSchema`**

Add to the schema object: `selectedResourceIds: selectedResourceIdsSchema.optional()`.

- [ ] **Step 4: Add `selectedResourceIds` to `InterviewView`**

Add: `selectedResourceIds: SelectedResourceIds;`

- [ ] **Step 5: Add `selected_resource_ids` column to interviews table**

In `apps/api/src/db/schema/casework.ts`, after `tickedSupportKeys` (line 196), add:
```typescript
selectedResourceIds: jsonb('selected_resource_ids')
  .$type<SelectedResourceIds>()
  .notNull()
  .default({}),
```

Import `SelectedResourceIds` from `@oriachad/shared`.

- [ ] **Step 6: Update `DiagnosesService.snapshot()` to include resources**

In `apps/api/src/casework/diagnoses.service.ts`, update the `snapshot` method to call `this.resourcesService.getResourcesForDiagnosis(diagnosisId)` and spread the result into the returned snapshot object.

- [ ] **Step 7: Update `InterviewsService.conduct()` to save selectedResourceIds**

In the `.set()` call inside `conduct`, add: `selectedResourceIds: input.selectedResourceIds ?? {},`

- [ ] **Step 8: Update interview view mapper**

In the view-building code in `InterviewsService` (the method that builds `InterviewView` from a DB row), map `row.selectedResourceIds` defaulting to `{ supportStudentIds: [], supportCounselorIds: [], requiredProcedureIds: [], directionShedIds: [] }`.

- [ ] **Step 9: Generate Drizzle migration**

Run: `cd apps/api && npx drizzle-kit generate`
Expected: Migration adds `selected_resource_ids` column to `interviews`

- [ ] **Step 10: Verify compilation**

Run: `cd apps/api && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 11: Commit**

```bash
git add packages/shared/src/schemas/casework.ts \
       apps/api/src/db/schema/casework.ts \
       apps/api/src/casework/diagnoses.service.ts \
       apps/api/src/casework/interviews.service.ts \
       apps/api/src/db/migrations/
git commit -m "feat(api): extend snapshot with resources and add interview resource selection"
```

---

### Task 4: Admin frontend — resource management and linking

**Files:**
- Create: `apps/web/src/app/(app)/admin/diagnosis-resources/page.tsx`
- Modify: `apps/web/src/app/(app)/admin/diagnoses/page.tsx` — add resource linking sections

**Interfaces:**
- Consumes: `GET /admin/support-students` → `SupportStudentDto[]`
- Consumes: `GET /admin/support-counselors` → `SupportCounselorDto[]`
- Consumes: `GET /admin/required-procedures` → `RequiredProcedureDto[]`
- Consumes: `GET /admin/direction-sheds` → `DirectionShedDto[]`
- Consumes: `POST /admin/support-students` + `PUT /admin/support-students/:id` + `POST /admin/support-students/:id/archive` (same for each type)
- Consumes: `PUT /admin/diagnoses/:id/support-students` with `{ ids: number[] }` (same for each type)
- Produces: Admin can CRUD all 4 resource types and link/unlink them to diagnoses

- [ ] **Step 1: Create the resource management page**

Create `apps/web/src/app/(app)/admin/diagnosis-resources/page.tsx`. Four tabs (one per type) using existing tab patterns. Each tab shows a list with:
- Add button → inline form or modal with `nameAr` (all types) + `url`/`fileName`/`fileType` (support types only)
- Edit inline or via modal
- Archive button
Use `apiFetch` and existing patterns from the admin diagnoses page.

- [ ] **Step 2: Add resource linking to admin diagnosis edit**

In `apps/web/src/app/(app)/admin/diagnoses/page.tsx`, when editing/viewing a diagnosis detail, add 4 multi-select sections below the existing supports/legalProcedures/directions editors. Each section:
- Loads available resources from the type's list endpoint
- Shows currently linked ones (from `diagnosis.supportStudents` etc.) as checked
- On save, calls `PUT /admin/diagnoses/:id/<type>` with the selected IDs

Use `OdooMany2ManyCheckboxes` or a similar multi-select component already in the project.

- [ ] **Step 3: Add navigation link**

Add a link to `/admin/diagnosis-resources` in the admin menu/sidebar. Find the existing admin nav component and add the entry.

- [ ] **Step 4: Verify in browser**

Start dev server. Navigate to admin → diagnosis resources page. Create, edit, archive resources. Navigate to admin → diagnoses, edit a diagnosis, link resources. Verify links persist.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/(app)/admin/diagnosis-resources/ \
       apps/web/src/app/(app)/admin/diagnoses/page.tsx
git commit -m "feat(web): admin UI for diagnosis resources CRUD and linking"
```

---

### Task 5: Catalogue and interview frontend — display and selection

**Files:**
- Modify: `apps/web/src/app/(app)/casework/catalogue/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`

**Interfaces:**
- Consumes: `DiagnosisView.supportStudents`, `.supportCounselors`, `.requiredProcedures`, `.directionSheds` (populated by Task 2)
- Consumes: `InterviewView.diagnosisSnapshot` (includes resources from Task 3)
- Consumes: `InterviewView.selectedResourceIds`
- Produces: Catalogue modal shows resources; interview conduct form has resource checkboxes

- [ ] **Step 1: Show resources in catalogue diagnosis detail modal**

In `apps/web/src/app/(app)/casework/catalogue/page.tsx`, inside the diagnosis detail modal, add 4 collapsible `OdooGroup` sections after the existing supports list:
- **دعامات التلميذ** — each item: name + clickable file link if `url` present
- **دعامات المستشار** — same layout
- **الإجراءات المطلوبة** — name only
- **التوجيهات** — name only

Show section only when the array has items. Show count in the section header.

- [ ] **Step 2: Add resource checkboxes to interview conduct form**

In `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`, in the conduct dialog/form, after the existing `tickedSupportKeys` `OdooMany2ManyCheckboxes`, add 4 more `OdooMany2ManyCheckboxes` blocks — one per resource type:
- Options come from `interview.diagnosisSnapshot.supportStudents` (etc.)
- Values bound to `selectedResourceIds.supportStudentIds` (etc.) in the form state
- Map each resource's `id` as the value and `nameAr` as the label
- Only render when `interview.diagnosisSnapshot` exists and the resource array is non-empty

- [ ] **Step 3: Display selected resources on completed interview**

When `interview.status === 'DONE'`, in the "التشخيص المحدد" section (below the existing ticked supports display), show 4 read-only sections listing the selected resources from each type. Use the snapshot arrays to resolve IDs to names. Only show sections where selections were made.

- [ ] **Step 4: Verify end-to-end in browser**

Full flow: admin creates resources → links to diagnosis → adviser opens catalogue, sees resources → adviser conducts interview, selects resources → interview detail shows selected resources.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/(app)/casework/catalogue/page.tsx \
       apps/web/src/app/(app)/casework/interviews/
git commit -m "feat(web): show resources in catalogue and interview conduct"
```
