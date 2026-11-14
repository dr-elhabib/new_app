# Application-Wide Odoo Enterprise Component Modernization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade all primary pages of the Oriachad web application to utilize the 55-component Odoo Enterprise component library in 4 domain waves, ensuring 100% test passing, full RTL directionality, and strict Web Interface Guidelines compliance.

**Architecture:** Incrementally replace legacy UI primitives (`DataTable`, ad-hoc form inputs, raw file uploads, manual HTML tables, and custom modals) with corresponding Odoo Enterprise components from `src/components/odoo`. Each wave updates a cohesive functional domain, aligns test expectations, and executes strict typecheck and test verification gates before moving forward.

**Tech Stack:** Next.js 15 (App Router), React 19, Tailwind CSS, TypeScript strict mode, Vitest, `@testing-library/react`.

**Spec:** `docs/superpowers/specs/2026-11-14-odoo-pages-modernization-design.md`

## Global Constraints

- Confined strictly to `apps/web/src/app` and corresponding tests in `apps/web/src/app` (zero backend/DB modifications in `apps/api`).
- Pure RTL directionality with CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `text-start`).
- No `transition-all` (Web Interface Guidelines compliance; use `transition-colors`, `transition-transform`, `transition-opacity`).
- Every `outline-none` must be paired with `ring-1`, `ring-2`, or `ring\b` on the same line.
- Arabic loading copy uses ellipsis (`…`) instead of three dots (`...`).
- Visible focus rings (`focus-visible:ring-2 focus-visible:ring-ring`) on all interactive controls.
- Quality gates: `pnpm --filter @oriachad/web typecheck` exits 0; `pnpm --filter @oriachad/web lint` exits 0; `pnpm --filter @oriachad/web test` passes 100%.

## Review Focus

1. **RTL Column Alignment & Logical Spacing:** Table headers, cells, and button boxes must align to `text-start` or `text-end` without hardcoded `left`/`right`.
2. **Form Interaction & Keyboard Accessibility:** Custom input fields (`OdooPhone`, `OdooEmail`, `OdooDate`, `OdooInteger`, `OdooSelection`) must cleanly receive focus, support Tab navigation, and update state.
3. **Empty States & Loading Regions:** When search or filter returns zero items, `OdooEmptyState` or `OdooListView` empty row displays proper Arabic copy.
4. **Modal Dialog Focus Trapping & Dismissal:** Confirmations with `OdooConfirmDialog` must handle ESC key and focus trapping properly via Radix Dialog primitives.
5. **Full Test Suite Integrity:** Existing integration tests asserting against page elements must continue to pass seamlessly with updated component semantics.

---

## Wave 1: Core Entity Directories & Student Profile (Tasks 1–4)

### Task 1: Modernize Students Directory (`/students`)

**Files:**
- Modify: `apps/web/src/app/(app)/students/page.tsx`
- Modify: `apps/web/src/app/(app)/students/students.test.tsx`

**Components to Integrate:**
- `OdooListView`: Replace `DataTable` with `OdooListView`, sortable headers, column rendering with `OdooAvatar`.
- `ControlPanel`: Search and class filter bar.
- `OdooEmptyState`: Empty state display.
- `OdooBinaryFile` & `OdooConfirmDialog`: Excel import dropzone and confirmation.

- [ ] **Step 1: Update test file `students.test.tsx` with Odoo component assertions**
- [ ] **Step 2: Run test to verify failure or baseline**
  Run: `pnpm --filter @oriachad/web test src/app/\(app\)/students/students.test.tsx`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/students/page.tsx` to use Odoo components**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/app/\(app\)/students/students.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/students/ && git commit -m "feat(web): modernize students directory with OdooListView and OdooBinaryFile"`

---

### Task 2: Modernize Student Detail Sheet (`/students/[id]`)

