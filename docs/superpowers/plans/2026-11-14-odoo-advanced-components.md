# Advanced Odoo Components Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement four high-impact Odoo 17/18 enterprise components: `Ctrl+K` Omni-Search Command Palette, `OdooRibbon` document corner status banners, Chatter Activity Scheduler popover, and multi-stage `KanbanPipeline` for Casework follow-ups.

**Architecture:** Extend the existing Oriachad web shell and Odoo primitive suite (`apps/web/src/components/odoo/`). Build an accessible `CommandPalette` modal powered by `@radix-ui/react-dialog` with debounced student search and navigation commands; build an angular `OdooRibbon` with pure CSS clipping; build an interactive `ActivitySchedulerDialog` popover in Chatter; and create a multi-stage `KanbanPipeline` board integrated with `ControlPanel` in `/casework/follow-ups`.

**Tech Stack:** Next.js 15 (App Router), React 19, Tailwind CSS, `@radix-ui/react-dialog`, Lucide React, Vitest, `@testing-library/react`.

**Spec:** `docs/superpowers/specs/2026-11-14-odoo-advanced-components-design.md`

## Global Constraints

- Pure RTL directionality first (`html[dir="rtl"]`).
- Zero backend API or database schema changes (`apps/api` untouched).
- Full WCAG 2.1 AA accessibility: visible `:focus-visible` rings paired with any `outline-none`, polite ARIA live announcements, keyboard navigation.
- No `transition-all` in Tailwind class strings (use `transition-colors`, `transition-opacity`, or `transition-transform` per Web Interface Guidelines).
- No unlocalized dates (`toLocaleDateString` / `toLocaleString` must have explicit locale).

## Review Focus

1. **Keyboard navigation trap in `CommandPalette`:** Users should be able to navigate up and down using arrow keys, execute with `Enter`, and exit with `Escape` without focus getting stuck.
2. **Debounced student search in `CommandPalette`:** Rapid typing must not flood the network or cause race conditions; empty query should immediately restore navigation options.
3. **Responsive diagonal styling of `OdooRibbon`:** Corner ribbon must position correctly in RTL (top-start corner) without overflowing or causing horizontal layout shifts.
4. **Chatter activity scheduling persistence & rendering:** Submitting the `ActivitySchedulerDialog` must immediately append an activity item with badge in the Chatter timeline without requiring page refresh.
5. **Stage transitions in `KanbanPipeline`:** Advancing or rolling back follow-up cards between pipeline columns must update counts and optimistic UI state cleanly.

---

### Task 1: Corner Ribbon (`OdooRibbon`) Primitive & `OdooSheet` Integration

**Files:**
- Create: `apps/web/src/components/odoo/OdooRibbon.tsx`
- Create: `apps/web/src/components/odoo/odoo-ribbon.test.tsx`
- Modify: `apps/web/src/components/odoo/OdooSheet.tsx`
- Modify: `apps/web/src/app/(app)/students/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`

**Requirements:**
- Build `OdooRibbon` presenting a diagonal 45° banner in the corner of `OdooSheet`.
- Color variants:
  - `danger`: Red banner (for `مشطوب` / `ملغاة`).
  - `warning`: Amber banner (for `معيد` / `حالة خاصة`).
  - `info`: Blue banner (for `محول`).
  - `success`: Emerald banner (for `تم الحل`).
- Integrate into `OdooSheet` via an optional `ribbon?: { text: string; variant?: 'danger' | 'warning' | 'info' | 'success' }` prop.
- Wire up `StudentDetailPage` to display ribbon when `student.status === 'REMOVED'`, `student.status === 'TRANSFERRED'`, or `student.repeating === true`.
- Wire up `InterviewDetailPage` to display ribbon when `interview.status === 'CANCELLED'`.

**Verification:**
`pnpm --filter @oriachad/web test src/components/odoo/odoo-ribbon.test.tsx`

- [ ] Write failing test in `apps/web/src/components/odoo/odoo-ribbon.test.tsx` checking ribbon rendering and variants.
- [ ] Run test and confirm failure: `pnpm --filter @oriachad/web test src/components/odoo/odoo-ribbon.test.tsx`.
- [ ] Create `OdooRibbon.tsx` with pure CSS angular styling.
- [ ] Update `OdooSheet.tsx` to support the `ribbon` prop.
- [ ] Update `apps/web/src/app/(app)/students/[id]/page.tsx` and `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx` to pass the appropriate ribbon.
- [ ] Run test and confirm pass: `pnpm --filter @oriachad/web test src/components/odoo/odoo-ribbon.test.tsx`.
- [ ] Commit: `git commit -am "feat(web): add OdooRibbon corner status banner to OdooSheet"`

---

### Task 2: Chatter Activity Scheduler Popover (`ActivitySchedulerDialog`)

**Files:**
- Create: `apps/web/src/components/odoo/ActivitySchedulerDialog.tsx`
- Create: `apps/web/src/components/odoo/activity-scheduler-dialog.test.tsx`
- Modify: `apps/web/src/components/odoo/Chatter.tsx`
- Modify: `apps/web/src/app/(app)/students/[id]/page.tsx`

**Requirements:**
- Build `ActivitySchedulerDialog` with Radix Dialog:
  - Activity Type selector: `مقابلة فردية` (default), `استدعاء ولي أمر`, `جلسة توجيه`, `متابعة نفسية`.
  - Due Date input (defaulting to tomorrow / next day).
  - Objective / Note text area.
  - Cancel & Schedule action buttons.
- In `Chatter.tsx`, clicking `onScheduleActivity` launches the dialog (or uses built-in open state if `onScheduleActivity` is not externally overridden).
- When submitted, invokes `onAddActivity` callback or appends activity with type `'activity'` into timeline.

