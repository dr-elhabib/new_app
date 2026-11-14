# Design Spec: Odoo Component Library Completion (29 Remaining Components)

**Date:** 2026-11-14  
**Status:** Under Review (Builder Check)  
**Target Package:** `@oriachad/web` (`apps/web/src/components/odoo/`)  

---

## 1. Intent & Background

The Oriachad 2 application is modernizing its user interface with an enterprise Odoo 17/18 hybrid design system. 26 foundational components (`OdooInput`, `OdooTextarea`, `OdooMonetary`, `OdooPercentage`, `OdooBooleanToggle`, `OdooPriority`, `OdooColorPicker`, `OdooCopyButton`, `OdooBadgeSelect`, `OdooRadioGroup`, `OdooMany2ManyTags`, `OdooMany2One`, `OdooDate`, `OdooDateRange`, `OdooImageUploader`, `OdooProgressBar`, `OdooStatButton`, `OdooEmptyState`, `OdooRibbon`, `OdooSheet`, `ControlPanel`, `ViewSwitcher`, `Chatter`, `ActivitySchedulerDialog`, `CommandPalette`, `KanbanPipeline`) are already implemented and running in production.

This design covers the **29 remaining components** outlined in `docs/superpowers/plans/2026-11-14-odoo-component-library.md`, bringing the Odoo component catalog to completion (55 components total) across fields, layout, complex widgets, and enterprise views.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Deliver the 29 remaining Odoo components to complete the 55-component specification.
- Ensure 100% Arabic copy and native RTL support (`html[dir="rtl"]`).
- Guarantee zero TypeScript errors (`pnpm --filter @oriachad/web typecheck`).
- Guarantee 100% passing tests for all existing and new components (`pnpm --filter @oriachad/web test`).
- Co-locate tests per component or tier matching established testing patterns.
- Export all components cleanly from barrel indexes:
  - `apps/web/src/components/odoo/inputs/index.ts`
  - `apps/web/src/components/odoo/layout/index.ts`
  - `apps/web/src/components/odoo/widgets/index.ts`
  - `apps/web/src/components/odoo/views/index.ts`
  - `apps/web/src/components/odoo/workflow/index.ts`
  - `apps/web/src/components/odoo/index.ts` (root umbrella export)

### Non-Goals
- Modifying backend schemas, endpoints, or database structures in `apps/api`.
- Rewriting existing pages that are already upgraded and functioning.
- Adding heavy external NPM dependencies (e.g. heavy WYSIWYG bundles, large charting engines).