**Files:**
- Modify: `apps/web/src/app/(app)/students/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/students/[id]/student-detail-inputs.test.tsx`
- Modify: `apps/web/src/app/(app)/students/[id]/student-profile.test.tsx`

**Components to Integrate:**
- `OdooStatusbar`: Student status pipeline (`ACTIVE`, `TRANSFERRED`, `EXPELLED`, `GRADUATED`).
- `OdooAvatar`: Header avatar initials / photo.
- `OdooPhone`, `OdooEmail`, `OdooDate`, `OdooInteger`, `OdooSelection`: Personal info form fields.
- `OdooGroup`, `OdooSeparator`: Clean form grouping inside `OdooSheet` tabs.
- `OdooConfirmDialog`: Destructive actions confirmation.

- [ ] **Step 1: Update test files to assert Odoo inputs and statusbar**
- [ ] **Step 2: Run test to verify failure or baseline**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/students/[id]/"`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/students/[id]/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/students/[id]/"`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/students/\[id\]/ && git commit -m "feat(web): modernize student detail sheet with Odoo inputs and statusbar"`

---

### Task 3: Modernize Classes Directory (`/classes`)

**Files:**
- Modify: `apps/web/src/app/(app)/classes/page.tsx`
- Modify: `apps/web/src/app/(app)/classes/classes.test.tsx`

**Components to Integrate:**
- `OdooListView`: Replace `DataTable` with sortable columns, student counts, and action buttons.
- `ControlPanel`: Search and level filters.
- `OdooEmptyState`: Empty state when search yields no classes.
- `OdooConfirmDialog`: Class archive confirmation with target class destination selector (`OdooSelection`).

- [ ] **Step 1: Update `classes.test.tsx` to assert against Odoo table and dialog**
- [ ] **Step 2: Run test to verify failure or baseline**
  Run: `pnpm --filter @oriachad/web test src/app/\(app\)/classes/classes.test.tsx`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/classes/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/app/\(app\)/classes/classes.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/classes/ && git commit -m "feat(web): modernize classes directory with OdooListView and OdooConfirmDialog"`

---

### Task 4: Modernize Professors Directory (`/professors`)

**Files:**
- Modify: `apps/web/src/app/(app)/professors/page.tsx`
- Modify: `apps/web/src/app/(app)/professors/professors.test.tsx`

**Components to Integrate:**
- `OdooListView`: Replace `DataTable` with table featuring `OdooAvatar`, subject badges, and class tags.
- `OdooBinaryFile`: Import modal upload dropzone.
- `OdooMany2ManyCheckboxes`: Class assignment modal.
- `OdooEmptyState`: Empty search state.

- [ ] **Step 1: Update `professors.test.tsx`**
- [ ] **Step 2: Run test to verify failure or baseline**
  Run: `pnpm --filter @oriachad/web test src/app/\(app\)/professors/professors.test.tsx`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/professors/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/app/\(app\)/professors/professors.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/professors/ && git commit -m "feat(web): modernize professors directory with OdooListView and OdooMany2ManyCheckboxes"`

---

## Wave 2: Casework & Guidance Interventions (Tasks 5–7)

### Task 5: Modernize Follow-ups Hub (`/casework/follow-ups`)

**Files:**
- Modify: `apps/web/src/app/(app)/casework/follow-ups/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/follow-ups/follow-ups.test.tsx`

**Components to Integrate:**
- `OdooListView`: Replace custom `<ul>` list with enterprise data table for the list view tab.
- `OdooBadgeSelect`: Status filter facets.
- `OdooProgressBar`: Case closure percentage bar.

