# Design Spec: Application-Wide Odoo Enterprise Component Modernization

- **Author:** Antigravity Team
- **Date:** 2026-11-14
- **Branch:** `feat/odoo-component-library`
- **Scope:** `apps/web/src/app`
- **Goal:** Upgrade existing application pages to use the complete 55-component Odoo Enterprise library in 4 domain-driven waves, ensuring 100% test passing, full RTL directionality, and strict Web Interface Guidelines compliance.

---

## 1. Background & Objectives

Oriachad's design system now boasts a complete 55-component Odoo Enterprise component library located in `apps/web/src/components/odoo`. The goal is to replace legacy and ad-hoc UI primitives (`DataTable`, custom form inputs, manual HTML tables, raw file inputs, ad-hoc dialogs) with these standardized, accessible, and RTL-first components across all primary pages.

### Core Architecture Rules:
1. **Zero backend changes:** Strictly confined to `apps/web/src/app`.
2. **Directionality:** Pure RTL with CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `text-start`).
3. **Web Interface Guidelines:**
   - No `transition-all` (use `transition-colors`, `transition-transform`, `transition-opacity`).
   - Every `outline-none` must be paired with `ring-1`, `ring-2`, or `ring\b` on the same line.
   - Arabic loading copy uses ellipsis (`…`) instead of `...`.
   - All interactive controls have visible focus rings (`focus-visible:ring-2 focus-visible:ring-ring`).
4. **Verification Gates:**
   - `pnpm --filter @oriachad/web typecheck` exits 0.
   - `pnpm --filter @oriachad/web lint` exits 0.
   - `pnpm --filter @oriachad/web test` exits 0 (100% pass across all 65+ test suites).

---

## 2. Wave Breakdown & Component Mapping

### Wave 1: Core Entity Directories & Student Profile
Focus: Main student records, class management, and teacher directory.

1. **Students Directory (`/students/page.tsx`):**
   - Replace `DataTable` with `OdooListView`.
   - Columns: Registration (`OdooInteger` / mono), Student Name with `OdooAvatar`, Class Code, Gender Badge, Status.
   - Header & Search: `ControlPanel` with breadcrumbs and filters.
   - Empty State: `OdooEmptyState`.
   - Excel Import Dialog: replace custom file input with `OdooBinaryFile`, commit action with `OdooConfirmDialog`.

