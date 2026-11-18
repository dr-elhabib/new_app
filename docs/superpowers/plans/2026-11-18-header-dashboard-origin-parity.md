# Dashboard Header Origin Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replicate the origin project (`oriachad`) dashboard header quick-actions toolbar in `newversion`'s top navigation header with full functionality and modern design parity.

**Architecture:** 
1. Build `HeaderQuickActions` component featuring 4 quick-action tools matching origin parity:
   - "البرنامج الأسبوعي" (Weekly program direct link)
   - "للإنجاز هذا الأسبوع" (Due this week badge counter and dropdown popover displaying current week's tasks)
   - "السجلات" (Registers dropdown menu: daily journal, interviews, follow-ups)
   - "مخرجات النشاط" (Activity outputs / cards dropdown menu: student cards, class cards, subject cards, technical cards)
2. Embed `HeaderQuickActions` into `AppShell`'s top header with responsive adaptation for desktop and mobile.
3. Validate behavior with thorough component and integration tests.

**Tech Stack:** Next.js 14 App Router, React, Tailwind CSS, Radix/shadcn UI (`DropdownMenu`, `Popover`, `Button`, `Badge`), Lucide icons, Vitest + React Testing Library.

**Spec:** Origin parity with `oriachad/oriachad-frontend/src/@crema/components/AppLayout/Default/AppHeader.tsx` and `src/@core/components/CurrentTasksDropDwom/index.tsx`.

## Global Constraints

- Must follow existing `newversion` UI patterns (Tailwind CSS, shadcn UI primitives, RTL layout).
- Must use authentic Arabic terminology matching the origin project and `newversion` shared dictionaries.
- Strict TypeScript types (`tsc --noEmit` clean, 0 errors).
- All new components must have comprehensive unit tests in Vitest.

## Review Focus

1. **Active session requirement:** Quick actions toolbar only loads/displays relevant items for users with active sessions.
2. **Empty state handling:** If there are no tasks for the current week, "للإنجاز هذا الأسبوع" handles empty states cleanly without throwing errors.
3. **Correct URL routing:** Links in Registers and Cards dropdowns point to existing `newversion` routes (`/program/week`, `/journal`, `/casework/interviews`, `/casework/follow-ups`, `/students`, `/classes`, `/cards`, etc.).
4. **Keyboard accessibility:** Dropdowns and popovers support keyboard navigation (Tab, Enter, Escape) and proper ARIA labels.
5. **Responsive behavior:** Quick actions don't break header layout on smaller screens; they collapse or hide gracefully on small viewports.

---

### Task 1: Create `HeaderQuickActions` Component and Tests

**Files:**
- Create: `apps/web/src/components/shell/HeaderQuickActions.tsx`
- Create: `apps/web/src/components/shell/header-quick-actions.test.tsx`

**Interfaces:**
- Produces: `<HeaderQuickActions />` component rendering:
  - Weekly program shortcut button (`/program/week`)
  - Due this week popover with task counter badge and task listing
  - Registers dropdown menu (`/journal`, `/casework/interviews`, `/casework/follow-ups`)
  - Activity outputs dropdown menu (`/students`, `/classes`, `/grades`, `/cards`, etc.)
- Consumes: `/api/dashboard/today` endpoint via `apiFetch` (or fallback `/program/week`) for tasks due this week.

- [ ] **Step 1: Write the failing test in `apps/web/src/components/shell/header-quick-actions.test.tsx`**

Test cases:
- Renders 4 primary quick-action controls with accessible titles.
- Clicking "البرنامج الأسبوعي" links to `/program/week`.
- Fetches and displays task count badge for tasks this week.
- Opens "للإنجاز هذا الأسبوع" popover showing task titles and links to `/program/tasks/[id]`.
- Opens "السجلات" dropdown showing links to journal, interviews, and follow-ups.
- Opens "مخرجات النشاط" dropdown showing links to student card, class card, subject card, and technical cards.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web test src/components/shell/header-quick-actions.test.tsx`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `apps/web/src/components/shell/HeaderQuickActions.tsx`**

Implement:
- Quick action buttons with tooltips and Lucide icons: `CalendarDays`, `CalendarCheck`, `FileText`, `CreditCard`.
- Badge showing task count when `tasksThisWeek.length > 0`.
- Dropdown menus using `@/components/ui/dropdown-menu` and popover using `@/components/ui/popover` (or DropdownMenu).
- RTL-friendly alignments (`align="start"` / `align="end"`).

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter web test src/components/shell/header-quick-actions.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/shell/HeaderQuickActions.tsx apps/web/src/components/shell/header-quick-actions.test.tsx
git commit -m "feat(web): add HeaderQuickActions toolbar matching origin parity"
```

---

### Task 2: Integrate `HeaderQuickActions` into `AppShell` and Update Tests

**Files:**
- Modify: `apps/web/src/components/shell/AppShell.tsx`
- Modify: `apps/web/src/components/shell/app-shell.test.tsx`

**Interfaces:**
- Consumes: `HeaderQuickActions` from `@/components/shell/HeaderQuickActions`.
- Produces: Enriched `Header` inside `AppShell` with the quick-actions toolbar placed between the Brand and Search bar.

- [ ] **Step 1: Update `app-shell.test.tsx` with test for quick actions toolbar**

Add test asserting that `HeaderQuickActions` is rendered in the header when an active session exists.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web test src/components/shell/app-shell.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Update `AppShell.tsx` to include `<HeaderQuickActions />`**

Integrate `HeaderQuickActions` inside `Header` in `AppShell.tsx`, with appropriate responsive classes (`hidden sm:flex items-center gap-1`).

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter web test src/components/shell/app-shell.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/shell/AppShell.tsx apps/web/src/components/shell/app-shell.test.tsx
git commit -m "feat(web): integrate quick-actions toolbar into AppShell header"
```

---

### Task 3: Full End-to-End Build and Verification

**Files:**
- Run full typecheck and test suite for `web`.

- [ ] **Step 1: Run typecheck**
Run: `pnpm --filter web build` or `pnpm --filter web exec tsc --noEmit`
Expected: 0 errors.

- [ ] **Step 2: Run all web unit tests**
Run: `pnpm --filter web test`
Expected: All tests pass.
