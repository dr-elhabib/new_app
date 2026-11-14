# Odoo Component System (20+ Components) & Form Upgrades Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a comprehensive suite of 26 Odoo enterprise components (14 inputs/fields, 6 interactive data display primitives, 6 layout/view primitives) and upgrade key student and casework forms with zero backend changes.

**Architecture:** Create typed, accessible, RTL-first component primitives in `apps/web/src/components/odoo/inputs/` built on Tailwind CSS, Radix UI, and Lucide icons. Wire them cleanly into existing forms in-place with zero API or DB schema modifications.

**Tech Stack:** React 18 / Next.js 15, TypeScript, Tailwind CSS, Lucide React, Radix UI, Vitest, Testing Library.

**Spec:** [`docs/superpowers/specs/2026-11-14-odoo-input-library-design.md`](file:///home/dr-elhabib/projects/abk-apps/newversion/docs/superpowers/specs/2026-11-14-odoo-input-library-design.md)

## Global Constraints

- **Scope:** Zero modifications to `apps/api` or database schemas. All changes reside inside `apps/web`.
- **RTL & Arabic:** 100% Arabic copy, native RTL alignment (`html[dir="rtl"]`).
- **Web Interface Guidelines:** No `transition-all` allowed (use `transition-colors`, `transition-transform`, `transition-opacity`).
- **Focus Rings:** All `:focus-visible` states must have visible rings (`ring-2 ring-primary/20` or similar).
- **Accessibility:** WCAG 2.1 AA compliant, semantic ARIA roles (`radiogroup`, `switch`, `listbox`).

## Review Focus

1. **RTL Switch Direction:** `OdooBooleanToggle` must slide left on active in RTL mode without overflowing its track.
2. **Tag Removal Backspace:** `OdooMany2ManyTags` must remove the last tag when pressing `Backspace` on an empty search input.
3. **Priority Keyboard Navigation:** `OdooPriority` must respond to ArrowLeft/ArrowRight to increment/decrement rating.
4. **Combobox Outside Click:** `OdooMany2One` dropdown popover must close when clicking outside or pressing Escape.
5. **Image Uploader Preview:** `OdooImageUploader` must accept image files, emit DataURL, and render an accessible preview.

---

### Task 1: Core Text & Numeric Field Primitives (`OdooInput`, `OdooTextarea`, `OdooMonetary`, `OdooPercentage`)

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooInput.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooTextarea.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooMonetary.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooPercentage.tsx`
- Test: `apps/web/src/components/odoo/inputs/odoo-text-numeric.test.tsx`

**Interfaces:**
- Produces:
  - `OdooInput`: `(props: OdooInputProps) => JSX.Element` (variants: 'standard' | 'inline', clear button, left/right icons)
  - `OdooTextarea`: `(props: OdooTextareaProps) => JSX.Element` (auto-resizing, subtle border)
  - `OdooMonetary`: `(props: OdooMonetaryProps) => JSX.Element` (currency attachment, decimal formatting)
  - `OdooPercentage`: `(props: OdooPercentageProps) => JSX.Element` (0-100% input with mini bar)

- [x] **Step 1: Write the failing tests** in `apps/web/src/components/odoo/inputs/odoo-text-numeric.test.tsx`
  - Test `OdooInput` standard and inline variants, clear action.
  - Test `OdooTextarea` multi-line rendering.
  - Test `OdooMonetary` displaying currency symbol (e.g. `د.ج`).
  - Test `OdooPercentage` parsing numbers up to 100.

- [x] **Step 2: Run test to verify it fails**
  `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-text-numeric.test.tsx`

- [x] **Step 3: Implement components**
  - Implement `OdooInput.tsx`, `OdooTextarea.tsx`, `OdooMonetary.tsx`, `OdooPercentage.tsx`.

- [x] **Step 4: Run test to verify it passes**
  `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-text-numeric.test.tsx`

- [x] **Step 5: Commit**
  `git add apps/web/src/components/odoo/inputs/ && git commit -m "feat(web): implement Odoo text and numeric input primitives"`

---

### Task 2: Toggles, Rating & Color Primitives (`OdooBooleanToggle`, `OdooPriority`, `OdooColorPicker`, `OdooCopyButton`)

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooBooleanToggle.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooPriority.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooColorPicker.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooCopyButton.tsx`
- Test: `apps/web/src/components/odoo/inputs/odoo-interactive.test.tsx`

**Interfaces:**
- Produces:
  - `OdooBooleanToggle`: `(props: { checked: boolean; onChange: (val: boolean) => void; label?: string; disabled?: boolean }) => JSX.Element`
  - `OdooPriority`: `(props: { value: number; maxStars?: number; onChange?: (val: number) => void; readOnly?: boolean }) => JSX.Element`
  - `OdooColorPicker`: `(props: { selectedColor: number; onSelect: (colorIndex: number) => void }) => JSX.Element`
  - `OdooCopyButton`: `(props: { text: string; label?: string }) => JSX.Element`

- [x] **Step 1: Write the failing tests** in `apps/web/src/components/odoo/inputs/odoo-interactive.test.tsx`
  - Test `OdooBooleanToggle` toggle state and keyboard toggle (`Space`).
  - Test `OdooPriority` star clicks and hover highlights.
  - Test `OdooColorPicker` 12 color palette selection.
  - Test `OdooCopyButton` clipboard copy and feedback.

- [x] **Step 2: Run test to verify it fails**
  `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-interactive.test.tsx`

- [x] **Step 3: Implement components**
  - Implement `OdooBooleanToggle.tsx`, `OdooPriority.tsx`, `OdooColorPicker.tsx`, `OdooCopyButton.tsx`.

- [x] **Step 4: Run test to verify it passes**
  `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-interactive.test.tsx`

- [x] **Step 5: Commit**
  `git add apps/web/src/components/odoo/inputs/ && git commit -m "feat(web): implement Odoo interactive toggle, priority, color and copy primitives"`

---

### Task 3: Relational, Selection & Date Primitives (`OdooBadgeSelect`, `OdooRadioGroup`, `OdooMany2ManyTags`, `OdooMany2One`, `OdooDate`, `OdooDateRange`)

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooBadgeSelect.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooRadioGroup.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooMany2ManyTags.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooMany2One.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooDate.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooDateRange.tsx`
- Test: `apps/web/src/components/odoo/inputs/odoo-relational-date.test.tsx`

**Interfaces:**
- Produces:
  - `OdooBadgeSelect`: `(props: { options: Array<{ value: string; label: string }>; value: string; onChange: (val: string) => void }) => JSX.Element`
  - `OdooRadioGroup`: `(props: { options: Array<{ value: string; label: string; description?: string }>; value: string; onChange: (val: string) => void }) => JSX.Element`
  - `OdooMany2ManyTags`: `(props: { tags: TagItem[]; onChange: (tags: TagItem[]) => void; availableTags?: TagItem[]; readOnly?: boolean }) => JSX.Element`
  - `OdooMany2One`: `(props: { value: string | null; onChange: (id: string | null) => void; search: (q: string) => Promise<Array<{ id: string; label: string }>> }) => JSX.Element`
  - `OdooDate`: `(props: { value: string; onChange: (val: string) => void; quickShortcuts?: boolean }) => JSX.Element`
  - `OdooDateRange`: `(props: { startDate: string; endDate: string; onChange: (start: string, end: string) => void }) => JSX.Element`

- [x] **Step 1: Write the failing tests** in `apps/web/src/components/odoo/inputs/odoo-relational-date.test.tsx`
  - Test `OdooBadgeSelect` selecting options.
  - Test `OdooRadioGroup` card selection.
  - Test `OdooMany2ManyTags` tag adding, removing, and color badge styling.
  - Test `OdooMany2One` debounced query and selection.
  - Test `OdooDate` quick helper shortcuts ("اليوم", "غداً").
  - Test `OdooDateRange` interval updates.

- [x] **Step 2: Run test to verify it fails**
  `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-relational-date.test.tsx`

- [x] **Step 3: Implement components**
  - Implement `OdooBadgeSelect.tsx`, `OdooRadioGroup.tsx`, `OdooMany2ManyTags.tsx`, `OdooMany2One.tsx`, `OdooDate.tsx`, `OdooDateRange.tsx`.

- [x] **Step 4: Run test to verify it passes**
  `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-relational-date.test.tsx`

- [x] **Step 5: Commit**
  `git add apps/web/src/components/odoo/inputs/ && git commit -m "feat(web): implement Odoo relational, selection and date primitives"`

---

### Task 4: Media, Visual Progress & Stat Primitives (`OdooImageUploader`, `OdooProgressBar`, `OdooStatButton`, `OdooEmptyState`) and Barrel Export

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooImageUploader.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooProgressBar.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooStatButton.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooEmptyState.tsx`
- Create: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-media-display.test.tsx`

**Interfaces:**
- Produces:
  - `OdooImageUploader`: `(props: { src?: string | null; alt?: string; onChange?: (dataUrl: string) => void; onDelete?: () => void; shape?: 'circle' | 'square' }) => JSX.Element`
  - `OdooProgressBar`: `(props: { value: number; max?: number; label?: string; showPercentage?: boolean }) => JSX.Element`
  - `OdooStatButton`: `(props: { icon: LucideIcon; count: number | string; label: string; onClick?: () => void }) => JSX.Element`
  - `OdooEmptyState`: `(props: { title: string; description?: string; actionLabel?: string; onAction?: () => void }) => JSX.Element`
  - `index.ts`: Barrel exporting all 14 input & display components.

- [x] **Step 1: Write the failing tests** in `apps/web/src/components/odoo/inputs/odoo-media-display.test.tsx`
  - Test `OdooImageUploader` avatar display and hover overlay.
  - Test `OdooProgressBar` width percentage and color threshold.
  - Test `OdooStatButton` stat rendering and click callback.
  - Test `OdooEmptyState` display.

- [x] **Step 2: Run test to verify it fails**
  `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-media-display.test.tsx`

- [x] **Step 3: Implement components and barrel export**
  - Implement `OdooImageUploader.tsx`, `OdooProgressBar.tsx`, `OdooStatButton.tsx`, `OdooEmptyState.tsx`, `index.ts`.

- [x] **Step 4: Run test to verify it passes**
  `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-media-display.test.tsx`

- [x] **Step 5: Commit**
  `git add apps/web/src/components/odoo/inputs/ && git commit -m "feat(web): implement media, progress, stat button primitives and barrel export"`

---

### Task 5: Immediate Form Upgrades (Student Profile, Interviews, Activity Scheduler, Follow-ups)

**Files:**
- Modify: `apps/web/src/app/(app)/students/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`
- Modify: `apps/web/src/components/odoo/ActivitySchedulerDialog.tsx`
- Modify: `apps/web/src/app/(app)/casework/follow-ups/page.tsx`
- Modify: `apps/web/src/components/odoo/activity-scheduler-dialog.test.tsx`
- Test: `apps/web/src/app/(app)/students/[id]/student-detail-inputs.test.tsx`

**Interfaces:**
- Consumes: Primitives from `apps/web/src/components/odoo/inputs/`
- Replaces native inputs across:
  - `students/[id]`: `isOrphan` toggle, `specialNeeds`/`healthNotes` tags, `OdooImageUploader`, `OdooStatButton`
  - `casework/interviews/[id]`: `outcome` badge select, `OdooTextarea` notes
  - `ActivitySchedulerDialog`: `OdooInput`, `OdooBadgeSelect`, `OdooDate`, `OdooPriority`
  - `casework/follow-ups`: `OdooBadgeSelect`, `OdooProgressBar`

- [x] **Step 1: Write integration tests** in `apps/web/src/app/(app)/students/[id]/student-detail-inputs.test.tsx` and update `activity-scheduler-dialog.test.tsx`
  - Assert `OdooBooleanToggle` for orphan status renders and triggers changes.
  - Assert `OdooMany2ManyTags` renders tags for special needs.
  - Assert `ActivitySchedulerDialog` uses `OdooBadgeSelect` and `OdooPriority`.

- [x] **Step 2: Run test to verify failure**
  `pnpm --filter @oriachad/web test src/components/odoo/activity-scheduler-dialog.test.tsx src/app/\(app\)/students/\[id\]/student-detail-inputs.test.tsx`

- [x] **Step 3: Upgrade target pages and dialog**
  - Update `ActivitySchedulerDialog.tsx`.
  - Update `apps/web/src/app/(app)/students/[id]/page.tsx`.
  - Update `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`.
  - Update `apps/web/src/app/(app)/casework/follow-ups/page.tsx`.

- [x] **Step 4: Run test to verify passes**
  `pnpm --filter @oriachad/web test src/components/odoo/activity-scheduler-dialog.test.tsx src/app/\(app\)/students/\[id\]/student-detail-inputs.test.tsx`

- [x] **Step 5: Commit**
  `git add apps/web/src/ && git commit -m "feat(web): upgrade student profile, interviews, activity scheduler and follow-ups with Odoo inputs"`

---

### Task 6: Full Verification (Typecheck, Lint, Full Test Suite)

**Files:**
- Test all components and integration pages

- [x] **Step 1: Run typecheck**
  `pnpm --filter @oriachad/web typecheck` (must exit 0 with 0 errors).

- [x] **Step 2: Run linter**
  `pnpm --filter @oriachad/web lint` (must exit 0 with 0 errors).

- [x] **Step 3: Run full web test suite**
  `pnpm --filter @oriachad/web test` (all tests passing).

- [x] **Step 4: Commit verification**
  `git add . && git commit -m "chore(web): complete verification for Odoo 20+ component system and form upgrades"`
