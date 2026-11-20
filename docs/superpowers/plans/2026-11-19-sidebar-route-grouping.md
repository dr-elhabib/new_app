# Sidebar Route Grouping Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Group sidebar routes using origin project group names ("تسجيل بيانات", "المتابعة والإرشاد", etc.) and make sections interactive and collapsible.

**Architecture:** Update shared menu configuration labels to match the origin `oriachad` project structure. Enhance `Sidebar.tsx` and `SlimSidebar.tsx` to group menu items into interactive collapsible sections with active-route auto-expansion and accessible ARIA attributes.

**Tech Stack:** React 19, Next.js 15 (App Router), TypeScript, Tailwind CSS, Lucide icons, Vitest, React Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-19-sidebar-route-grouping-design.md`

## Global Constraints

- Preserve all existing routes, roles, and school type mappings in `@oriachad/shared`.
- Maintain RTL-first layout and styling.
- Comply with Web Interface Guidelines (keyboard accessibility, `aria-expanded`, focus rings, `transition-colors` without `transition-all`).
- Keep all unit tests passing.

## Review Focus

- Route auto-expansion: When navigating to `/students/123`, the "تسجيل بيانات" group must auto-expand even if collapsed initially.
- Top-level item treatment: "الرئيسية" (`main`) should render as a direct top-level link rather than an empty or redundant collapsible group.
- Collapsed rail mode (`w-16` in `SlimSidebar`): Group dividers must separate distinct clusters without breaking icon alignment or tooltips.
- Clickable toggle accessibility: Collapsible headers must be buttons with `aria-expanded` and `aria-controls`.
- Available vs. soon badge: Unavailable items must still render with the "قريبًا" badge inside their collapsible parent.

---

### Task 1: Update Group Labels and Tests in `@oriachad/shared`

**Files:**
- Modify: `packages/shared/src/menu.ts:5-13`
- Test: `packages/shared/src/menu.test.ts`

**Interfaces:**
- Produces: `MENU_GROUP_LABELS` with updated Arabic names matching origin project (`school: 'تسجيل بيانات'`, `casework: 'المتابعة والإرشاد'`, `support: 'الدعم والمساعدة'`).

- [ ] **Step 1: Write the failing test**

Update `packages/shared/src/menu.test.ts` to assert that `MENU_GROUP_LABELS.school` is `'تسجيل بيانات'`, `MENU_GROUP_LABELS.casework` is `'المتابعة والإرشاد'`, and groups in `groupMenu()` use the updated labels.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test src/menu.test.ts`
Expected: FAIL due to mismatched label string `'بيانات المدرسة'` vs `'تسجيل بيانات'`.

- [ ] **Step 3: Update `MENU_GROUP_LABELS` in `packages/shared/src/menu.ts`**

Update `MENU_GROUP_LABELS`:
```ts
export const MENU_GROUP_LABELS: Record<MenuGroup, string> = {
  main: 'الرئيسية',
  school: 'تسجيل بيانات',
  planning: 'التخطيط والمتابعة',
  casework: 'المتابعة والإرشاد',
  admin: 'الإدارة',
  support: 'الدعم والمساعدة',
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter @oriachad/shared test src/menu.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/menu.ts packages/shared/src/menu.test.ts
git commit -m "feat(shared): align menu group labels with origin project terminology"
```

---

### Task 2: Implement Collapsible Groups in `Sidebar.tsx` and Update Tests

**Files:**
- Modify: `apps/web/src/components/shell/sidebar.tsx`
- Test: `apps/web/src/components/shell/sidebar.test.tsx`

**Interfaces:**
- Consumes: `groupMenu`, `MenuItem` from `@oriachad/shared`.
- Produces: `Sidebar({ items, onNavigate }: { items: MenuItem[]; onNavigate?: () => void })` with collapsible accordions per group, auto-expanding the active group, and rendering `main` directly.

- [ ] **Step 1: Write the failing test in `sidebar.test.tsx`**

Add tests for:
1. Renders group headers as collapsible buttons with `aria-expanded`.
2. Groups auto-expand when a child route is active.
3. Clicking a group header toggles collapse/expand of that group.
4. Top-level item (`main` / `الرئيسية`) renders directly as a link without an accordion header.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web test src/components/shell/sidebar.test.tsx`
Expected: FAIL on new collapsible interaction expectations.

- [ ] **Step 3: Implement collapsible accordions in `apps/web/src/components/shell/sidebar.tsx`**

- State: `const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})`.
- Effect: Auto-open any group that contains an item with `isActive(pathname, item.href)`.
- Render:
  - If `section.group === 'main'`, render its items directly as top-level navigation links.
  - For other sections, render a toggle button `<button type="button" aria-expanded={isOpen} ...>` displaying `section.labelAr` and a chevron icon (`ChevronDown` / `ChevronLeft`).
  - When `isOpen` is true, render the item list `<ul id={sectionId}>...</ul>`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter web test src/components/shell/sidebar.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/shell/sidebar.tsx apps/web/src/components/shell/sidebar.test.tsx
git commit -m "feat(web): add collapsible group navigation to Sidebar"
```

---

### Task 3: Support Grouping in `SlimSidebar.tsx` and Update Tests

**Files:**
- Modify: `apps/web/src/components/shell/SlimSidebar.tsx`
- Test: `apps/web/src/components/shell/slim-sidebar.test.tsx`

**Interfaces:**
- Consumes: `groupMenu`, `MenuItem` from `@oriachad/shared`.
- Produces: `SlimSidebar({ items, onNavigate, className }: ...)` supporting grouped collapsible sections in expanded mode and section dividers in collapsed rail mode.

- [ ] **Step 1: Write the failing test in `slim-sidebar.test.tsx`**

Add tests in `apps/web/src/components/shell/slim-sidebar.test.tsx`:
1. When collapsed (`w-16`), renders section separators between distinct groups.
2. When expanded (`w-56`), renders group headers with expand/collapse capability.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter web test src/components/shell/slim-sidebar.test.tsx`
Expected: FAIL on new grouping tests.

- [ ] **Step 3: Implement grouped navigation in `apps/web/src/components/shell/SlimSidebar.tsx`**

- Group items using `groupMenu(items)`.
- When `expanded`:
  - Show section headers with toggle buttons for each group.
  - Automatically expand active section.
  - Keep `main` links clean at top.
- When collapsed (`!expanded`):
  - Render icon buttons centered.
  - Insert subtle divider `<hr className="my-1.5 w-8 border-border/60" />` between non-empty sections.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter web test src/components/shell/slim-sidebar.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/shell/SlimSidebar.tsx apps/web/src/components/shell/slim-sidebar.test.tsx
git commit -m "feat(web): add section grouping and dividers to SlimSidebar"
```

---

### Task 4: Full Integration Verification

**Files:**
- None modified directly (verification task).

- [ ] **Step 1: Run shared test suite**

Run: `pnpm --filter @oriachad/shared test`
Expected: ALL PASS

- [ ] **Step 2: Run shell unit test suite**

Run: `pnpm --filter web test src/components/shell/`
Expected: ALL PASS

- [ ] **Step 3: Verify TypeScript compilation**

Run: `pnpm turbo build --filter=@oriachad/shared --filter=web` (or `pnpm tsc --noEmit`)
Expected: No type errors.