2. **Student Detail Sheet (`/students/[id]/page.tsx`):**
   - Status Pipeline: `OdooStatusbar` (`ACTIVE`, `TRANSFERRED`, `EXPELLED`, `GRADUATED`).
   - Profile Header: `OdooAvatar` with initials/image + `OdooImageUploader`.
   - Structured Tabs in `OdooSheet`:
     - Personal Info: `OdooPhone`, `OdooEmail`, `OdooDate` (DOB), `OdooInteger` (Registration #), `OdooSelection` (Class).
     - Guidance & Health: `OdooMany2ManyTags` (special needs, health notes), `OdooBooleanToggle` (orphan/scholarship).
     - Form layout: Organized cleanly with `OdooGroup` and `OdooSeparator`.
   - Destructive Actions: Confirm transfers or archives with `OdooConfirmDialog`.

3. **Classes Directory (`/classes/page.tsx`):**
   - Replace `DataTable` with `OdooListView`.
   - Columns: Class code, Level, Stream, Student count (`OdooStatButton`), Actions.
   - Archive Class Dialog: Replace manual modal with `OdooConfirmDialog`, selecting target destination class with `OdooSelection`.
   - Empty State: `OdooEmptyState`.

4. **Professors Directory (`/professors/page.tsx`):**
   - Replace `DataTable` with `OdooListView`.
   - Columns: Professor name with `OdooAvatar`, Subject badge, Assigned classes (`OdooMany2ManyTags`), Status.
   - Import Modal: `OdooBinaryFile` upload card.
   - Class Assignments Modal: `OdooMany2ManyCheckboxes` for batch class toggling.

---

### Wave 2: Casework & Guidance Interventions
Focus: Follow-up tracking, counseling interviews, and decision audit logs.

1. **Follow-ups Hub (`/casework/follow-ups/page.tsx`):**
   - View Switcher: Toggle between `KanbanPipeline` (kanban) and `OdooListView` (list).
   - List View: Replace custom `<ul>` list with `OdooListView` (title, student, stale badge, status, last activity).
   - Metrics: Closure ratio bar using `OdooProgressBar`.
   - Filter Facets: Filter badges using `OdooBadgeSelect`.

2. **Follow-up Detail Record (`/casework/follow-ups/[id]/page.tsx`):**
   - Container: Wrap in `ControlPanel` + `OdooSheet`.
   - Pipeline: `OdooStatusbar` (`OPEN`, `RESOLVED`, `REFERRED`).
   - Stale Warning: `OdooRibbon` variant="warning" if > 30 days without activity.
   - Close Follow-up: Replaces inline form with `OdooConfirmDialog` using `OdooSelection` for resolution type and `OdooTextarea` for summary.
   - Timeline & Activity Stream: Integrated into `Chatter`.

3. **Interview Detail & Conduct (`/casework/interviews/[id]/page.tsx`):**
   - Pipeline: `OdooStatusbar` (`PLANNED`, `CONDUCTED`, `CANCELLED`).
   - Form Layout: Grouped using `OdooGroup` and `OdooSeparator`.
   - Conduct Modal / Panel:
     - Signature: `OdooSignature` canvas pad for student/guardian sign-off.
     - Date & Time: `OdooDate` and `OdooTimePicker`.
     - Ticked Checklist Items: `OdooMany2ManyCheckboxes`.
     - Notes: `OdooTextarea` or `OdooHtml`.
     - Urgency / Priority: `OdooPriority`.
   - Cancellation: `OdooConfirmDialog`.

---

### Wave 3: Specialized Calendars, Matrices & Academic Analysis
Focus: Weekly counseling schedule, multi-dimensional matrix analyses, and grade lock workflow.

1. **Weekly Program Schedule (`/program/week/page.tsx`):**
   - Replace ad-hoc HTML grid with `OdooCalendarView` (7-day Algerian Saturday-to-Friday schedule).
   - Event slots: Map counseling appointments and tasks to calendar event pills with color tags.
   - Navigation: Previous/Next week and today controls via calendar toolbar.
   - Slot Actions: Auto-fill and clear actions confirmed via `OdooConfirmDialog`.

2. **Past Schooling Analysis (`/analyses/past-schooling/page.tsx`):**
   - Target Dimension Tabs: Replace raw button row with `OdooNotebook` across the 6 targets (`STUDENT`, `CLASS`, `LEVEL`, `STREAM`, `SUBJECT`, `PROFESSOR`).
   - Findings Table: Render findings using `OdooListView` with sortable columns.
   - Summary Metrics: `OdooStatButton` and `OdooPercentage` for analysis stats.

3. **Grade Completeness & Lock Hub (`/grades/page.tsx` & `/grades/grid/page.tsx`):**
   - Term Selector: `OdooSelection` or `OdooBadgeSelect`.
   - Status Pipeline: `OdooStatusbar` displaying lock status (`OPEN` / `LOCKED`).
   - Overall Progress: `OdooProgressBar` for class completion rates.
   - Class Completeness Table: `OdooListView`.
   - Lock/Unlock Modal: `OdooConfirmDialog` for destructive lock/unlock actions.

---

### Wave 4: Administration & User Settings
Focus: Administrative configuration, diagnostic rules, and user profile.

1. **Admin Section (`/admin/cards`, `/admin/members`, `/admin/school-years`, `/admin/diagnoses`):**
   - Wrap settings sections with `OdooSettingsPage` featuring side navigation.
   - Navigation path with `OdooBreadcrumb`.
   - Tag / Category Color Configuration: `OdooTagColorEdit`.
   - Modal confirmations: `OdooConfirmDialog`.

2. **User Profile (`/profile/page.tsx`):**
   - Wrap in `OdooSheet` with `OdooAvatar`, `OdooPhone`, `OdooEmail`, and `OdooGroup`.

---

## 3. Verification & Testing Strategy

Each wave is committed as a self-contained unit with its own test pass:
1. Existing integration tests in `src/app/(app)/...` updated to assert against Odoo component semantics (e.g., `role="table"` from `OdooListView`, accessible labels).
2. `pnpm --filter @oriachad/web typecheck` (0 errors).
3. `pnpm --filter @oriachad/web lint` (0 errors, 0 warnings).
4. `pnpm --filter @oriachad/web test` (100% pass across all 65+ suites).