- [ ] **Step 1: Update `follow-ups.test.tsx`**
- [ ] **Step 2: Run test to verify failure or baseline**
  Run: `pnpm --filter @oriachad/web test src/app/\(app\)/casework/follow-ups/follow-ups.test.tsx`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/casework/follow-ups/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/app/\(app\)/casework/follow-ups/follow-ups.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/casework/follow-ups/ && git commit -m "feat(web): modernize follow-ups hub list view with OdooListView and OdooBadgeSelect"`

---

### Task 6: Modernize Follow-up Detail Record (`/casework/follow-ups/[id]`)

**Files:**
- Modify: `apps/web/src/app/(app)/casework/follow-ups/[id]/page.tsx`

**Components to Integrate:**
- `ControlPanel` + `OdooSheet`: Enterprise record page container.
- `OdooStatusbar`: Status pipeline (`OPEN`, `RESOLVED`, `REFERRED`).
- `OdooRibbon`: Warning ribbon if follow-up is stale.
- `OdooConfirmDialog`: Modal for closing the follow-up with resolution select and summary.
- `Chatter`: Activity stream for student timeline.

- [ ] **Step 1: Create test file `apps/web/src/app/(app)/casework/follow-ups/[id]/follow-up-detail.test.tsx`**
- [ ] **Step 2: Run test to verify failure**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/casework/follow-ups/[id]/"`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/casework/follow-ups/[id]/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/casework/follow-ups/[id]/"`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/casework/follow-ups/\[id\]/ && git commit -m "feat(web): wrap follow-up detail in OdooSheet with OdooStatusbar and Chatter"`

---

### Task 7: Modernize Interview Detail & Conduct (`/casework/interviews/[id]`)

**Files:**
- Modify: `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/interviews/[id]/interview-detail-inputs.test.tsx`

**Components to Integrate:**
- `OdooStatusbar`: Stage pipeline (`PLANNED`, `CONDUCTED`, `CANCELLED`).
- `OdooSignature`: Canvas drawing pad for signing interview.
- `OdooMany2ManyCheckboxes`: Ticked checklist criteria.
- `OdooDate` & `OdooTimePicker`: Appointment scheduling.
- `OdooGroup` & `OdooSeparator`: Organized layout.
- `OdooConfirmDialog`: Cancellation dialog.

- [ ] **Step 1: Update `interview-detail-inputs.test.tsx`**
- [ ] **Step 2: Run test to verify failure or baseline**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/casework/interviews/[id]/"`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/casework/interviews/[id]/"`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/casework/interviews/\[id\]/ && git commit -m "feat(web): modernize interview detail with OdooSignature and OdooStatusbar"`

---

## Wave 3: Specialized Calendars, Matrices & Academic Analysis (Tasks 8–10)

### Task 8: Modernize Weekly Program Schedule (`/program/week`)

**Files:**
- Modify: `apps/web/src/app/(app)/program/week/page.tsx`

**Components to Integrate:**
- `OdooCalendarView`: Pure React 7-day Algerian calendar view with periods and event pills.
- `OdooConfirmDialog`: Clear / auto-fill confirmation.
- `ControlPanel`: Navigation and week picker.

- [ ] **Step 1: Create test file `apps/web/src/app/(app)/program/week/week-program.test.tsx`**
- [ ] **Step 2: Run test to verify failure**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/program/week/"`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/program/week/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/program/week/"`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/program/week/ && git commit -m "feat(web): modernize weekly program schedule with OdooCalendarView"`

---

### Task 9: Modernize Past Schooling Analysis (`/analyses/past-schooling`)

**Files:**
- Modify: `apps/web/src/app/(app)/analyses/past-schooling/page.tsx`

**Components to Integrate:**
- `OdooNotebook`: Tabbed navigation across the 6 targets (`STUDENT`, `CLASS`, `LEVEL`, `STREAM`, `SUBJECT`, `PROFESSOR`).
- `OdooListView`: Findings tabular view with sortable columns and action buttons.
- `OdooStatButton` & `OdooPercentage`: Analysis metrics summary.

- [ ] **Step 1: Create test file `apps/web/src/app/(app)/analyses/past-schooling/past-schooling.test.tsx`**
- [ ] **Step 2: Run test to verify failure**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/analyses/past-schooling/"`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/analyses/past-schooling/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/analyses/past-schooling/"`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/analyses/past-schooling/ && git commit -m "feat(web): modernize past schooling analysis with OdooNotebook and OdooListView"`

