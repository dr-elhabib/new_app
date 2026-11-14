# Odoo Component Library Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the 29 remaining Odoo enterprise components across fields, layout, complex widgets, and enterprise views, completing the full 55-component Odoo enterprise suite for `@oriachad/web`.

**Architecture:** Build typed, accessible, RTL-first component primitives in `apps/web/src/components/odoo/{inputs,layout,widgets,views,workflow}/` utilizing Tailwind CSS, Radix UI, Lucide icons, and native web APIs (Canvas, contenteditable). Co-locate test files per tier and export cleanly through sub-directory and root umbrella barrels.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS 3, Radix UI primitives, Lucide React, Vitest, Testing Library.

**Spec:** [`docs/superpowers/specs/2026-11-14-odoo-component-library-completion-design.md`](file:///home/dr-elhabib/projects/abk-apps/newversion/docs/superpowers/specs/2026-11-14-odoo-component-library-completion-design.md)

## Global Constraints

- **Scope:** Zero backend modifications; all changes reside strictly within `apps/web`.
- **Directionality:** Pure RTL (`html[dir="rtl"]`) using logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`).
- **Web Interface Guidelines:** No `transition-all`; use `transition-colors`, `transition-transform`, or `transition-opacity`.
- **Focus Rings:** Visible focus ring on every interactive control (`focus-visible:ring-2 focus-visible:ring-ring`).
- **Dependency footprint:** Zero new heavy npm dependencies; native HTML5 canvas for `OdooSignature`, native `contenteditable` for `OdooHtml`.
- **Quality Gate:** `pnpm --filter @oriachad/web typecheck` exits 0 with 0 errors after every task.
- **Quality Gate:** `pnpm --filter @oriachad/web test` passes 100% after every task.

## Review Focus

1. **`OdooOne2ManyList` cell editing & row identity:** Clicking a cell enters edit mode without desynchronizing sibling rows; deleting or adding rows preserves stable row `id`s.
2. **`OdooFloat` & `OdooInteger` locale parsing:** Typing localized numbers with comma or dot decimals parses correctly without emitting `NaN`.
3. **`OdooSignature` canvas rendering in RTL:** Drawing coordinates map accurately to mouse/touch positions without horizontal offset in RTL mode.
4. **`OdooCalendarView` week columns:** Displays Saturday-to-Friday week order with localized event badges and time slots.
5. **`OdooPivotTable` aggregate totals:** Dynamically computes correct row and column sums across all multi-dimensional cells.

---

## Batch 1: Extended Inputs & Layout (Tasks 1–5)

### Task 1: OdooStatusbar Primitive

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooStatusbar.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Create: `apps/web/src/components/odoo/inputs/odoo-statusbar.test.tsx`

**Interfaces:**
- Consumes: `cn()` from `@/lib/utils`
- Produces: `OdooStatusbar(props: OdooStatusbarProps)` where `OdooStatusbarProps = { stages: Array<{ value: string; label: string; fold?: boolean }>; currentValue: string; onChange?: (val: string) => void; readOnly?: boolean; className?: string }`

- [x] **Step 1: Write failing tests for OdooStatusbar**
  Create `apps/web/src/components/odoo/inputs/odoo-statusbar.test.tsx`:
  - Test active stage gets `aria-current="step"`.
  - Test clicking an inactive stage calls `onChange(stageValue)`.
  - Test clicking in `readOnly` mode does not trigger `onChange`.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-statusbar.test.tsx`
  Expected: FAIL (module not found)

- [x] **Step 3: Implement `OdooStatusbar` in `OdooStatusbar.tsx`**
  Horizontal pipeline of stages using chevron shapes or pill buttons. Active/completed stages get primary styles, upcoming stages get muted border styles.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/inputs/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-statusbar.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS, 0 errors

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/inputs/OdooStatusbar.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-statusbar.test.tsx && git commit -m "feat(web): add OdooStatusbar stage pipeline component"`

---

### Task 2: OdooInteger & OdooFloat Numeric Inputs

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooInteger.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooFloat.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Create: `apps/web/src/components/odoo/inputs/odoo-number-inputs.test.tsx`

**Interfaces:**
- Produces:
  - `OdooInteger(props: OdooIntegerProps)` with `value?: number | null; onChange?: (val: number | null) => void; min?: number; max?: number; step?: number; placeholder?: string; readOnly?: boolean; disabled?: boolean; className?: string`
  - `OdooFloat(props: OdooFloatProps)` with `value?: number | null; onChange?: (val: number | null) => void; precision?: number; min?: number; max?: number; step?: number; placeholder?: string; readOnly?: boolean; disabled?: boolean; className?: string`

- [x] **Step 1: Write failing tests in `odoo-number-inputs.test.tsx`**
  - Test `OdooInteger` parses whole integers, strips non-numeric characters, and emits `null` on clear.
  - Test `OdooFloat` parses numbers with comma `,` or period `.`, formats with fixed precision on blur, and respects min/max.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-number-inputs.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooInteger` and `OdooFloat`**
  Add forwardRef text inputs formatting with `Intl.NumberFormat` on blur and parsing numeric strings on change.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/inputs/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-number-inputs.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/inputs/OdooInteger.tsx apps/web/src/components/odoo/inputs/OdooFloat.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-number-inputs.test.tsx && git commit -m "feat(web): add OdooInteger and OdooFloat numeric input primitives"`

---

### Task 3: OdooPhone, OdooEmail, and OdooUrl Action Inputs

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooPhone.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooEmail.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooUrl.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Create: `apps/web/src/components/odoo/inputs/odoo-action-inputs.test.tsx`

**Interfaces:**
- Produces:
  - `OdooPhone(props: OdooPhoneProps)` with `value: string; onChange?: (val: string) => void; onCall?: () => void; readOnly?: boolean; disabled?: boolean; className?: string`
  - `OdooEmail(props: OdooEmailProps)` with `value: string; onChange?: (val: string) => void; onSendEmail?: () => void; readOnly?: boolean; disabled?: boolean; className?: string`
  - `OdooUrl(props: OdooUrlProps)` with `value: string; onChange?: (val: string) => void; readOnly?: boolean; disabled?: boolean; className?: string`

- [x] **Step 1: Write failing tests in `odoo-action-inputs.test.tsx`**
  - Test `OdooPhone` renders LTR phone input with Phone icon and actionable call button linking to `tel:`.
  - Test `OdooEmail` renders with Mail icon and `mailto:` action.
  - Test `OdooUrl` renders with ExternalLink icon and opens link when clicked.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-action-inputs.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooPhone`, `OdooEmail`, and `OdooUrl`**
  Combine input with trailing action icon buttons that trigger native anchors (`tel:`, `mailto:`, `https://`).

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/inputs/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-action-inputs.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/inputs/OdooPhone.tsx apps/web/src/components/odoo/inputs/OdooEmail.tsx apps/web/src/components/odoo/inputs/OdooUrl.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-action-inputs.test.tsx && git commit -m "feat(web): add OdooPhone, OdooEmail, and OdooUrl action inputs"`

---

### Task 4: OdooSelection Dropdown

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooSelection.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Create: `apps/web/src/components/odoo/inputs/odoo-selection.test.tsx`

**Interfaces:**
- Produces: `OdooSelection(props: OdooSelectionProps)` with `value?: string; onChange?: (val: string) => void; options: Array<{ value: string; label: string }>; placeholder?: string; readOnly?: boolean; disabled?: boolean; className?: string`

- [x] **Step 1: Write failing tests in `odoo-selection.test.tsx`**
  - Test renders select with options and default placeholder.
  - Test selecting an option fires `onChange(value)`.
  - Test read-only mode renders text badge instead of interactive select.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-selection.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooSelection`**
  Styled dropdown select using native `<select>` wrapped in custom styling with ChevronDown icon.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/inputs/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-selection.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/inputs/OdooSelection.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-selection.test.tsx && git commit -m "feat(web): add OdooSelection dropdown component"`

---

### Task 5: Layout Containers (`OdooGroup`, `OdooSeparator`, `OdooButtonBox`)

**Files:**
- Create: `apps/web/src/components/odoo/layout/OdooGroup.tsx`
- Create: `apps/web/src/components/odoo/layout/OdooSeparator.tsx`
- Create: `apps/web/src/components/odoo/layout/OdooButtonBox.tsx`
- Create: `apps/web/src/components/odoo/layout/index.ts`
- Create: `apps/web/src/components/odoo/layout/odoo-layout-core.test.tsx`

**Interfaces:**
- Produces:
  - `OdooGroup(props: { title?: string; colSpan?: 1 | 2; children: React.ReactNode; className?: string })`
  - `OdooSeparator(props: { label?: string; className?: string })`
  - `OdooButtonBox(props: { children: React.ReactNode; maxVisible?: number; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-layout-core.test.tsx`**
  - Test `OdooGroup` renders title and responsive 2-column grid.
  - Test `OdooSeparator` renders horizontal divider line and label.
  - Test `OdooButtonBox` renders flex container grouping children.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/layout/odoo-layout-core.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooGroup`, `OdooSeparator`, and `OdooButtonBox`**
  Build semantic layout primitives with Tailwind grid and flex classes.

- [x] **Step 4: Create barrel export in `apps/web/src/components/odoo/layout/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/layout/odoo-layout-core.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/layout/OdooGroup.tsx apps/web/src/components/odoo/layout/OdooSeparator.tsx apps/web/src/components/odoo/layout/OdooButtonBox.tsx apps/web/src/components/odoo/layout/index.ts apps/web/src/components/odoo/layout/odoo-layout-core.test.tsx && git commit -m "feat(web): add OdooGroup, OdooSeparator, and OdooButtonBox layout primitives"`

---

## Batch 2: Containers, Metadata & Relational Fields (Tasks 6–10)

### Task 6: OdooNotebook Tabbed Container

**Files:**
- Create: `apps/web/src/components/odoo/layout/OdooNotebook.tsx`
- Modify: `apps/web/src/components/odoo/layout/index.ts`
- Create: `apps/web/src/components/odoo/layout/odoo-notebook.test.tsx`

**Interfaces:**
- Produces: `OdooNotebook(props: { tabs: Array<{ id: string; label: string; content: React.ReactNode; badge?: string | number; disabled?: boolean }>; defaultTab?: string; onChange?: (tabId: string) => void; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-notebook.test.tsx`**
  - Test renders tabs and active tab panel.
  - Test switching tabs reveals new panel content and triggers `onChange`.
  - Test disabled tabs cannot be activated.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/layout/odoo-notebook.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooNotebook`**
  Build standalone tabbed container matching `OdooSheet` tab styling with ARIA `tablist`/`tab`/`tabpanel` roles.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/layout/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/layout/odoo-notebook.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/layout/OdooNotebook.tsx apps/web/src/components/odoo/layout/index.ts apps/web/src/components/odoo/layout/odoo-notebook.test.tsx && git commit -m "feat(web): add OdooNotebook tabbed container"`

---

### Task 7: OdooSettingsPage Container

**Files:**
- Create: `apps/web/src/components/odoo/layout/OdooSettingsPage.tsx`
- Modify: `apps/web/src/components/odoo/layout/index.ts`
- Create: `apps/web/src/components/odoo/layout/odoo-settings-page.test.tsx`

**Interfaces:**
- Produces: `OdooSettingsPage(props: { sections: Array<{ id: string; title: string; icon?: React.ReactNode; content: React.ReactNode }>; searchable?: boolean; onSearchChange?: (q: string) => void; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-settings-page.test.tsx`**
  - Test renders navigation rail and sections.
  - Test search input filters visible sections by title.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/layout/odoo-settings-page.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooSettingsPage`**
  Two-column settings layout with sticky search header and quick category jump links.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/layout/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/layout/odoo-settings-page.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/layout/OdooSettingsPage.tsx apps/web/src/components/odoo/layout/index.ts apps/web/src/components/odoo/layout/odoo-settings-page.test.tsx && git commit -m "feat(web): add OdooSettingsPage layout container"`

---

### Task 8: OdooAvatar & OdooBreadcrumb

**Files:**
- Create: `apps/web/src/components/odoo/widgets/OdooAvatar.tsx`
- Create: `apps/web/src/components/odoo/layout/OdooBreadcrumb.tsx`
- Create: `apps/web/src/components/odoo/widgets/index.ts`
- Modify: `apps/web/src/components/odoo/layout/index.ts`
- Create: `apps/web/src/components/odoo/widgets/odoo-avatar.test.tsx`
- Create: `apps/web/src/components/odoo/layout/odoo-breadcrumb.test.tsx`

**Interfaces:**
- Produces:
  - `OdooAvatar(props: { src?: string | null; name: string; size?: 'sm' | 'md' | 'lg' | 'xl'; status?: 'online' | 'offline' | 'busy' | 'away'; className?: string })`
  - `OdooBreadcrumb(props: { items: Array<{ label: string; href?: string; active?: boolean }>; className?: string })`

- [x] **Step 1: Write failing tests**
  - Test `OdooAvatar` renders image or Arabic initials fallback, plus presence dot.
  - Test `OdooBreadcrumb` renders breadcrumb items with RTL chevron separators.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-avatar.test.tsx src/components/odoo/layout/odoo-breadcrumb.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooAvatar` and `OdooBreadcrumb`**

- [x] **Step 4: Re-export in `widgets/index.ts` and `layout/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-avatar.test.tsx src/components/odoo/layout/odoo-breadcrumb.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/widgets/OdooAvatar.tsx apps/web/src/components/odoo/layout/OdooBreadcrumb.tsx apps/web/src/components/odoo/widgets/index.ts apps/web/src/components/odoo/layout/index.ts apps/web/src/components/odoo/widgets/odoo-avatar.test.tsx apps/web/src/components/odoo/layout/odoo-breadcrumb.test.tsx && git commit -m "feat(web): add OdooAvatar and OdooBreadcrumb primitives"`

---

### Task 9: OdooMany2ManyCheckboxes

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooMany2ManyCheckboxes.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Create: `apps/web/src/components/odoo/inputs/odoo-m2m-checkboxes.test.tsx`

**Interfaces:**
- Produces: `OdooMany2ManyCheckboxes(props: { options: Array<{ value: string; label: string; description?: string }>; selectedValues: string[]; onChange: (values: string[]) => void; disabled?: boolean; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-m2m-checkboxes.test.tsx`**
  - Test renders list of checkboxes with labels.
  - Test checking an item adds to `selectedValues`.
  - Test unchecking removes item from `selectedValues`.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-m2m-checkboxes.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooMany2ManyCheckboxes`**

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/inputs/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-m2m-checkboxes.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/inputs/OdooMany2ManyCheckboxes.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-m2m-checkboxes.test.tsx && git commit -m "feat(web): add OdooMany2ManyCheckboxes component"`

---

### Task 10: OdooBinaryFile & OdooTimePicker

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooBinaryFile.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooTimePicker.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Create: `apps/web/src/components/odoo/inputs/odoo-file-time.test.tsx`

**Interfaces:**
- Produces:
  - `OdooBinaryFile(props: { filename?: string; sizeBytes?: number; onUpload?: (file: File) => void; onDownload?: () => void; onClear?: () => void; accept?: string; disabled?: boolean; className?: string })`
  - `OdooTimePicker(props: { value?: string; onChange?: (time: string) => void; stepMinutes?: number; disabled?: boolean; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-file-time.test.tsx`**
  - Test `OdooBinaryFile` displays filename/size, download button, and upload drop trigger.
  - Test `OdooTimePicker` accepts time string, formats in Arabic locale, and emits changes.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-file-time.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooBinaryFile` and `OdooTimePicker`**

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/inputs/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/inputs/odoo-file-time.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/inputs/OdooBinaryFile.tsx apps/web/src/components/odoo/inputs/OdooTimePicker.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-file-time.test.tsx && git commit -m "feat(web): add OdooBinaryFile and OdooTimePicker components"`

---

## Batch 3: Complex Interactive Primitives (Tasks 11–15)

### Task 11: OdooOne2ManyList & OdooHandle

**Files:**
- Create: `apps/web/src/components/odoo/widgets/OdooOne2ManyList.tsx`
- Create: `apps/web/src/components/odoo/widgets/OdooHandle.tsx`
- Modify: `apps/web/src/components/odoo/widgets/index.ts`
- Create: `apps/web/src/components/odoo/widgets/odoo-one2many.test.tsx`

**Interfaces:**
- Produces:
  - `OdooHandle(props: { onDragStart?: () => void; onDragEnd?: () => void; onMoveUp?: () => void; onMoveDown?: () => void; disabled?: boolean; className?: string })`
  - `OdooOne2ManyList(props: { columns: Array<{ key: string; label: string; type?: 'text' | 'number' | 'select' | 'boolean' | 'date'; options?: Array<{ value: string; label: string }>; width?: string }>; rows: Array<Record<string, any> & { id: string }>; onChange: (rows: Array<Record<string, any> & { id: string }>) => void; onAdd?: () => Record<string, any> & { id: string }; readOnly?: boolean; addLabel?: string; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-one2many.test.tsx`**
  - Test renders rows and adds a new line on "إضافة سطر" button click.
  - Test inline cell click switches cell to input widget and calls `onChange` on blur/commit.
  - Test clicking trash button deletes row by stable `id`.
  - Test `OdooHandle` renders grip icon and responds to up/down keyboard callbacks.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-one2many.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooHandle` and `OdooOne2ManyList`**
  Inline editable sub-table with stable `id` row keys, active cell state tracking, and keyboard tab navigation.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/widgets/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-one2many.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/widgets/OdooOne2ManyList.tsx apps/web/src/components/odoo/widgets/OdooHandle.tsx apps/web/src/components/odoo/widgets/index.ts apps/web/src/components/odoo/widgets/odoo-one2many.test.tsx && git commit -m "feat(web): add OdooOne2ManyList and OdooHandle inline editable sub-table"`

---

### Task 12: OdooSignature Drawing Pad

**Files:**
- Create: `apps/web/src/components/odoo/widgets/OdooSignature.tsx`
- Modify: `apps/web/src/components/odoo/widgets/index.ts`
- Create: `apps/web/src/components/odoo/widgets/odoo-signature.test.tsx`

**Interfaces:**
- Produces: `OdooSignature(props: { value?: string; onChange?: (dataUrl: string | null) => void; readOnly?: boolean; width?: number; height?: number; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-signature.test.tsx`**
  - Test renders `<canvas>` element and clear button.
  - Test clicking clear button resets canvas and calls `onChange(null)`.
  - Test existing `value` (DataURL) renders as image in read-only mode.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-signature.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooSignature`**
  Native HTML5 Canvas drawing pad with pointer down/move/up event listeners, stroke smoothing, and RTL coordinate normalization.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/widgets/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-signature.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/widgets/OdooSignature.tsx apps/web/src/components/odoo/widgets/index.ts apps/web/src/components/odoo/widgets/odoo-signature.test.tsx && git commit -m "feat(web): add OdooSignature canvas drawing pad"`

---

### Task 13: OdooHtml Lightweight Rich Text Editor

**Files:**
- Create: `apps/web/src/components/odoo/widgets/OdooHtml.tsx`
- Modify: `apps/web/src/components/odoo/widgets/index.ts`
- Create: `apps/web/src/components/odoo/widgets/odoo-html.test.tsx`

**Interfaces:**
- Produces: `OdooHtml(props: { value: string; onChange?: (html: string) => void; placeholder?: string; readOnly?: boolean; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-html.test.tsx`**
  - Test renders contenteditable container with HTML content.
  - Test formatting toolbar buttons (Bold, Italic, List) trigger `document.execCommand` and update value.
  - Test read-only mode renders static sanitized markup without toolbar.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-html.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooHtml`**
  Clean native `contenteditable` container with formatting action toolbar, placeholder display, and RTL text direction.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/widgets/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-html.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/widgets/OdooHtml.tsx apps/web/src/components/odoo/widgets/index.ts apps/web/src/components/odoo/widgets/odoo-html.test.tsx && git commit -m "feat(web): add OdooHtml rich text editor widget"`

---

### Task 14: OdooTagColorEdit

**Files:**
- Create: `apps/web/src/components/odoo/widgets/OdooTagColorEdit.tsx`
- Modify: `apps/web/src/components/odoo/widgets/index.ts`
- Create: `apps/web/src/components/odoo/widgets/odoo-tag-color-edit.test.tsx`

**Interfaces:**
- Produces: `OdooTagColorEdit(props: { tag: { id: string; label: string; color?: number }; onUpdate: (tag: { id: string; label: string; color?: number }) => void; onDelete?: (id: string) => void; isOpen: boolean; onClose: () => void; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-tag-color-edit.test.tsx`**
  - Test renders color swatch grid and label input when `isOpen` is true.
  - Test picking a color swatch updates tag color index and calls `onUpdate`.
  - Test delete action calls `onDelete(id)`.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-tag-color-edit.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooTagColorEdit`**
  Popover dialog displaying Odoo's 12 color palette swatches and text rename input.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/widgets/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-tag-color-edit.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/widgets/OdooTagColorEdit.tsx apps/web/src/components/odoo/widgets/index.ts apps/web/src/components/odoo/widgets/odoo-tag-color-edit.test.tsx && git commit -m "feat(web): add OdooTagColorEdit tag management popover"`

---

### Task 15: OdooConfirmDialog & OdooFileViewer

**Files:**
- Create: `apps/web/src/components/odoo/widgets/OdooConfirmDialog.tsx`
- Create: `apps/web/src/components/odoo/widgets/OdooFileViewer.tsx`
- Modify: `apps/web/src/components/odoo/widgets/index.ts`
- Create: `apps/web/src/components/odoo/widgets/odoo-dialogs.test.tsx`

**Interfaces:**
- Produces:
  - `OdooConfirmDialog(props: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; confirmLabel?: string; cancelLabel?: string; variant?: 'danger' | 'warning' | 'primary'; onConfirm: () => void | Promise<void>; className?: string })`
  - `OdooFileViewer(props: { open: boolean; onOpenChange: (open: boolean) => void; fileUrl: string; fileName: string; fileType?: 'image' | 'pdf' | 'document'; onDownload?: () => void; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-dialogs.test.tsx`**
  - Test `OdooConfirmDialog` displays title, description, and triggers `onConfirm`.
  - Test `OdooFileViewer` opens modal with file preview and download button.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-dialogs.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooConfirmDialog` and `OdooFileViewer`**
  Radix Dialog modals with focus trapping, ESC key listener, and accessible ARIA attributes.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/widgets/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/widgets/odoo-dialogs.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/widgets/OdooConfirmDialog.tsx apps/web/src/components/odoo/widgets/OdooFileViewer.tsx apps/web/src/components/odoo/widgets/index.ts apps/web/src/components/odoo/widgets/odoo-dialogs.test.tsx && git commit -m "feat(web): add OdooConfirmDialog and OdooFileViewer modal widgets"`

---

## Batch 4: Enterprise View Types & Workflow (Tasks 16–19)

### Task 16: OdooListView Enterprise Data Table

**Files:**
- Create: `apps/web/src/components/odoo/views/OdooListView.tsx`
- Create: `apps/web/src/components/odoo/views/index.ts`
- Create: `apps/web/src/components/odoo/views/odoo-list-view.test.tsx`

**Interfaces:**
- Produces: `OdooListView(props: { columns: Array<{ key: string; label: string; sortable?: boolean; width?: string; render?: (val: any, row: any) => React.ReactNode }>; data: Array<Record<string, any> & { id: string }>; selectedIds?: string[]; onSelectChange?: (ids: string[]) => void; onSort?: (key: string, direction: 'asc' | 'desc') => void; onRowClick?: (row: any) => void; emptyMessage?: string; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-list-view.test.tsx`**
  - Test renders table headers, rows, and empty state.
  - Test clicking header toggles sort and calls `onSort`.
  - Test master select checkbox selects all rows.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/views/odoo-list-view.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooListView`**
  Enterprise table with sticky header, sorting indicators, row hover, and selection checkboxes.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/views/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/views/odoo-list-view.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/views/OdooListView.tsx apps/web/src/components/odoo/views/index.ts apps/web/src/components/odoo/views/odoo-list-view.test.tsx && git commit -m "feat(web): add OdooListView enterprise table view"`

---

### Task 17: OdooCalendarView

**Files:**
- Create: `apps/web/src/components/odoo/views/OdooCalendarView.tsx`
- Modify: `apps/web/src/components/odoo/views/index.ts`
- Create: `apps/web/src/components/odoo/views/odoo-calendar-view.test.tsx`

**Interfaces:**
- Produces: `OdooCalendarView(props: { events: Array<{ id: string; title: string; start: string; end?: string; color?: number; allDay?: boolean }>; view?: 'month' | 'week' | 'day'; onViewChange?: (view: string) => void; onEventClick?: (ev: any) => void; onDateClick?: (date: string) => void; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-calendar-view.test.tsx`**
  - Test renders 7-day grid starting on Saturday (`السبت`).
  - Test renders events on matching day cells.
  - Test previous / next navigation changes displayed date.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/views/odoo-calendar-view.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooCalendarView`**
  Pure React month grid and week column view without external heavy calendar dependencies.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/views/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/views/odoo-calendar-view.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/views/OdooCalendarView.tsx apps/web/src/components/odoo/views/index.ts apps/web/src/components/odoo/views/odoo-calendar-view.test.tsx && git commit -m "feat(web): add OdooCalendarView calendar component"`

---

### Task 18: OdooPivotTable

**Files:**
- Create: `apps/web/src/components/odoo/views/OdooPivotTable.tsx`
- Modify: `apps/web/src/components/odoo/views/index.ts`
- Create: `apps/web/src/components/odoo/views/odoo-pivot-table.test.tsx`

**Interfaces:**
- Produces: `OdooPivotTable(props: { data: Array<Record<string, any>>; rows: Array<{ key: string; label: string }>; columns: Array<{ key: string; label: string }>; measures: Array<{ key: string; label: string; aggregate: 'sum' | 'avg' | 'count' | 'min' | 'max' }>; expandable?: boolean; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-pivot-table.test.tsx`**
  - Test cross-tabulates data rows by columns and measures.
  - Test computes row totals, column totals, and grand total.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/views/odoo-pivot-table.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooPivotTable`**
  Dynamic 2D aggregation matrix with totals and sticky headers.

- [x] **Step 4: Re-export in `apps/web/src/components/odoo/views/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/views/odoo-pivot-table.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/views/OdooPivotTable.tsx apps/web/src/components/odoo/views/index.ts apps/web/src/components/odoo/views/odoo-pivot-table.test.tsx && git commit -m "feat(web): add OdooPivotTable multi-dimensional matrix view"`

---

### Task 19: OdooApproval & OdooCountdownTimer Workflow Widgets

**Files:**
- Create: `apps/web/src/components/odoo/workflow/OdooApproval.tsx`
- Create: `apps/web/src/components/odoo/workflow/OdooCountdownTimer.tsx`
- Create: `apps/web/src/components/odoo/workflow/index.ts`
- Create: `apps/web/src/components/odoo/workflow/odoo-workflow.test.tsx`

**Interfaces:**
- Produces:
  - `OdooApproval(props: { approver: { name: string; role?: string; avatar?: string }; status: 'pending' | 'approved' | 'rejected'; timestamp?: string; onApprove?: () => void; onReject?: () => void; readOnly?: boolean; className?: string })`
  - `OdooCountdownTimer(props: { targetDate: string | Date; label?: string; onExpire?: () => void; className?: string })`

- [x] **Step 1: Write failing tests in `odoo-workflow.test.tsx`**
  - Test `OdooApproval` renders approver status and triggers approve/reject actions.
  - Test `OdooCountdownTimer` calculates remaining time and renders urgency color styling.

- [x] **Step 2: Run test to verify it fails**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/workflow/odoo-workflow.test.tsx`
  Expected: FAIL

- [x] **Step 3: Implement `OdooApproval` and `OdooCountdownTimer`**

- [x] **Step 4: Create barrel export in `apps/web/src/components/odoo/workflow/index.ts`**

- [x] **Step 5: Run tests and typecheck to verify they pass**
  Run: `pnpm --filter @oriachad/web test src/components/odoo/workflow/odoo-workflow.test.tsx`
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: PASS

- [x] **Step 6: Commit**
  Run: `git add apps/web/src/components/odoo/workflow/OdooApproval.tsx apps/web/src/components/odoo/workflow/OdooCountdownTimer.tsx apps/web/src/components/odoo/workflow/index.ts apps/web/src/components/odoo/workflow/odoo-workflow.test.tsx && git commit -m "feat(web): add OdooApproval and OdooCountdownTimer workflow widgets"`

---

## Final Verification & Umbrella Barrel (Task 20)

### Task 20: Root Barrel Umbrella Export & Full Verification Pass

**Files:**
- Create/Modify: `apps/web/src/components/odoo/index.ts`
- Test: All test suites in `apps/web`

**Interfaces:**
- Produces: Master barrel re-exporting all 55 Odoo components across `{inputs, layout, widgets, views, workflow}`

- [x] **Step 1: Update root `apps/web/src/components/odoo/index.ts`**
  Re-export all primitives from each sub-package:
  - `./inputs`
  - `./layout`
  - `./widgets`
  - `./views`
  - `./workflow`
  - Root components (`OdooSheet`, `OdooRibbon`, `Chatter`, `ControlPanel`, `ViewSwitcher`, `CommandPalette`, `KanbanPipeline`, `ActivitySchedulerDialog`)

- [x] **Step 2: Run strict TypeScript typecheck**
  Run: `pnpm --filter @oriachad/web typecheck`
  Expected: 0 errors

- [x] **Step 3: Run web linter**
  Run: `pnpm --filter @oriachad/web lint`
  Expected: 0 errors

- [x] **Step 4: Run full test suite**
  Run: `pnpm --filter @oriachad/web test`
  Expected: All tests pass across the entire web application

- [x] **Step 5: Commit final verification**
  Run: `git add apps/web/src/components/odoo/index.ts && git commit -m "chore(web): complete umbrella barrel export and full verification for 55 Odoo components"`