### Anti-Goals
- Adding `transition-all` (violates Web Interface Guidelines; use specific transition classes like `transition-colors`, `transition-transform`, `transition-opacity`).
- Physical layout classes (`ml-`, `mr-`, `pl-`, `pr-`, `left`, `right`) instead of logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`).
- Broken keyboard traps or missing `:focus-visible` rings.

---

## 3. Approaches & Selected Strategy

### Evaluated Approaches
1. **Tier-by-Tier Phased Execution:** Build and verify in 4 sequential batches (Extended Inputs -> Layout & Containers -> Complex Interactive -> Views & Workflow).
2. **Monolithic Single Pass:** Create all 29 components simultaneously and run a single massive verification step.
3. **Native Zero-New-Deps Suite:** Build rich primitives (Canvas signature, contenteditable rich text, SVG charts/pivots) with existing dependencies (`@radix-ui`, Tailwind, Lucide) without heavy npm additions.

### Selected Approach
**Approach 1 combined with Approach 3 (Phased Tiers + Zero New Heavy Dependencies):**  
Build the 29 components across 4 batches using existing monorepo libraries and lightweight standard web APIs. This guarantees maximum reliability, zero bundle bloat, and predictable Vitest execution.

---

## 4. Component Catalog & Architecture (29 Components in 4 Batches)

### Batch 1: Extended Inputs & Core Layout (10 Components)

1. **`OdooStatusbar`** (`inputs/OdooStatusbar.tsx`)
   - Props: `stages: Array<{ value: string; label: string; fold?: boolean }>; currentValue: string; onChange?: (value: string) => void; readOnly?: boolean; className?: string`
   - Visual: Horizontal chevron / pill pipeline showing current, done, and upcoming steps.
   - Behavior: Clickable when `!readOnly && onChange`; sets `aria-current="step"`.

2. **`OdooInteger`** (`inputs/OdooInteger.tsx`)
   - Props: `value?: number | null; onChange?: (val: number | null) => void; min?: number; max?: number; step?: number; placeholder?: string; readOnly?: boolean; disabled?: boolean; className?: string`
   - Behavior: Enforces whole numbers; parses locale thousands separators; handles negative integers if `min < 0`.

3. **`OdooFloat`** (`inputs/OdooFloat.tsx`)
   - Props: `value?: number | null; onChange?: (val: number | null) => void; precision?: number; min?: number; max?: number; step?: number; placeholder?: string; readOnly?: boolean; disabled?: boolean; className?: string`
   - Behavior: Parses both comma `,` and period `.` decimals; formats to fixed precision on blur.

4. **`OdooPhone`** (`inputs/OdooPhone.tsx`)
   - Props: `value: string; onChange?: (val: string) => void; onCall?: () => void; readOnly?: boolean; disabled?: boolean; className?: string`
   - Behavior: Phone number input with `dir="ltr"` text alignment, telephone icon, and actionable call button (`tel:`).

5. **`OdooEmail`** (`inputs/OdooEmail.tsx`)
   - Props: `value: string; onChange?: (val: string) => void; onSendEmail?: () => void; readOnly?: boolean; disabled?: boolean; className?: string`
   - Behavior: Email input with mail icon and actionable `mailto:` button.

6. **`OdooUrl`** (`inputs/OdooUrl.tsx`)
   - Props: `value: string; onChange?: (val: string) => void; readOnly?: boolean; disabled?: boolean; className?: string`
   - Behavior: URL input with external link icon; opens link in new tab when clicked.

7. **`OdooSelection`** (`inputs/OdooSelection.tsx`)
   - Props: `value?: string; onChange?: (val: string) => void; options: Array<{ value: string; label: string }>; placeholder?: string; readOnly?: boolean; disabled?: boolean; className?: string`
   - Behavior: Clean styled select dropdown with chevron icon and keyboard navigation.

8. **`OdooGroup`** (`layout/OdooGroup.tsx`)
   - Props: `title?: string; colSpan?: 1 | 2; children: React.ReactNode; className?: string`
   - Visual: 2-column or 1-column responsive grid container for form fields with subtle border or background grouping.

9. **`OdooSeparator`** (`layout/OdooSeparator.tsx`)
   - Props: `label?: string; className?: string`
   - Visual: Horizontal divider line with optional inline title and styled accent.

10. **`OdooButtonBox`** (`layout/OdooButtonBox.tsx`)
    - Props: `children: React.ReactNode; className?: string`
    - Visual: Flex container at top of document sheet grouping `OdooStatButton` items with divider lines.

---

### Batch 2: Containers, Metadata & Relational Fields (7 Components)

11. **`OdooNotebook`** (`layout/OdooNotebook.tsx`)
    - Props: `pages: Array<{ id: string; label: string; badge?: string | number; content: React.ReactNode; disabled?: boolean }>; defaultPage?: string; className?: string`
    - Behavior: Tabbed sheet interface with accessible tabs (`role="tab"`, `role="tabpanel"`), active indicator line, and keyboard arrow switching.

12. **`OdooSettingsPage`** (`layout/OdooSettingsPage.tsx`)
    - Props: `sections: Array<{ id: string; title: string; icon?: React.ReactNode; content: React.ReactNode }>; searchable?: boolean; onSearchChange?: (query: string) => void; className?: string`
    - Behavior: Settings container with sticky top bar, search filter input that filters sections by title (or emits `onSearchChange`), and section groupings.

13. **`OdooAvatar`** (`widgets/OdooAvatar.tsx`)
    - Props: `src?: string | null; name: string; size?: 'sm' | 'md' | 'lg' | 'xl'; status?: 'online' | 'offline' | 'busy' | 'away'; className?: string`
    - Behavior: Circular avatar with fallback Arabic initials, image error recovery, and optional status badge dot.

14. **`OdooBreadcrumb`** (`layout/OdooBreadcrumb.tsx`)
    - Props: `items: Array<{ label: string; href?: string; active?: boolean }>; className?: string`
    - Behavior: Accessible breadcrumb navigation with chevron separators in RTL order.

15. **`OdooMany2ManyCheckboxes`** (`inputs/OdooMany2ManyCheckboxes.tsx`)
    - Props: `options: Array<{ value: string; label: string; description?: string }>; selectedValues: string[]; onChange: (values: string[]) => void; disabled?: boolean; className?: string`
    - Behavior: Accessible multi-select checkbox list with checked state toggling.

16. **`OdooBinaryFile`** (`inputs/OdooBinaryFile.tsx`)
    - Props: `filename?: string; sizeBytes?: number; onUpload?: (file: File) => void; onDownload?: () => void; onClear?: () => void; accept?: string; disabled?: boolean; className?: string`
    - Behavior: File upload dropzone and card showing file metadata, download button, and remove button.

17. **`OdooTimePicker`** (`inputs/OdooTimePicker.tsx`)
    - Props: `value?: string; onChange?: (time: string) => void; stepMinutes?: number; disabled?: boolean; className?: string`
    - Behavior: 24h/12h time input with formatted clock dropdown or native picker with Arabic labels.

---

### Batch 3: Complex Interactive Primitives (7 Components)

18. **`OdooOne2ManyList`** (`widgets/OdooOne2ManyList.tsx`)
    - Props: `columns: Array<{ key: string; label: string; type?: 'text' | 'number' | 'select' | 'boolean' | 'date'; options?: Array<{ value: string; label: string }>; width?: string }>; rows: Array<Record<string, any> & { id: string }>; onChange: (rows: Array<Record<string, any> & { id: string }>) => void; onAdd?: () => Record<string, any> & { id: string }; readOnly?: boolean; addLabel?: string; className?: string`
    - Behavior: Inline-editable sub-table within forms. Supports adding new lines, clicking cells to edit values in place, deleting rows by stable `id`, and keyboard cell navigation.

19. **`OdooHandle`** (`widgets/OdooHandle.tsx`)
    - Props: `onDragStart?: () => void; onDragEnd?: () => void; onMoveUp?: () => void; onMoveDown?: () => void; disabled?: boolean; className?: string`
    - Visual: `GripVertical` drag handle with `cursor-grab` styling, ARIA role and keyboard up/down reorder support calling `onMoveUp` / `onMoveDown`.

20. **`OdooSignature`** (`widgets/OdooSignature.tsx`)
    - Props: `value?: string; onChange?: (dataUrl: string | null) => void; readOnly?: boolean; width?: number; height?: number; className?: string`
    - Behavior: HTML5 canvas drawing pad for guardian/adviser signatures with clear button, pen stroke smoothing, and PNG DataURL output.

21. **`OdooHtml`** (`widgets/OdooHtml.tsx`)
    - Props: `value: string; onChange?: (html: string) => void; placeholder?: string; readOnly?: boolean; className?: string`
    - Behavior: Lightweight native `contenteditable` rich text editor with toolbar (Bold, Italic, Bullet List, Ordered List, Header), clean HTML sanitization, and RTL direction.

22. **`OdooTagColorEdit`** (`widgets/OdooTagColorEdit.tsx`)
    - Props: `tag: { id: string; label: string; color?: number }; onUpdate: (tag: { id: string; label: string; color?: number }) => void; onDelete?: (id: string) => void; isOpen: boolean; onClose: () => void; className?: string`
    - Visual: Small popover allowing renaming a tag and picking one of Odoo's 12 color indexes.

23. **`OdooConfirmDialog`** (`widgets/OdooConfirmDialog.tsx`)
    - Props: `open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; confirmLabel?: string; cancelLabel?: string; variant?: 'danger' | 'warning' | 'primary'; onConfirm: () => void | Promise<void>; className?: string`
    - Behavior: Radix-based accessible modal confirmation with focus trapping, Escape to dismiss, and loading state on confirm.

24. **`OdooFileViewer`** (`widgets/OdooFileViewer.tsx`)
    - Props: `open: boolean; onOpenChange: (open: boolean) => void; fileUrl: string; fileName: string; fileType?: 'image' | 'pdf' | 'document'; onDownload?: () => void; className?: string`
    - Behavior: Modal preview overlay supporting image display, zoom controls, filename header, and download action.

---

### Batch 4: Enterprise View Types & Workflow (5 Components)

25. **`OdooListView`** (`views/OdooListView.tsx`)
    - Props: `columns: Array<{ key: string; label: string; sortable?: boolean; render?: (val: any, row: any) => React.ReactNode }>; data: Array<Record<string, any> & { id: string }>; selectedIds?: string[]; onSelectChange?: (ids: string[]) => void; onSort?: (key: string, direction: 'asc' | 'desc') => void; onRowClick?: (row: any) => void; emptyMessage?: string; className?: string`
    - Behavior: Enterprise data table with master checkbox selection, sortable column headers, hover highlighting, and empty state.

26. **`OdooCalendarView`** (`views/OdooCalendarView.tsx`)
    - Props: `events: Array<{ id: string; title: string; start: string; end?: string; color?: number; allDay?: boolean }>; view?: 'month' | 'week' | 'day'; onViewChange?: (view: string) => void; onEventClick?: (ev: any) => void; onDateClick?: (date: string) => void; className?: string`
    - Behavior: 7-day grid (Saturday to Friday in Algeria/Arab region). Month view displays calendar grid with events; Week view renders 7 day-bucketed columns with time badges and clean event pills.

27. **`OdooPivotTable`** (`views/OdooPivotTable.tsx`)
    - Props: `data: Array<Record<string, any>>; rows: Array<{ key: string; label: string }>; columns: Array<{ key: string; label: string }>; measures: Array<{ key: string; label: string; aggregate: 'sum' | 'avg' | 'count' | 'min' | 'max' }>; expandable?: boolean; className?: string`
    - Behavior: 2D summary matrix cross-tabulating raw data across rows and columns, calculating aggregate values dynamically with automatic row and column totals.

28. **`OdooApproval`** (`workflow/OdooApproval.tsx`)
    - Props: `approver: { name: string; role?: string; avatar?: string }; status: 'pending' | 'approved' | 'rejected'; timestamp?: string; onApprove?: () => void; onReject?: () => void; readOnly?: boolean; className?: string`
    - Visual: Workflow card displaying approver identity, status badge, action buttons (Approve / Reject), and decision audit trail.

29. **`OdooCountdownTimer`** (`workflow/OdooCountdownTimer.tsx`)
    - Props: `targetDate: string | Date; label?: string; onExpire?: () => void; className?: string`
    - Visual: Live countdown badge (days/hours/minutes remaining) with urgency color coding (red if overdue or < 24h, amber if < 3 days, muted/default otherwise).

---

## 5. Directory Structure & Barrel Exports

```
apps/web/src/components/odoo/
├── inputs/
│   ├── index.ts (re-exports existing 18 + new 7 inputs)
│   ├── OdooStatusbar.tsx
│   ├── OdooInteger.tsx
│   ├── OdooFloat.tsx
│   ├── OdooPhone.tsx
│   ├── OdooEmail.tsx
│   ├── OdooUrl.tsx
│   ├── OdooSelection.tsx
│   ├── OdooMany2ManyCheckboxes.tsx
│   ├── OdooBinaryFile.tsx
│   ├── OdooTimePicker.tsx
│   └── ... (existing inputs)
├── layout/
│   ├── index.ts
│   ├── OdooGroup.tsx
│   ├── OdooSeparator.tsx
│   ├── OdooButtonBox.tsx
│   ├── OdooNotebook.tsx
│   ├── OdooSettingsPage.tsx
│   └── OdooBreadcrumb.tsx
├── widgets/
│   ├── index.ts
│   ├── OdooAvatar.tsx
│   ├── OdooOne2ManyList.tsx
│   ├── OdooHandle.tsx
│   ├── OdooSignature.tsx
│   ├── OdooHtml.tsx
│   ├── OdooTagColorEdit.tsx
│   ├── OdooConfirmDialog.tsx
│   └── OdooFileViewer.tsx
├── views/
│   ├── index.ts
│   ├── OdooListView.tsx
│   ├── OdooCalendarView.tsx
│   └── OdooPivotTable.tsx
├── workflow/
│   ├── index.ts
│   ├── OdooApproval.tsx
│   └── OdooCountdownTimer.tsx
└── index.ts (umbrella barrel re-exporting all 55 components)
```

---

## 6. Testing & Verification

Each tier includes unit tests verifying:
1. RTL layout and keyboard accessibility (`Enter`, `Space`, `Arrow` keys).
2. Clean empty-value emissions (no `NaN` or unhandled exceptions on clear).
3. Value round-tripping (numeric parsing, tag toggling, file attachments).
4. Zero TypeScript errors on strict check: `pnpm --filter @oriachad/web typecheck`.
5. 100% test pass on full suite: `pnpm --filter @oriachad/web test`.
