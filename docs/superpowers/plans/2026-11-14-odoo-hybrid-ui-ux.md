# Hybrid Odoo 17/18 UI/UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the Oriachad 2 frontend into an authentic modern Odoo 17/18 Hybrid UI/UX experience (slim icon sidebar, ControlPanel with dynamic breadcrumbs and multi-facet search, ViewSwitcher for List/Kanban/Form, elevated Document Sheet with statusbar chevrons and smart stat buttons, and side Chatter timeline).

**Architecture:** Build a dedicated, reusable Odoo UI component library in `apps/web/src/components/odoo/` and update `apps/web/src/components/shell/` to a slim collapsible icon rail (`SlimSidebar`). Migrate core collection views (`/students`, `/casework/interviews`) and entity detail views (`/students/[id]`, `/casework/interviews/[id]`) to consume these primitives with zero backend changes and full RTL accessibility.

**Tech Stack:** Next.js 15 (App Router), React 19, Tailwind CSS 3.4, Lucide React, Vitest, Testing Library.

**Spec:** [docs/superpowers/specs/2026-11-14-odoo-hybrid-ui-ux-design.md](file:///home/dr-elhabib/projects/abk-apps/newversion/docs/superpowers/specs/2026-11-14-odoo-hybrid-ui-ux-design.md)

## Global Constraints

- Directionality: Pure RTL (`html[dir="rtl"]`), all layout margins, borders, and paddings must respect logical start/end (`ms-`, `me-`, `border-s-`, `border-e-`).
- Accessibility: Strict WCAG 2.1 AA compliance, visible `:focus-visible` rings (`ring-2 ring-ring`), keyboard navigation with ARIA attributes (`aria-expanded`, `aria-selected`, `aria-live`).
- Zero Layout Shift: Toggling between List and Kanban views must be instant client-side state without full-page reloads.
- No Backend Changes: All data fetching must work with existing `apps/api` endpoints.
- Font Stack: `IBM Plex Sans Arabic` for data fields/tables (`font-sans`), `Cairo` for display headers/statusbars (`font-display`), and `tabular-nums` for numbers and dates.

## Review Focus

- Empty and loading states in ControlPanel and ViewSwitcher render clean skeletons and Arabic empty announcements rather than raw text.
- Keyboard tab navigation order through the SlimSidebar into the ControlPanel and Document Sheet tabs without keyboard traps.
- Screen reader announcements when toggling ViewSwitcher views (`aria-pressed` or `aria-selected`).
- Responsive degradation: On mobile screens (<768px), SlimSidebar collapses to a slide-over drawer, and Document Sheet + Chatter stack vertically.
- Search facet chip removal updates URL query params and filters without losing sort state or pagination.

---

### Task 1: Odoo Enterprise Design Tokens & Theme Foundation

**Files:**
- Modify: `apps/web/src/app/globals.css:5-40`
- Modify: `apps/web/tailwind.config.ts:15-65`
- Test: `apps/web/src/lib/design-tokens.test.ts`

**Requirements:**
- Update CSS color variables to modern Odoo 17/18 enterprise palette: Deep amethyst/slate primary (`hsl(280 25% 28%)`), light slate canvas (`hsl(210 20% 98%)`), soft card borders (`hsl(214 32% 91%)`), and status chevron variables (`--chevron-active`, `--chevron-done`, `--chevron-todo`).
- Add CSS chevron arrow ribbon classes (`.odoo-statusbar`, `.odoo-stage`) using CSS clip-path or pseudo-elements tailored for RTL reading direction.
- Ensure all existing semantic tokens (`--primary`, `--secondary`, `--muted`, `--border`, `--card`) remain valid for backwards compatibility.

**Verification:**
`pnpm --filter @oriachad/web test src/lib/design-tokens.test.ts`

- [ ] Write failing test in `apps/web/src/lib/design-tokens.test.ts` checking for Odoo color variables and chevron stage classes.
- [ ] Run test and confirm failure: `pnpm --filter @oriachad/web test src/lib/design-tokens.test.ts`.
- [ ] Implement color variable updates in `apps/web/src/app/globals.css` and `apps/web/tailwind.config.ts`.
- [ ] Add RTL chevron pipeline styling classes in `apps/web/src/app/globals.css`.
- [ ] Run test and confirm pass: `pnpm --filter @oriachad/web test src/lib/design-tokens.test.ts`.
- [ ] Commit: `git commit -am "feat(web): update design tokens and chevron styling for Odoo 17 theme"`

---

### Task 2: Slim Collapsible Icon Sidebar (`SlimSidebar`)

**Files:**
- Create: `apps/web/src/components/shell/SlimSidebar.tsx`
- Create: `apps/web/src/components/shell/slim-sidebar.test.tsx`
- Modify: `apps/web/src/components/shell/AppShell.tsx:20-120`

**Requirements:**
- Build `SlimSidebar` as a 64px (`w-16`) compact vertical rail with centered icons.
- Active item displays an active indicator pill and distinct background (`bg-primary text-primary-foreground`).
- Hovering/focusing an icon shows a tooltip with the Arabic module name (`labelAr`) and group name.
- Include a collapse/expand toggle button allowing counselors to toggle between 64px icon rail and full labeled menu.
- On mobile (<768px), render as a slide-out drawer with focus trapping.

**Verification:**
`pnpm --filter @oriachad/web test src/components/shell/slim-sidebar.test.tsx src/components/shell/app-shell.test.tsx`

- [ ] Write failing tests in `apps/web/src/components/shell/slim-sidebar.test.tsx` verifying 64px width, icon rendering, active route highlighting, and tooltip labels.
- [ ] Run test and confirm failure: `pnpm --filter @oriachad/web test src/components/shell/slim-sidebar.test.tsx`.
- [ ] Implement `SlimSidebar.tsx` with Radix tooltip and RTL positioning.
- [ ] Update `AppShell.tsx` to render `SlimSidebar` and adjust main content container margin.
- [ ] Run tests and verify all pass: `pnpm --filter @oriachad/web test src/components/shell/slim-sidebar.test.tsx src/components/shell/app-shell.test.tsx`.
- [ ] Commit: `git commit -am "feat(web): implement SlimSidebar 64px collapsible icon rail in AppShell"`

---

### Task 3: ControlPanel & ViewSwitcher Primitives

**Files:**
- Create: `apps/web/src/components/odoo/ViewSwitcher.tsx`
- Create: `apps/web/src/components/odoo/ControlPanel.tsx`
- Create: `apps/web/src/components/odoo/control-panel.test.tsx`

**Requirements:**
- `ViewSwitcher`: Toggle buttons for List (`قائمة`), Kanban (`بطاقات`), and Form (`استمارة`). Accessible via `role="tablist"` or `role="group"` with `aria-pressed`.
- `ControlPanel`:
  - Leading area (right in RTL): Dynamic breadcrumb trail with linkable ancestors, record title, and primary CTA buttons (`+ جديد`, `إجراءات`).
  - Center area: Search input with debounced callback, active filter chips (`فلاتر: معيدون ✕`), and dropdowns for predefined filters and grouping options.
  - Trailing area (left in RTL): `ViewSwitcher` and top Systray tools (`YearSelector`, `NotificationBell`, user profile).
- Sticky at top of the page with clean border and blur backdrop.

**Verification:**
`pnpm --filter @oriachad/web test src/components/odoo/control-panel.test.tsx`

- [ ] Write failing tests in `apps/web/src/components/odoo/control-panel.test.tsx` testing breadcrumb rendering, search input callback, filter dropdown actions, and view switcher callbacks.
- [ ] Run test and confirm failure: `pnpm --filter @oriachad/web test src/components/odoo/control-panel.test.tsx`.
- [ ] Implement `ViewSwitcher.tsx` with Lucide icons (`List`, `LayoutGrid`, `FileText`).
- [ ] Implement `ControlPanel.tsx` with breadcrumbs, search facets, action buttons, and Systray slot.
- [ ] Run test and confirm pass: `pnpm --filter @oriachad/web test src/components/odoo/control-panel.test.tsx`.
- [ ] Commit: `git commit -am "feat(web): build ControlPanel and ViewSwitcher Odoo primitives"`

---

### Task 4: Elevated Document Sheet Primitive (`OdooSheet`)

**Files:**
- Create: `apps/web/src/components/odoo/OdooSheet.tsx`
- Create: `apps/web/src/components/odoo/odoo-sheet.test.tsx`

**Requirements:**
- Render an elevated white container (`bg-card rounded-lg border border-border shadow-sm p-6`).
- **Pluggable Header Ribbon**:
  - Sequential pipeline mode: Renders interactive chevron stages (`.odoo-stage`) with arrow separators in RTL.
  - Administrative mode: Renders current status badge (`نشط | محول | مشطوب`) and transactional action buttons (`نقل`, `شطب`).
- **Smart Stat Buttons Bar**: Top flex row pinned to the sheet header with icon, numerical stat/metric, label, and `onClick`/`href` navigation.
- **Notebook Tabs**: Accessible tab interface (`Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`) styled with Odoo's underline tab aesthetic.

**Verification:**
`pnpm --filter @oriachad/web test src/components/odoo/odoo-sheet.test.tsx`

- [ ] Write failing tests in `apps/web/src/components/odoo/odoo-sheet.test.tsx` verifying statusbar chevrons, smart stat buttons click events, and tab panel switching.
- [ ] Run test and confirm failure: `pnpm --filter @oriachad/web test src/components/odoo/odoo-sheet.test.tsx`.
- [ ] Implement `OdooSheet.tsx` with statusbar pipeline, smart stat row, and notebook tabs.
- [ ] Run test and confirm pass: `pnpm --filter @oriachad/web test src/components/odoo/odoo-sheet.test.tsx`.
- [ ] Commit: `git commit -am "feat(web): build OdooSheet document component with statusbar and smart stats"`

---

### Task 5: Chatter Activity Timeline Primitive (`Chatter`)

**Files:**
- Create: `apps/web/src/components/odoo/Chatter.tsx`
- Create: `apps/web/src/components/odoo/chatter.test.tsx`

**Requirements:**
- Collapsible sidebar panel (`w-80` on desktop, expandable/collapsible via button).
- Header with top action buttons: `تسجيل ملاحظة` (log note) and `جدولة نشاط` (schedule reminder/meeting).
- Timeline feed: Chronological display of activity items with timestamp, counselor avatar/initials, and event badge.
- Support empty state ("لا توجد أنشطة مسجلة بعد").

**Verification:**
`pnpm --filter @oriachad/web test src/components/odoo/chatter.test.tsx`

- [ ] Write failing test in `apps/web/src/components/odoo/chatter.test.tsx` testing collapsible state, timeline entry rendering, and action button triggers.
- [ ] Run test and confirm failure: `pnpm --filter @oriachad/web test src/components/odoo/chatter.test.tsx`.
- [ ] Implement `Chatter.tsx` with activity feed, note input box, and collapsible container.
- [ ] Run test and confirm pass: `pnpm --filter @oriachad/web test src/components/odoo/chatter.test.tsx`.
- [ ] Commit: `git commit -am "feat(web): build Chatter activity timeline component"`

---

### Task 6: Student Profile Migration to OdooSheet (`/students/[id]`)

**Files:**
- Modify: `apps/web/src/app/(app)/students/[id]/page.tsx`
- Modify/Create: `apps/web/src/app/(app)/students/[id]/student-profile.test.tsx`

**Requirements:**
- Wrap student profile in `ControlPanel` with breadcrumb `التلاميذ / [القسم] / [اسم التلميذ]`.
- Replace existing card layout with `OdooSheet`:
  - Header: Status badge (`نشط` / `محول` / `مشطوب`) and action buttons (`تعديل البيانات`, `طباعة الملف`, `نقل قسم`).
  - Smart Stat Buttons: Linked interviews count (opens interviews filtered by student), jump link to grade matrix, jump link to orientation technical card.
  - Notebook Tabs:
    - Tab 1: `المعلومات العامة والمدنية` (birth date, registration number, guardian contacts).
    - Tab 2: `المسار الدراسي والتسجيلات` (classes history, repetitions, academic stream).
    - Tab 3: `المتابعة النفسية والتربوية` (guidance notes, observations).
- Side `Chatter`: Displays the student's interviews and follow-up activities chronologically, with quick action to book a new interview (`/casework/interviews/new?studentId=...`).

**Verification:**
`pnpm --filter @oriachad/web test src/app/\(app\)/students/`

- [ ] Write failing integration test in `apps/web/src/app/(app)/students/[id]/student-profile.test.tsx` verifying OdooSheet layout, smart stat buttons, and notebook tabs.
- [ ] Run test and confirm failure: `pnpm --filter @oriachad/web test src/app/\(app\)/students/`.
- [ ] Refactor `apps/web/src/app/(app)/students/[id]/page.tsx` to render with `ControlPanel`, `OdooSheet`, and `Chatter`.
- [ ] Run tests and verify all pass: `pnpm --filter @oriachad/web test src/app/\(app\)/students/`.
- [ ] Commit: `git commit -am "feat(web): migrate student profile to OdooSheet and Chatter layout"`

---

### Task 7: Students Collection Migration to Odoo ControlPanel & List/Kanban (`/students`)

**Files:**
- Modify: `apps/web/src/app/(app)/students/page.tsx`
- Create: `apps/web/src/components/students/StudentKanbanCard.tsx`
- Modify: `apps/web/src/app/(app)/students/students.test.tsx`

**Requirements:**
- Replace existing custom filter bar and header with unified `ControlPanel`.
- Implement client-side `ViewSwitcher` toggling between:
  - **List View**: Dense table with sorting, status badges, and selection.
  - **Kanban View**: Visual card grid grouping students with avatar, registration number, class badge, and repeat status tag.
- Search bar with instant filter chips:
  - Filter: *معيدون فقط* (Repeaters).
  - Filter: *حالات خاصة / معفى*.
  - Group By: *حسب القسم* (Class sections).
- Pagination and URL query param synchronization (`?view=kanban&q=...`).

**Verification:**
`pnpm --filter @oriachad/web test src/app/\(app\)/students/students.test.tsx`

- [x] Write failing tests in `apps/web/src/app/(app)/students/students.test.tsx` asserting Kanban view toggle, card rendering, and search facet filtering.
- [x] Run test and confirm failure: `pnpm --filter @oriachad/web test src/app/\(app\)/students/students.test.tsx`.
- [x] Create `StudentKanbanCard.tsx` with clean Odoo squircle card styling.
- [x] Update `apps/web/src/app/(app)/students/page.tsx` to integrate `ControlPanel` and dual List/Kanban rendering.
- [x] Run test and confirm pass: `pnpm --filter @oriachad/web test src/app/\(app\)/students/students.test.tsx`.
- [x] Commit: `git commit -am "feat(web): migrate students collection to ControlPanel with List/Kanban switcher"`

---

### Task 8: Casework Detail & Dashboard Refinement

**Files:**
- Modify: `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/page.tsx`
- Test: `apps/web/src/app/(app)/page.test.tsx`

**Requirements:**
- Update interview detail page (`/casework/interviews/[id]`) to use `OdooSheet` with active **Statusbar chevrons** (`مجدولة` ← `قيد الإجراء` ← `منجزة` ← `ملغاة`).
- Add Smart Stat button linking back to the student profile sheet.
- Update main Dashboard (`/`) to incorporate `ControlPanel` header and Odoo-styled KPI stat widgets with clean elevation.

**Verification:**
`pnpm --filter @oriachad/web test src/app/\(app\)/page.test.tsx`

- [x] Write failing test in `apps/web/src/app/(app)/page.test.tsx` checking for Odoo-style KPI cards and ControlPanel header.
- [x] Run test and confirm failure: `pnpm --filter @oriachad/web test src/app/\(app\)/page.test.tsx`.
- [x] Refactor interview detail page to use `OdooSheet` with chevron stage pipeline.
- [x] Update `apps/web/src/app/(app)/page.tsx` with ControlPanel styling.
- [x] Run full test suite: `pnpm --filter @oriachad/web test`.
- [x] Commit: `git commit -am "feat(web): migrate interview details to OdooSheet chevrons and update dashboard"`