**Verification:**
`pnpm --filter @oriachad/web test src/components/odoo/activity-scheduler-dialog.test.tsx`

- [ ] Write failing test in `apps/web/src/components/odoo/activity-scheduler-dialog.test.tsx` checking dialog open, form fields, and submit callback.
- [ ] Run test and confirm failure: `pnpm --filter @oriachad/web test src/components/odoo/activity-scheduler-dialog.test.tsx`.
- [ ] Implement `ActivitySchedulerDialog.tsx`.
- [ ] Update `Chatter.tsx` to integrate the dialog and display scheduled activities with distinct badge icons.
- [ ] Run test and confirm pass: `pnpm --filter @oriachad/web test src/components/odoo/activity-scheduler-dialog.test.tsx src/components/odoo/chatter.test.tsx`.
- [ ] Commit: `git commit -am "feat(web): build ActivitySchedulerDialog and integrate with Chatter"`

---

### Task 3: Command Palette (`Ctrl+K` Omni-Search)

**Files:**
- Create: `apps/web/src/components/odoo/CommandPalette.tsx`
- Create: `apps/web/src/components/odoo/command-palette.test.tsx`
- Modify: `apps/web/src/components/shell/AppShell.tsx`

**Requirements:**
- Global keyboard listener for `Ctrl+K` and `Cmd+K`.
- Visible search button pill in `AppShell` header with `Ctrl K` keyboard badge.
- Search sections:
  - **التنقل السريع (Navigation):** Quick links to `/`, `/students`, `/casework/interviews`, `/casework/follow-ups`, `/classes`, `/professors`, `/program/year`.
  - **التلاميذ (Students):** Debounced fetch to `/students?q=...`, listing student name, class code, and matricule.
  - **الإجراءات (Quick Actions):** Shortcuts for `جدولة مقابلة جديدة`, `تصدير القوائم`.
- Arrow key up/down navigation, `Enter` to navigate/select, `Escape` to dismiss.
- Polite live region announcement for search count.

**Verification:**
`pnpm --filter @oriachad/web test src/components/odoo/command-palette.test.tsx`

- [ ] Write failing test in `apps/web/src/components/odoo/command-palette.test.tsx` asserting open via shortcut, navigation links, and student query.
- [ ] Run test and confirm failure: `pnpm --filter @oriachad/web test src/components/odoo/command-palette.test.tsx`.
- [ ] Implement `CommandPalette.tsx` using Radix Dialog and accessible listbox.
- [ ] Mount `CommandPalette` in `AppShell.tsx` and add header shortcut pill.
- [ ] Run test and confirm pass: `pnpm --filter @oriachad/web test src/components/odoo/command-palette.test.tsx`.
- [ ] Commit: `git commit -am "feat(web): implement Ctrl+K CommandPalette omni-search in AppShell"`

---

### Task 4: Multi-Stage Kanban Pipeline (`KanbanPipeline`) for Casework Follow-ups

**Files:**
- Create: `apps/web/src/components/odoo/KanbanPipeline.tsx`
- Create: `apps/web/src/components/odoo/kanban-pipeline.test.tsx`
- Modify: `apps/web/src/app/(app)/casework/follow-ups/page.tsx`
- Create: `apps/web/src/app/(app)/casework/follow-ups/follow-ups.test.tsx`

**Requirements:**
- Build `KanbanPipeline` with columns representing workflow stages:
  - Stage 1: `مفتوحة / جديدة` (Open)
  - Stage 2: `قيد التدخل والمتابعة` (In Progress / Stale)
  - Stage 3: `مكتملة ومحالة` (Resolved / Closed)
- Each column shows:
  - Header with stage name, colored dot indicator, and count badge.
  - Scrollable cards with title, student name, stale warning tag, last activity date, and stage advancement buttons.
- Update `apps/web/src/app/(app)/casework/follow-ups/page.tsx`:
  - Add `ControlPanel` with breadcrumbs and `ViewSwitcher` (`list` vs `kanban`).
  - Render traditional table list in `list` view and `KanbanPipeline` in `kanban` view.

**Verification:**
`pnpm --filter @oriachad/web test src/components/odoo/kanban-pipeline.test.tsx src/app/\(app\)/casework/follow-ups/follow-ups.test.tsx`

- [ ] Write failing tests for `KanbanPipeline` and `follow-ups.test.tsx`.
- [ ] Run test and confirm failure.
- [ ] Implement `KanbanPipeline.tsx`.
- [ ] Refactor `/casework/follow-ups/page.tsx` to support ControlPanel and dual List/Kanban pipeline rendering.
- [ ] Run test and confirm pass: `pnpm --filter @oriachad/web test src/components/odoo/kanban-pipeline.test.tsx src/app/\(app\)/casework/follow-ups/follow-ups.test.tsx`.
- [ ] Commit: `git commit -am "feat(web): implement KanbanPipeline multi-stage board for casework follow-ups"`

---

### Task 5: Full Suite Verification & Guidelines Audit

**Requirements:**
- Run full Vitest suite across `@oriachad/web`.
- Run `pnpm --filter @oriachad/web typecheck`.
- Run `pnpm --filter @oriachad/web lint`.
- Verify Web Interface Guidelines test (`src/lib/web-interface-guidelines.test.ts`) passes with 0 violations.

**Verification:**
`pnpm --filter @oriachad/web test && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint`

- [ ] Run full test suite and confirm all tests pass.
- [ ] Run typecheck and confirm 0 errors.
- [ ] Run linter and confirm 0 errors.
- [ ] Commit: `git commit -am "chore(web): verify all tests and guidelines gates for advanced Odoo components"`