---

### Task 10: Modernize Grade Completeness & Lock (`/grades`)

**Files:**
- Modify: `apps/web/src/app/(app)/grades/page.tsx`

**Components to Integrate:**
- `OdooStatusbar`: Lock/open status indicator for selected term.
- `OdooProgressBar`: Overall grade completeness percentage bar.
- `OdooListView`: Class completeness data table.
- `OdooConfirmDialog`: Modal for locking/unlocking term grades.
- `OdooSelection`: Term switcher.

- [ ] **Step 1: Create test file `apps/web/src/app/(app)/grades/grades-completeness.test.tsx`**
- [ ] **Step 2: Run test to verify failure**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/grades/"`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/grades/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/grades/"`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/grades/ && git commit -m "feat(web): modernize grades completeness with OdooStatusbar, OdooProgressBar and OdooListView"`

---

## Wave 4: Administration & User Settings (Tasks 11–12)

### Task 11: Modernize Admin Settings Pages (`/admin/*`)

**Files:**
- Modify: `apps/web/src/app/(app)/admin/diagnoses/page.tsx`
- Modify: `apps/web/src/app/(app)/admin/school-years/page.tsx`
- Modify: `apps/web/src/app/(app)/admin/members/page.tsx`

**Components to Integrate:**
- `OdooSettingsPage`: Settings page layout container with category navigation.
- `OdooBreadcrumb`: Breadcrumbs trail.
- `OdooTagColorEdit`: Diagnoses tags and color customization.
- `OdooConfirmDialog`: Confirmation for member/year changes.

- [ ] **Step 1: Create test file `apps/web/src/app/(app)/admin/admin-settings.test.tsx`**
- [ ] **Step 2: Run test to verify failure**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/admin/"`
- [ ] **Step 3: Refactor admin pages**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/admin/"`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/admin/ && git commit -m "feat(web): modernize admin pages with OdooSettingsPage and OdooTagColorEdit"`

---

### Task 12: Modernize User Profile (`/profile`)

**Files:**
- Modify: `apps/web/src/app/(app)/profile/page.tsx`

**Components to Integrate:**
- `OdooSheet`: Record sheet container.
- `OdooAvatar`: Profile avatar preview.
- `OdooPhone` & `OdooEmail`: Contact fields.
- `OdooGroup` & `OdooSeparator`: Field organization.

- [ ] **Step 1: Create test file `apps/web/src/app/(app)/profile/profile.test.tsx`**
- [ ] **Step 2: Run test to verify failure**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/profile/"`
- [ ] **Step 3: Refactor `apps/web/src/app/(app)/profile/page.tsx`**
- [ ] **Step 4: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test "src/app/(app)/profile/"`
  Run: `pnpm --filter @oriachad/web typecheck`
- [ ] **Step 5: Commit**
  Run: `git add apps/web/src/app/\(app\)/profile/ && git commit -m "feat(web): modernize user profile with OdooSheet and OdooAvatar"`

---

## Final Verification & Branch Integration (Task 13)

### Task 13: Full Verification Pass Across Entire Application

- [ ] **Step 1: Run TypeScript strict typecheck**
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: 0 errors
- [ ] **Step 2: Run web linter**
  Run: `pnpm --filter @oriachad/web lint`
  Expected: 0 errors, 0 warnings
- [ ] **Step 3: Run web interface guidelines test**
  Run: `pnpm --filter @oriachad/web test src/lib/web-interface-guidelines.test.ts`
  Expected: 100% pass
- [ ] **Step 4: Run full test suite across entire project**
  Run: `pnpm --filter @oriachad/web test`
  Expected: 100% pass
- [ ] **Step 5: Commit final verification**
  Run: `git add -A && git commit -m "chore(web): complete full verification for application-wide Odoo modernization"`
