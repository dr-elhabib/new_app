# Reusable Form Kit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a reusable Odoo-style form kit and rebuild the student add/edit modal on it to match the provided mockup, preserving all fields, validation, and create/edit logic.

**Architecture:** New presentational primitives under `apps/web/src/components/ui/form/` (`Switch`, `SegmentedControl`, `ToggleCard`, `FormField`, `FormModal`, `FormIdentityStrip`) plus a non-breaking `variant="pill"` on the existing `OdooNotebook`. Forms keep their own controlled `useState`; the kit only supplies layout and controls. `StudentFormDialog` is recomposed from the kit.

**Tech Stack:** Next 15 / React 19, TypeScript, Tailwind 3 (design tokens), Radix Dialog (existing wrapper), Vitest + @testing-library/react. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-19-reusable-form-kit-design.md`

## Global Constraints

- No new runtime dependencies.
- Arabic RTL only: use logical properties (`ms/me/ps/pe/start/end`), never `left/right`.
- Colors come from design tokens only (`bg-primary`, `text-danger`, `surface-raised`, `warning`, …); no hard-coded hex.
- Numbers (age, counts) use `tabular-nums`.
- Accessibility: every interactive control has an accessible name, `role`/`aria-checked` where relevant, visible focus ring (`focus-visible:ring-ring`), keyboard operable.
- Exact Arabic copy for the student form is preserved verbatim from the current `StudentFormDialog.tsx` (labels, placeholders, error messages).
- Test runner: from `apps/web`, `npx vitest run <path>`.

## Review Focus

- Invalid/empty `birthDate` → age pill renders nothing and nothing throws (owned by Task 7).
- Edit mode must pre-select segmented controls and toggle cards from `initialData` (sex, schoolingSystem, repeating, isClassLeader) (owned by Task 8).
- «حفظ وإضافة آخر» appears only in create mode; on success it resets fields, keeps the modal open, and refocuses اللقب (owned by Task 8).
- Existing validation still blocks submit and surfaces the message (missing lastName/firstName/birthDate/classId) (owned by Task 8).
- `Switch` and `SegmentedControl` are keyboard-operable with accessible names (owned by Tasks 1 and 2).

---

### Task 1: `Switch` primitive

**Files:**
- Create: `apps/web/src/components/ui/form/switch.tsx`
- Test: `apps/web/src/components/ui/form/switch.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface SwitchProps {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    id?: string;
    disabled?: boolean;
    tone?: 'brand' | 'amber'; // on-state track color; default 'brand'
    'aria-label'?: string;
    className?: string;
  }
  export function Switch(props: SwitchProps): JSX.Element;
  ```
  Renders `<button type="button" role="switch" aria-checked={checked}>`; clicking calls `onCheckedChange(!checked)`. On = track `bg-primary` (brand) or `bg-warning` (amber); off = `bg-muted`. Thumb translates with `start`-based logical positioning.

- [ ] **Step 1: Write the failing test**

```tsx
// renders a switch, toggles, exposes aria + accessible name
it('toggles checked state on click', async () => {
  const onChange = vi.fn();
  render(<Switch checked={false} onCheckedChange={onChange} aria-label="تفعيل" />);
  const sw = screen.getByRole('switch', { name: 'تفعيل' });
  expect(sw).toHaveAttribute('aria-checked', 'false');
  await userEvent.click(sw);
  expect(onChange).toHaveBeenCalledWith(true);
});
it('reflects checked=true', () => {
  render(<Switch checked onCheckedChange={() => {}} aria-label="x" />);
  expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && npx vitest run src/components/ui/form/switch.test.tsx`
Expected: FAIL (module not found / Switch undefined).

- [ ] **Step 3: Implement `Switch` in `apps/web/src/components/ui/form/switch.tsx`**

Button with `role="switch"`, `aria-checked`, `disabled`, tone-based track classes, animated thumb using `cn`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && npx vitest run src/components/ui/form/switch.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/ui/form/switch.tsx apps/web/src/components/ui/form/switch.test.tsx
git commit -m "feat(web): add Switch form primitive"
```

---

### Task 2: `SegmentedControl` primitive

**Files:**
- Create: `apps/web/src/components/ui/form/segmented-control.tsx`
- Test: `apps/web/src/components/ui/form/segmented-control.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface SegmentedOption<T extends string> { value: T; label: string }
  export interface SegmentedControlProps<T extends string> {
    value: T;
    onChange: (value: T) => void;
    options: SegmentedOption<T>[];
    'aria-label'?: string;
    className?: string;
  }
  export function SegmentedControl<T extends string>(props: SegmentedControlProps<T>): JSX.Element;
  ```
  `role="radiogroup"`; each segment is a `<button role="radio" aria-checked>`; active = `bg-primary text-primary-foreground`; track = `bg-surface-raised p-1 rounded-lg border`. Arrow keys move selection.

- [ ] **Step 1: Write the failing test**

```tsx
const opts = [{ value: 'M', label: 'ذكر' }, { value: 'F', label: 'أنثى' }];
it('marks the active option and selects on click', async () => {
  const onChange = vi.fn();
  render(<SegmentedControl value="M" onChange={onChange} options={opts} aria-label="الجنس" />);
  expect(screen.getByRole('radio', { name: 'ذكر' })).toHaveAttribute('aria-checked', 'true');
  await userEvent.click(screen.getByRole('radio', { name: 'أنثى' }));
  expect(onChange).toHaveBeenCalledWith('F');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && npx vitest run src/components/ui/form/segmented-control.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `SegmentedControl`** in the file above (generic over `T`, radiogroup semantics, arrow-key handler).

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && npx vitest run src/components/ui/form/segmented-control.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/ui/form/segmented-control.*
git commit -m "feat(web): add SegmentedControl form primitive"
```

---

### Task 3: `ToggleCard` primitive

**Files:**
- Create: `apps/web/src/components/ui/form/toggle-card.tsx`
- Test: `apps/web/src/components/ui/form/toggle-card.test.tsx`

**Interfaces:**
- Consumes: `Switch` (Task 1).
- Produces:
  ```ts
  export interface ToggleCardProps {
    label: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    subtext?: string;
    tone?: 'brand' | 'amber'; // default 'brand'
    id?: string;
    className?: string;
  }
  export function ToggleCard(props: ToggleCardProps): JSX.Element;
  ```
  `rounded-lg border p-3` row: text block (label + optional subtext) + `Switch` (tone passed through). Clicking anywhere on the card toggles. When `checked`, tint border+bg by tone (`border-warning/40 bg-warning/5` for amber, `border-primary/40 bg-primary/5` for brand).

- [ ] **Step 1: Write the failing test**

```tsx
it('toggles when the card is clicked', async () => {
  const onChange = vi.fn();
  render(<ToggleCard label="تلميذ معيد" checked={false} onCheckedChange={onChange} tone="amber" />);
  await userEvent.click(screen.getByText('تلميذ معيد'));
  expect(onChange).toHaveBeenCalledWith(true);
  expect(screen.getByRole('switch')).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && npx vitest run src/components/ui/form/toggle-card.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ToggleCard`** composing `Switch`; card onClick toggles; tone tint classes via `cn`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && npx vitest run src/components/ui/form/toggle-card.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/ui/form/toggle-card.*
git commit -m "feat(web): add ToggleCard form primitive"
```

---

### Task 4: `FormField` wrapper

**Files:**
- Create: `apps/web/src/components/ui/form/form-field.tsx`
- Test: `apps/web/src/components/ui/form/form-field.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface FormFieldProps {
    label: string;
    htmlFor?: string;
    required?: boolean;
    error?: string | null;
    helper?: string;
    trailing?: React.ReactNode; // rendered at the end of the label row (e.g. age pill)
    children: React.ReactNode;  // the control
    className?: string;
  }
  export function FormField(props: FormFieldProps): JSX.Element;
  ```
  Label row: `<Label htmlFor>` + required `*` in `text-danger` + `trailing` pushed to the end. Then `children`. Then `helper` (`text-xs text-fg-muted`) and, when `error`, `<p className="text-xs text-danger">{error}</p>`.

- [ ] **Step 1: Write the failing test**

```tsx
it('shows required marker, trailing node, and error', () => {
  render(
    <FormField label="تاريخ الميلاد" required error="مطلوب" trailing={<span>16 سنة</span>}>
      <input aria-label="d" />
    </FormField>,
  );
  expect(screen.getByText('تاريخ الميلاد')).toBeInTheDocument();
  expect(screen.getByText('*')).toBeInTheDocument();
  expect(screen.getByText('16 سنة')).toBeInTheDocument();
  expect(screen.getByText('مطلوب')).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && npx vitest run src/components/ui/form/form-field.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `FormField`** using existing `Label` from `@/components/ui/label`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && npx vitest run src/components/ui/form/form-field.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/ui/form/form-field.*
git commit -m "feat(web): add FormField wrapper"
```

---

### Task 5: `OdooNotebook` pill variant

**Files:**
- Modify: `apps/web/src/components/odoo/layout/OdooNotebook.tsx`
- Test: `apps/web/src/components/odoo/layout/odoo-notebook.test.tsx` (create if absent)

**Interfaces:**
- Produces: adds `variant?: 'underline' | 'pill'` to `OdooNotebookProps` (default `'underline'`). `pill`: tablist has no bottom border; active tab `bg-primary text-primary-foreground rounded-lg`; inactive `text-muted-foreground hover:bg-muted rounded-lg`. `underline` behavior is unchanged.

- [ ] **Step 1: Write the failing test**

```tsx
const tabs = [
  { id: 'a', label: 'أ', content: <div>A</div> },
  { id: 'b', label: 'ب', content: <div>B</div> },
];
it('pill variant marks active tab selected and switches content', async () => {
  render(<OdooNotebook tabs={tabs} variant="pill" />);
  const a = screen.getByRole('tab', { name: 'أ' });
  expect(a).toHaveAttribute('aria-selected', 'true');
  await userEvent.click(screen.getByRole('tab', { name: 'ب' }));
  expect(screen.getByText('B')).toBeVisible();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && npx vitest run src/components/odoo/layout/odoo-notebook.test.tsx`
Expected: FAIL (prop not yet supported / file absent).

- [ ] **Step 3: Implement the variant** by branching the tablist and tab `className` on `variant`; keep default path identical to today.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && npx vitest run src/components/odoo/layout/odoo-notebook.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/odoo/layout/OdooNotebook.tsx apps/web/src/components/odoo/layout/odoo-notebook.test.tsx
git commit -m "feat(web): add pill variant to OdooNotebook"
```

---

### Task 6: `FormModal` shell + `FormIdentityStrip`

**Files:**
- Create: `apps/web/src/components/ui/form/form-identity-strip.tsx`
- Create: `apps/web/src/components/ui/form/form-modal.tsx`
- Create: `apps/web/src/components/ui/form/index.ts` (re-export all form primitives)
- Test: `apps/web/src/components/ui/form/form-modal.test.tsx`

**Interfaces:**
- Consumes: `Dialog`/`DialogContent` (`@/components/ui/dialog`), `OdooNotebook` pill (Task 5), `OdooAvatar` (`@/components/odoo/widgets`), `Badge`, `Button`.
- Produces:
  ```ts
  export interface FormIdentityStripProps {
    name: string;
    placeholder?: string;
    avatarSrc?: string | null;
    badges?: React.ReactNode;
    className?: string;
  }
  export function FormIdentityStrip(props: FormIdentityStripProps): JSX.Element;

  export interface FormModalTab { id: string; label: string; content: React.ReactNode; badge?: string | number }
  export interface FormModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    yearLabel?: string;
    identity?: React.ReactNode;
    tabs?: FormModalTab[];
    children?: React.ReactNode;
    onSubmit: (e: React.FormEvent) => void;
    submitting?: boolean;
    error?: string | null;
    showSaveAndNew?: boolean;
    onSaveAndNew?: () => void;
    submitLabel?: string; // default 'حفظ'
    className?: string;
  }
  export function FormModal(props: FormModalProps): JSX.Element;
  ```
  `FormIdentityStrip`: `OdooAvatar size="lg"` + title (`name` or, when empty, `placeholder` in `text-fg-muted`) + `badges` row, on a `bg-surface-raised` strip.
  `FormModal`: `DialogContent className="max-w-2xl p-0 flex flex-col max-h-[90vh]"`. Sticky header (`title` + `yearLabel` as `<Badge variant="secondary">` at the end). Optional `identity`. A `<form onSubmit={onSubmit}>` containing: optional top `error` banner (reuse existing style `bg-destructive/15 text-destructive`), then scrollable body `max-h-[65vh] overflow-y-auto` holding either `OdooNotebook variant="pill"` (from `tabs`) or `children`, then a sticky footer: start `«* حقول إجبارية»` (`text-xs text-fg-muted`); end buttons `إلغاء` (outline, type button → `onOpenChange(false)`), `حفظ وإضافة آخر` (secondary, type button → `onSaveAndNew`, only when `showSaveAndNew`), `submitLabel` (default, `type="submit"`, spinner when `submitting`).

- [ ] **Step 1: Write the failing test**

```tsx
it('renders title, year badge, tabs and footer; submits', async () => {
  const onSubmit = vi.fn((e) => e.preventDefault());
  render(
    <FormModal open onOpenChange={() => {}} title="إضافة تلميذ جديد" yearLabel="2026/2027"
      onSubmit={onSubmit} showSaveAndNew onSaveAndNew={() => {}}
      tabs={[{ id: 't1', label: 'الأساسية', content: <div>body</div> }]}>
    </FormModal>,
  );
  expect(screen.getByText('إضافة تلميذ جديد')).toBeInTheDocument();
  expect(screen.getByText('2026/2027')).toBeInTheDocument();
  expect(screen.getByText('حقول إجبارية', { exact: false })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'حفظ وإضافة آخر' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'حفظ' }));
  expect(onSubmit).toHaveBeenCalled();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && npx vitest run src/components/ui/form/form-modal.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `FormIdentityStrip` then `FormModal`** per the interface; add `index.ts` re-exporting `Switch`, `SegmentedControl`, `ToggleCard`, `FormField`, `FormIdentityStrip`, `FormModal` and their types.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && npx vitest run src/components/ui/form/form-modal.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/ui/form/
git commit -m "feat(web): add FormModal shell and FormIdentityStrip"
```

---

### Task 7: `computeAgeYears` helper

**Files:**
- Create: `apps/web/src/lib/age.ts`
- Test: `apps/web/src/lib/age.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export function computeAgeYears(birthDate: string): number | null;
  ```
  Parses a `YYYY-MM-DD` string; returns whole completed years, or `null` for empty/invalid input.

- [ ] **Step 1: Write the failing test**

```ts
it('computes whole years and handles invalid input', () => {
  const d = new Date();
  const y = d.getFullYear() - 16;
  expect(computeAgeYears(`${y}-01-01`)).toBeGreaterThanOrEqual(15);
  expect(computeAgeYears('')).toBeNull();
  expect(computeAgeYears('not-a-date')).toBeNull();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && npx vitest run src/lib/age.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `computeAgeYears`** (validate the `^\d{4}-\d{2}-\d{2}$` shape, compute via date math, guard `NaN`).

- [ ] **Step 4: Run test to verify it passes**

Run: `cd apps/web && npx vitest run src/lib/age.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/age.ts apps/web/src/lib/age.test.ts
git commit -m "feat(web): add computeAgeYears helper"
```

---

### Task 8: Rebuild `StudentFormDialog` on the kit

**Files:**
- Modify: `apps/web/src/components/students/StudentFormDialog.tsx` (full rewrite of the render; keep props, state, validation, submit payload identical)
- Modify: `apps/web/src/components/students/student-form-dialog.test.tsx`

**Interfaces:**
- Consumes: everything from `@/components/ui/form` (Task 6 index), `computeAgeYears` (Task 7), existing `apiFetch`, `getSelectedYearId` (`@/lib/session`).
- Produces: unchanged public `StudentFormDialogProps` (open, onOpenChange, mode, initialData, classes, onSuccess).

**Behavior to preserve exactly:** all current fields and their Arabic copy; validation rules and messages; create (`POST /students`) and edit (`PATCH /students/:id`) payloads; edit-mode prefill including the fullName split.

**New structure:**
- `FormModal` title `إضافة تلميذ جديد` / `تعديل بيانات التلميذ`; `yearLabel` from the selected year (fetch `/school-years`, match `getSelectedYearId()`; omit if unavailable); `identity={<FormIdentityStrip name={`${lastName} ${firstName}`.trim()} placeholder="اسم التلميذ الجديد…" badges={mode==='create' ? <Badge variant="secondary">جديد</Badge> : null} />}`.
- Three pill tabs: `المعلومات الأساسية والتدريس`, `معلومات الولي والأسرة`, `الحالة الصحية والخاصة`.
- Basic tab via `FormField`s: اللقب*, الاسم*, الجنس* (`SegmentedControl` M/F → ذكر/أنثى), تاريخ الميلاد* (`trailing` age pill `<Badge variant="secondary" className="tabular-nums">{age} سنة</Badge>` when `computeAgeYears` non-null), مكان الازدياد, القسم* (styled `<select>`), نظام التمدرس (`SegmentedControl` EXTERNAL/HALF_BOARD/BOARDING), then `ToggleCard` تلميذ معيد (tone amber; when on, reveal عدد مرات الإعادة number input) and `ToggleCard` مسؤول القسم (دال) (tone brand).
- Family tab & Health tab: existing fields through `FormField`; keep يتيم الأب/يتيم الأم/فئة معوزة and يعاني من مرض مزمن as inline checkboxes.
- Footer: `showSaveAndNew={mode==='create'}`. `onSaveAndNew` runs the same validate+POST, and on success resets all fields, keeps the modal open, shows a toast (`toast({ title: 'تم الحفظ', variant: 'success' })`), and refocuses the اللقب input (ref).
- `onSubmit` keeps current behavior (validate → POST/PATCH → `onSuccess()` → close).

- [ ] **Step 1: Update the test to the new structure (failing)**

Rewrite `student-form-dialog.test.tsx` to assert the new UI while covering the Review Focus items:
```tsx
// create mode: tabs + segmented + toggles render, validation blocks, submit posts
it('renders tabs, segmented sex, and toggle cards in create mode', () => {
  render(<StudentFormDialog open mode="create" classes={[{ id: 1, code: '2AS-LP1' } as any]} onOpenChange={()=>{}} onSuccess={()=>{}} />);
  expect(screen.getByRole('tab', { name: 'المعلومات الأساسية والتدريس' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: 'ذكر' })).toBeInTheDocument();
  expect(screen.getByText('تلميذ معيد')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'حفظ وإضافة آخر' })).toBeInTheDocument();
});
it('blocks submit and shows the existing error when اللقب is empty', async () => { /* click حفظ, expect اللقب مطلوب */ });
it('prefills segmented + toggles from initialData in edit mode', () => { /* sex F checked, repeating toggle on */ });
it('hides حفظ وإضافة آخر in edit mode', () => { /* expect queryByRole button null */ });
```
Mock `apiFetch` as in the current test.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/web && npx vitest run src/components/students/student-form-dialog.test.tsx`
Expected: FAIL (old markup gone / new markup not yet built).

- [ ] **Step 3: Rewrite `StudentFormDialog.tsx`** composing the kit per **New structure** above; keep the state/validation/submit logic from the current file.

- [ ] **Step 4: Run the student tests to verify they pass**

Run: `cd apps/web && npx vitest run src/components/students/student-form-dialog.test.tsx`
Expected: PASS.

- [ ] **Step 5: Run the full web suite + typecheck**

Run: `cd apps/web && npx vitest run && npm run typecheck`
Expected: PASS (no regressions in students page tests or others).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/students/StudentFormDialog.tsx apps/web/src/components/students/student-form-dialog.test.tsx
git commit -m "feat(web): rebuild StudentFormDialog on the form kit"
```

---

### Task 9: Live verification

- [ ] **Step 1:** Start the preview (`web-dev`) and open `/students`.
- [ ] **Step 2:** Open «إضافة تلميذ جديد»; confirm identity strip, year badge, 3 pill tabs, segmented الجنس & نظام التمدرس, amber معيد + slate مسؤول toggle cards, and the live age pill updating with تاريخ الميلاد.
- [ ] **Step 3:** Submit a create, then use «حفظ وإضافة آخر» (resets + stays open + refocus), then open an existing student in edit mode and confirm prefill. Check the console for errors; screenshot for the user.
