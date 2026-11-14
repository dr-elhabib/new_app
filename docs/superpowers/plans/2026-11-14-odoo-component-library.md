# Odoo Component Library (55 Components) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a 55-component Odoo-style UI library for `@oriachad/web` across six tiers — field inputs, layout, widgets, views, navigation, and workflow — plus upgrade existing forms to use them.

**Architecture:** Components live in `apps/web/src/components/odoo/{inputs,layout,widgets,views,navigation,workflow}/`. Each component is a single `'use client'` file exporting a named function component with typed props. All components use `cn()` from `@/lib/utils` for class merging, Tailwind CSS for styling, Radix UI primitives for accessible overlays, and Lucide icons. Tests co-locate per tier.

**Tech Stack:** React 19, Next.js 15, TypeScript, Tailwind CSS 3, Radix UI, Lucide React, Vitest + Testing Library, Tiptap (for OdooHtml only)

**Spec:** `docs/superpowers/specs/2026-11-14-odoo-input-library-design.md`

## Global Constraints

- Zero backend/DB schema changes — all inputs bind to existing API payloads or serialize to string columns.
- No `transition-all` — use `transition-colors`, `transition-transform`, or `transition-opacity`.
- No heavy external dependencies beyond those listed in Tech Stack.
- Every component must support RTL (`html[dir="rtl"]`) — use logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`) instead of physical (`ml-`, `mr-`, `pl-`, `pr-`, `left`, `right`).
- Every interactive component must have visible `:focus-visible` ring (`focus-visible:ring-2 focus-visible:ring-ring`).
- Tests use dynamic `await import()` pattern (matching existing Odoo test files).
- Arabic labels for ARIA and UI text (matching existing convention).
- `pnpm --filter @oriachad/web typecheck` 0 errors after every task.
- `pnpm --filter @oriachad/web test` all passing after every task.

## Review Focus

1. **RTL arrow-key navigation** — In `OdooPriority`, `OdooRadio`, `OdooColor`, and all `radiogroup` components: Left arrow should move to the _next_ item (visually right-to-left), not previous. Expect Left/Right to follow visual order in RTL.
2. **Locale-aware number formatting** — `OdooMonetary`, `OdooInteger`, `OdooFloat`: typing `1234.56` should format as `1٬234٫56` or `1,234.56` depending on locale, and re-parse cleanly. Expect round-trip fidelity.
3. **Empty input edge cases** — All inputs with `onChange`: clearing a field to empty (backspace all text, toggle off, deselect all tags) should emit a valid empty/null/zero value, not crash or emit `NaN`.
4. **Concurrent keyboard + mouse in OdooMany2ManyTags** — Typing a tag, pressing Enter to create it, then immediately clicking another tag's × button should not drop the just-created tag or double-delete.
5. **OdooOne2ManyList row identity** — Adding a row, editing it, deleting a different row: the edited row should retain its edits. Expect rows keyed by stable ID, not array index.

---

## Phase 1: Core Inputs (Components 1–9)

### Task 1: OdooInput & OdooTextarea

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooInput.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooTextarea.tsx`
- Create: `apps/web/src/components/odoo/inputs/index.ts`
- Create: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()` from `@/lib/utils`
- Produces:
  - `OdooInput(props: OdooInputProps)` — extends `React.InputHTMLAttributes<HTMLInputElement>` + `{ variant?: 'standard' | 'inline'; leftIcon?: ReactNode; rightIcon?: ReactNode; onClear?: () => void }`
  - `OdooTextarea(props: OdooTextareaProps)` — extends `React.TextareaHTMLAttributes<HTMLTextAreaElement>` + `{ variant?: 'standard' | 'inline'; onClear?: () => void }`

- [ ] **Step 1: Write failing tests for OdooInput**

```tsx
// In odoo-inputs.test.tsx
describe('OdooInput', () => {
  it('renders standard variant with border', async () => {
    const { OdooInput } = await import('./index');
    render(<OdooInput placeholder="ابحث..." />);
    const input = screen.getByPlaceholderText('ابحث...');
    expect(input).toBeInTheDocument();
    expect(input.className).toContain('border');
  });

  it('renders inline variant with transparent bg', async () => {
    const { OdooInput } = await import('./index');
    render(<OdooInput variant="inline" placeholder="عدّل" />);
    expect(screen.getByPlaceholderText('عدّل').className).toContain('bg-transparent');
  });

  it('shows clear button and calls onClear', async () => {
    const { OdooInput } = await import('./index');
    const onClear = vi.fn();
    const user = userEvent.setup();
    render(<OdooInput value="نص" onClear={onClear} onChange={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'مسح' }));
    expect(onClear).toHaveBeenCalledOnce();
  });

  it('renders left and right icons', async () => {
    const { OdooInput } = await import('./index');
    render(<OdooInput leftIcon={<span data-testid="left" />} rightIcon={<span data-testid="right" />} />);
    expect(screen.getByTestId('left')).toBeInTheDocument();
    expect(screen.getByTestId('right')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Write failing tests for OdooTextarea**

```tsx
describe('OdooTextarea', () => {
  it('renders and accepts multiline text', async () => {
    const { OdooTextarea } = await import('./index');
    render(<OdooTextarea placeholder="ملاحظات..." />);
    expect(screen.getByPlaceholderText('ملاحظات...')).toBeInTheDocument();
  });

  it('auto-resizes height on input', async () => {
    const { OdooTextarea } = await import('./index');
    const { container } = render(<OdooTextarea />);
    const textarea = container.querySelector('textarea')!;
    expect(textarea.style.overflow).toBe('hidden');
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `pnpm --filter @oriachad/web test -- --run apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`
Expected: FAIL — modules not found

- [ ] **Step 4: Implement `OdooInput` in `OdooInput.tsx`**

`forwardRef` wrapping a native `<input>` in a container `<div>`. Container holds optional `leftIcon`, the input, optional clear button (X icon, shown when `value` is truthy and `onClear` provided), and optional `rightIcon`. Variant controls border/bg classes. Use `cn()` for class merging.

- [ ] **Step 5: Implement `OdooTextarea` in `OdooTextarea.tsx`**

`forwardRef` wrapping native `<textarea>`. Auto-resize via `useEffect` that sets `style.height = scrollHeight + 'px'` on every value change. `overflow: 'hidden'` to prevent scrollbar flash.

- [ ] **Step 6: Create `index.ts` barrel export**

Re-export all components and their prop types from the barrel.

- [ ] **Step 7: Run tests to verify they pass**

Run: `pnpm --filter @oriachad/web test -- --run apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`
Expected: PASS

- [ ] **Step 8: Run typecheck**

Run: `pnpm --filter @oriachad/web typecheck`
Expected: 0 errors

- [ ] **Step 9: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooInput.tsx apps/web/src/components/odoo/inputs/OdooTextarea.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooInput and OdooTextarea input primitives"
```

---

### Task 2: OdooBooleanToggle

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooBooleanToggle.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts` (add export)
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx` (append)

**Interfaces:**
- Consumes: `cn()` from `@/lib/utils`
- Produces: `OdooBooleanToggle(props: { checked: boolean; onChange: (val: boolean) => void; label?: string; disabled?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooBooleanToggle', () => {
  it('renders and toggles on click', async () => {
    const { OdooBooleanToggle } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBooleanToggle checked={false} onChange={onChange} label="يتيم" />);
    await user.click(screen.getByRole('switch', { name: 'يتيم' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('toggles via Space key', async () => {
    const { OdooBooleanToggle } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBooleanToggle checked={true} onChange={onChange} label="نشط" />);
    screen.getByRole('switch').focus();
    await user.keyboard(' ');
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('does not toggle when disabled', async () => {
    const { OdooBooleanToggle } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBooleanToggle checked={false} onChange={onChange} disabled />);
    await user.click(screen.getByRole('switch'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooBooleanToggle`**

A `<button role="switch">` with `aria-checked`. Container 36px wide, 20px tall. Thumb 16px circle translated via `translate-x` (negated in RTL using `rtl:-translate-x-4`). Transition on `transition-transform` + `transition-colors`.

- [ ] **Step 4: Add export to `index.ts`**
- [ ] **Step 5: Run tests to verify they pass**
- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooBooleanToggle.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooBooleanToggle switch component"
```

---

### Task 3: OdooPriority

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooPriority.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `Star` from `lucide-react`, `cn()` from `@/lib/utils`
- Produces: `OdooPriority(props: { value: number; maxStars?: number; onChange?: (val: number) => void; readOnly?: boolean; label?: string; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooPriority', () => {
  it('renders 3 stars by default with correct filled count', async () => {
    const { OdooPriority } = await import('./index');
    render(<OdooPriority value={2} label="الأولوية" />);
    const group = screen.getByRole('radiogroup', { name: 'الأولوية' });
    const radios = within(group).getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
    expect(radios[1]).toHaveAttribute('aria-checked', 'true');
    expect(radios[2]).toHaveAttribute('aria-checked', 'false');
  });

  it('calls onChange with star number on click', async () => {
    const { OdooPriority } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooPriority value={0} onChange={onChange} label="الأولوية" />);
    const radios = screen.getAllByRole('radio');
    await user.click(radios[1]!);
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('supports 5-star max', async () => {
    const { OdooPriority } = await import('./index');
    render(<OdooPriority value={3} maxStars={5} label="تقييم" />);
    expect(screen.getAllByRole('radio')).toHaveLength(5);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooPriority`**

`role="radiogroup"` container. Each star is a `<button role="radio">` rendering `<Star>` icon. Stars at index < value get `fill-amber-400 text-amber-500`, others get `text-sand-300`. Click sets value to star index + 1. Arrow key navigation moves focus between stars.

- [ ] **Step 4: Add export to `index.ts`**
- [ ] **Step 5: Run tests to verify they pass**
- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooPriority.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooPriority star rating component"
```

---

### Task 4: OdooMany2ManyTags

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooMany2ManyTags.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `X` from `lucide-react`
- Produces: `OdooMany2ManyTags(props: OdooMany2ManyTagsProps)` where props has `tags: Array<{ id: string; label: string; color?: number }>`, `onChange`, `availableTags?`, `readOnly?`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooMany2ManyTags', () => {
  it('renders tag pills and removes on × click', async () => {
    const { OdooMany2ManyTags } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    const tags = [{ id: '1', label: 'رياضيات', color: 1 }, { id: '2', label: 'عربية', color: 4 }];
    render(<OdooMany2ManyTags tags={tags} onChange={onChange} />);
    expect(screen.getByText('رياضيات')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /حذف/ })[0]!);
    expect(onChange).toHaveBeenCalledWith([{ id: '2', label: 'عربية', color: 4 }]);
  });

  it('creates new tag on Enter', async () => {
    const { OdooMany2ManyTags } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooMany2ManyTags tags={[]} onChange={onChange} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'جديد{Enter}');
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ label: 'جديد' })]);
  });

  it('deletes last tag on Backspace in empty input', async () => {
    const { OdooMany2ManyTags } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    const tags = [{ id: '1', label: 'علوم' }];
    render(<OdooMany2ManyTags tags={tags} onChange={onChange} />);
    const input = screen.getByRole('combobox');
    await user.click(input);
    await user.keyboard('{Backspace}');
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooMany2ManyTags`**

Flex container with tag pills + inline `<input role="combobox">`. Each pill has colored background from Odoo's 11-color map (a const array of `{ bg, text }` Tailwind classes indexed by color number). × button per pill. Input shows autocomplete dropdown (filtered `availableTags`) on type. Enter with text creates new tag with auto-ID. Backspace on empty input removes last tag.

- [ ] **Step 4: Add export to `index.ts`**
- [ ] **Step 5: Run tests to verify they pass**
- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooMany2ManyTags.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooMany2ManyTags color-coded tag pills"
```

---

### Task 5: OdooMany2One

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooMany2One.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `Search`, `ExternalLink`, `X` from `lucide-react`
- Produces: `OdooMany2One(props: { value: string | null; onChange: (id: string | null, record?: any) => void; search: (query: string) => Promise<Array<{ id: string; label: string; subtext?: string }>>; placeholder?: string; onOpenRecord?: (id: string) => void; readOnly?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooMany2One', () => {
  it('searches and selects a record from dropdown', async () => {
    const { OdooMany2One } = await import('./index');
    const onChange = vi.fn();
    const search = vi.fn().mockResolvedValue([
      { id: '10', label: 'أحمد بن علي', subtext: 'الصف الثالث' },
    ]);
    const user = userEvent.setup();
    render(<OdooMany2One value={null} onChange={onChange} search={search} placeholder="ابحث عن طالب..." />);
    await user.type(screen.getByPlaceholderText('ابحث عن طالب...'), 'أحمد');
    await screen.findByText('أحمد بن علي');
    await user.click(screen.getByText('أحمد بن علي'));
    expect(onChange).toHaveBeenCalledWith('10', { id: '10', label: 'أحمد بن علي', subtext: 'الصف الثالث' });
  });

  it('clears selection on × click', async () => {
    const { OdooMany2One } = await import('./index');
    const onChange = vi.fn();
    const search = vi.fn().mockResolvedValue([]);
    const user = userEvent.setup();
    render(<OdooMany2One value="10" onChange={onChange} search={search} />);
    await user.click(screen.getByRole('button', { name: 'مسح' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooMany2One`**

Combobox pattern: text input with debounced search (200ms via `setTimeout`). Results in a dropdown list. Keyboard: Up/Down navigate, Enter selects, Escape closes. When a value is selected, input shows the record label with × clear and optional external-link button.

- [ ] **Step 4: Add export to `index.ts`**
- [ ] **Step 5: Run tests to verify they pass**
- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooMany2One.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooMany2One relational search combobox"
```

---

### Task 6: OdooBadgeSelect

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooBadgeSelect.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()` from `@/lib/utils`
- Produces: `OdooBadgeSelect(props: { options: Array<{ value: string; label: string; icon?: ReactNode }>; value: string; onChange: (value: string) => void; readOnly?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooBadgeSelect', () => {
  it('renders options as pills and highlights active', async () => {
    const { OdooBadgeSelect } = await import('./index');
    const options = [
      { value: 'RESOLVED', label: 'تمت المعالجة' },
      { value: 'CONTINUE', label: 'متابعة' },
      { value: 'REFERRED', label: 'إحالة' },
    ];
    render(<OdooBadgeSelect options={options} value="CONTINUE" onChange={() => {}} />);
    const active = screen.getByRole('radio', { name: 'متابعة' });
    expect(active).toHaveAttribute('aria-checked', 'true');
  });

  it('calls onChange on pill click', async () => {
    const { OdooBadgeSelect } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooBadgeSelect options={[{ value: 'A', label: 'أ' }, { value: 'B', label: 'ب' }]} value="A" onChange={onChange} />);
    await user.click(screen.getByRole('radio', { name: 'ب' }));
    expect(onChange).toHaveBeenCalledWith('B');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooBadgeSelect`**

`role="radiogroup"` with each option as `<button role="radio">`. Active pill: `bg-primary text-primary-foreground font-medium`. Inactive: `bg-muted/40 text-muted-foreground hover:bg-muted`.

- [ ] **Step 4: Add export to `index.ts`**
- [ ] **Step 5: Run tests to verify they pass**
- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooBadgeSelect.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooBadgeSelect pill-based selector"
```

---

### Task 7: OdooDate

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooDate.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `Calendar` from `lucide-react`
- Produces: `OdooDate(props: { value: string | null; onChange: (date: string | null) => void; quickShortcuts?: boolean; includeTime?: boolean; readOnly?: boolean; placeholder?: string; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooDate', () => {
  it('renders date input with calendar icon', async () => {
    const { OdooDate } = await import('./index');
    render(<OdooDate value="2026-11-14" onChange={() => {}} />);
    expect(screen.getByDisplayValue('2026-11-14')).toBeInTheDocument();
  });

  it('shows quick shortcut pills when enabled', async () => {
    const { OdooDate } = await import('./index');
    render(<OdooDate value={null} onChange={() => {}} quickShortcuts />);
    expect(screen.getByRole('button', { name: 'اليوم' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'غداً' })).toBeInTheDocument();
  });

  it('sets today on "اليوم" click', async () => {
    const { OdooDate } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooDate value={null} onChange={onChange} quickShortcuts />);
    await user.click(screen.getByRole('button', { name: 'اليوم' }));
    const today = new Date().toISOString().split('T')[0];
    expect(onChange).toHaveBeenCalledWith(today);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooDate`**

Wrapper around native `<input type="date">` with styled container, calendar icon, and optional shortcut pill buttons below. Shortcuts compute dates relative to today. `includeTime` adds hour/minute inputs.

- [ ] **Step 4: Add export to `index.ts`**
- [ ] **Step 5: Run tests to verify they pass**
- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooDate.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooDate picker with quick shortcuts"
```

---

### Task 8: OdooImageUploader

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooImageUploader.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `Camera`, `Trash2`, `User` from `lucide-react`
- Produces: `OdooImageUploader(props: { src?: string | null; alt?: string; onChange?: (dataUrl: string) => void; onDelete?: () => void; shape?: 'circle' | 'square'; size?: number; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooImageUploader', () => {
  it('renders default avatar when no src', async () => {
    const { OdooImageUploader } = await import('./index');
    render(<OdooImageUploader />);
    expect(screen.getByRole('img', { name: /صورة/ })).toBeInTheDocument();
  });

  it('shows overlay buttons on hover', async () => {
    const { OdooImageUploader } = await import('./index');
    const user = userEvent.setup();
    render(<OdooImageUploader src="data:image/png;base64,abc" onChange={() => {}} onDelete={() => {}} />);
    await user.hover(screen.getByRole('img'));
    expect(screen.getByRole('button', { name: 'تعديل الصورة' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حذف الصورة' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooImageUploader`**

Container div with image (or `User` icon fallback). Hidden `<input type="file" accept="image/*">`. Overlay appears on hover/focus with camera (edit) and trash (delete) buttons. FileReader reads selected image as DataURL.

- [ ] **Step 4: Add export to `index.ts`**
- [ ] **Step 5: Run tests to verify they pass**
- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooImageUploader.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooImageUploader avatar/photo widget"
```

---

### Task 9: OdooStatusbar

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooStatusbar.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()` from `@/lib/utils`
- Produces: `OdooStatusbar(props: { stages: Array<{ value: string; label: string }>; currentValue: string; onChange?: (value: string) => void; readOnly?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooStatusbar', () => {
  it('renders stages with current one active', async () => {
    const { OdooStatusbar } = await import('./index');
    const stages = [
      { value: 'draft', label: 'مسودة' },
      { value: 'confirmed', label: 'مؤكد' },
      { value: 'done', label: 'مكتمل' },
    ];
    render(<OdooStatusbar stages={stages} currentValue="confirmed" />);
    expect(screen.getByRole('button', { name: 'مؤكد' })).toHaveAttribute('aria-current', 'step');
  });

  it('calls onChange on stage click', async () => {
    const { OdooStatusbar } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    const stages = [{ value: 'a', label: 'أ' }, { value: 'b', label: 'ب' }];
    render(<OdooStatusbar stages={stages} currentValue="a" onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'ب' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('disables clicks in readOnly mode', async () => {
    const { OdooStatusbar } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooStatusbar stages={[{ value: 'a', label: 'أ' }]} currentValue="a" onChange={onChange} readOnly />);
    await user.click(screen.getByText('أ'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooStatusbar`**

Horizontal flex of stage buttons. Current and preceding stages get `bg-primary text-primary-foreground`, upcoming get `border border-border text-muted-foreground`. Read-only renders spans instead of buttons. `aria-current="step"` on active stage.

- [ ] **Step 4: Add export to `index.ts`**
- [ ] **Step 5: Run tests to verify they pass**
- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooStatusbar.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooStatusbar clickable stage pipeline"
```

---

## Phase 2: Extended Inputs (Components 10–25)

### Task 10: OdooMonetary, OdooInteger, OdooFloat

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooMonetary.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooInteger.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooFloat.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `OdooInput` from Task 1, `cn()` from `@/lib/utils`
- Produces:
  - `OdooMonetary(props: { value: number | null; onChange: (val: number | null) => void; currency?: string; currencyPosition?: 'before' | 'after'; precision?: number; placeholder?: string; readOnly?: boolean; className?: string })`
  - `OdooInteger(props: { value: number | null; onChange: (val: number | null) => void; min?: number; max?: number; step?: number; placeholder?: string; readOnly?: boolean; className?: string })`
  - `OdooFloat(props: { value: number | null; onChange: (val: number | null) => void; precision?: number; min?: number; max?: number; placeholder?: string; readOnly?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests for all three**

```tsx
describe('OdooInteger', () => {
  it('formats with thousand separators on blur', async () => {
    const { OdooInteger } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooInteger value={null} onChange={onChange} />);
    const input = screen.getByRole('spinbutton');
    await user.type(input, '1234');
    await user.tab();
    expect(onChange).toHaveBeenCalledWith(1234);
  });

  it('rejects decimal input', async () => {
    const { OdooInteger } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooInteger value={null} onChange={onChange} />);
    await user.type(screen.getByRole('spinbutton'), '12.5');
    await user.tab();
    expect(onChange).toHaveBeenCalledWith(12);
  });
});

describe('OdooFloat', () => {
  it('rounds to precision on blur', async () => {
    const { OdooFloat } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooFloat value={null} onChange={onChange} precision={2} />);
    await user.type(screen.getByRole('spinbutton'), '3.456');
    await user.tab();
    expect(onChange).toHaveBeenCalledWith(3.46);
  });
});

describe('OdooMonetary', () => {
  it('displays currency symbol after value by default', async () => {
    const { OdooMonetary } = await import('./index');
    render(<OdooMonetary value={1500} onChange={() => {}} />);
    expect(screen.getByText('DA')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooInteger`**

Numeric input with `inputMode="numeric"`. Strips non-digit on keypress. Formats with `Intl.NumberFormat` on blur. Up/Down arrow keys increment by `step`. Clamp to `min`/`max`.

- [ ] **Step 4: Implement `OdooFloat`**

Like OdooInteger but allows decimal point. Rounds to `precision` on blur.

- [ ] **Step 5: Implement `OdooMonetary`**

Wraps `OdooFloat` with a currency symbol addon (`<span>` before or after the input based on `currencyPosition`).

- [ ] **Step 6: Add exports to `index.ts`**
- [ ] **Step 7: Run tests to verify they pass**
- [ ] **Step 8: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooMonetary.tsx apps/web/src/components/odoo/inputs/OdooInteger.tsx apps/web/src/components/odoo/inputs/OdooFloat.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooMonetary, OdooInteger, OdooFloat numeric inputs"
```

---

### Task 11: OdooPercentage, OdooColor, OdooCopyClipboard

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooPercentage.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooColor.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooCopyClipboard.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `Copy`, `Check` from `lucide-react`
- Produces:
  - `OdooPercentage(props: { value: number; onChange?: (val: number) => void; displayMode?: 'text' | 'bar' | 'pie'; readOnly?: boolean; editable?: boolean; className?: string })`
  - `OdooColor(props: { value: number; onChange: (val: number) => void; readOnly?: boolean; className?: string })`
  - `OdooCopyClipboard(props: { value: string; displayValue?: string; onCopy?: () => void; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooPercentage', () => {
  it('renders bar mode with correct fill width', async () => {
    const { OdooPercentage } = await import('./index');
    const { container } = render(<OdooPercentage value={65} displayMode="bar" />);
    const fill = container.querySelector('[data-fill]');
    expect(fill).toHaveStyle({ width: '65%' });
  });
});

describe('OdooColor', () => {
  it('renders 12 color swatches and selects on click', async () => {
    const { OdooColor } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooColor value={0} onChange={onChange} />);
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(12);
    await user.click(radios[3]!);
    expect(onChange).toHaveBeenCalledWith(3);
  });
});

describe('OdooCopyClipboard', () => {
  it('copies value to clipboard on button click', async () => {
    const { OdooCopyClipboard } = await import('./index');
    const user = userEvent.setup();
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    render(<OdooCopyClipboard value="test-value" />);
    await user.click(screen.getByRole('button', { name: 'نسخ' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('test-value');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three components**

OdooPercentage: three display modes — text shows colored %, bar renders `div` with width%, pie renders SVG arc. OdooColor: 4×3 grid of colored circles in a popover, each is `role="radio"`, check overlay on selected. OdooCopyClipboard: display text + copy button, shows check icon for 2s after copy.

- [ ] **Step 4: Add exports to `index.ts`**
- [ ] **Step 5: Run tests to verify they pass**
- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/odoo/inputs/OdooPercentage.tsx apps/web/src/components/odoo/inputs/OdooColor.tsx apps/web/src/components/odoo/inputs/OdooCopyClipboard.tsx apps/web/src/components/odoo/inputs/index.ts apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx
git commit -m "feat(web): add OdooPercentage, OdooColor, OdooCopyClipboard"
```

---

### Task 12: OdooPhone, OdooEmail, OdooUrl

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooPhone.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooEmail.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooUrl.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `OdooInput` from Task 1, `Phone`, `Mail`, `Globe`, `ExternalLink` from `lucide-react`
- Produces:
  - `OdooPhone(props: { value: string; onChange: (val: string) => void; readOnly?: boolean; className?: string })`
  - `OdooEmail(props: { value: string; onChange: (val: string) => void; readOnly?: boolean; className?: string })`
  - `OdooUrl(props: { value: string; onChange: (val: string) => void; readOnly?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooPhone', () => {
  it('renders as tel: link in readOnly', async () => {
    const { OdooPhone } = await import('./index');
    render(<OdooPhone value="0555123456" onChange={() => {}} readOnly />);
    expect(screen.getByRole('link')).toHaveAttribute('href', 'tel:0555123456');
  });
});

describe('OdooEmail', () => {
  it('renders as mailto: link in readOnly', async () => {
    const { OdooEmail } = await import('./index');
    render(<OdooEmail value="test@example.com" onChange={() => {}} readOnly />);
    expect(screen.getByRole('link')).toHaveAttribute('href', 'mailto:test@example.com');
  });
});

describe('OdooUrl', () => {
  it('auto-prepends https:// to bare domain', async () => {
    const { OdooUrl } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooUrl value="" onChange={onChange} />);
    await user.type(screen.getByRole('textbox'), 'example.com');
    await user.tab();
    expect(onChange).toHaveBeenCalledWith('https://example.com');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three**

Each wraps `OdooInput` with a specific left icon and `inputMode`. Read-only renders a styled `<a>` link instead. OdooUrl auto-prepends `https://` on blur if no protocol present.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooPhone, OdooEmail, OdooUrl contact fields"
```

---

### Task 13: OdooSelection, OdooRadio, OdooMany2ManyCheckboxes

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooSelection.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooRadio.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooMany2ManyCheckboxes.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `ChevronDown` from `lucide-react`
- Produces:
  - `OdooSelection(props: { options: Array<{ value: string; label: string; icon?: ReactNode }>; value: string | null; onChange: (value: string | null) => void; placeholder?: string; readOnly?: boolean; className?: string })`
  - `OdooRadio(props: { options: Array<{ value: string; label: string }>; value: string; onChange: (value: string) => void; direction?: 'horizontal' | 'vertical'; readOnly?: boolean; className?: string })`
  - `OdooMany2ManyCheckboxes(props: { options: Array<{ value: string; label: string }>; values: string[]; onChange: (values: string[]) => void; columns?: number; readOnly?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooSelection', () => {
  it('opens dropdown and selects option', async () => {
    const { OdooSelection } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooSelection options={[{ value: 'a', label: 'خيار أ' }, { value: 'b', label: 'خيار ب' }]} value={null} onChange={onChange} placeholder="اختر..." />);
    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByText('خيار ب'));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('OdooRadio', () => {
  it('renders horizontal radio group', async () => {
    const { OdooRadio } = await import('./index');
    render(<OdooRadio options={[{ value: 'x', label: 'س' }, { value: 'y', label: 'ص' }]} value="x" onChange={() => {}} />);
    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
  });
});

describe('OdooMany2ManyCheckboxes', () => {
  it('toggles checkbox and updates values', async () => {
    const { OdooMany2ManyCheckboxes } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<OdooMany2ManyCheckboxes options={[{ value: '1', label: 'أ' }, { value: '2', label: 'ب' }]} values={['1']} onChange={onChange} />);
    await user.click(screen.getByRole('checkbox', { name: 'ب' }));
    expect(onChange).toHaveBeenCalledWith(['1', '2']);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three**

OdooSelection: custom dropdown using a button trigger + absolute-positioned list (or Radix Popover). OdooRadio: `radiogroup` with custom styled circles. OdooMany2ManyCheckboxes: CSS grid with Radix Checkbox styled squares.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooSelection, OdooRadio, OdooMany2ManyCheckboxes"
```

---

### Task 14: OdooProgressBar & OdooHandle

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooProgressBar.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooHandle.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `GripVertical` from `lucide-react`
- Produces:
  - `OdooProgressBar(props: { value: number; max?: number; onChange?: (val: number) => void; showLabel?: boolean; editable?: boolean; color?: 'primary' | 'success' | 'warning' | 'danger'; className?: string })`
  - `OdooHandle(props: { onDragStart?: () => void; onDragEnd?: () => void; disabled?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooProgressBar', () => {
  it('renders bar with correct fill percentage', async () => {
    const { OdooProgressBar } = await import('./index');
    render(<OdooProgressBar value={30} max={100} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
  });

  it('auto-colors based on percentage', async () => {
    const { OdooProgressBar } = await import('./index');
    const { container } = render(<OdooProgressBar value={20} />);
    expect(container.querySelector('[data-fill]')?.className).toContain('bg-destructive');
  });
});

describe('OdooHandle', () => {
  it('renders grip icon', async () => {
    const { OdooHandle } = await import('./index');
    const { container } = render(<OdooHandle />);
    expect(container.querySelector('svg')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement both**

OdooProgressBar: `role="progressbar"` div with inner fill div. Label shows `value / max`. Color auto-picks: green > 66%, amber > 33%, red otherwise. OdooHandle: `GripVertical` icon with `draggable` attribute and cursor classes.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooProgressBar and OdooHandle"
```

---

### Task 15: OdooHtml (Rich Text Editor)

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooHtml.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Modify: `apps/web/package.json` (add tiptap dependencies)
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-link`
- Produces: `OdooHtml(props: { value: string; onChange: (html: string) => void; readOnly?: boolean; toolbar?: 'minimal' | 'standard' | 'full'; placeholder?: string; className?: string })`

- [ ] **Step 1: Install tiptap dependencies**

```bash
pnpm --filter @oriachad/web add @tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/extension-link @tiptap/extension-placeholder
```

- [ ] **Step 2: Write failing tests**

```tsx
describe('OdooHtml', () => {
  it('renders editable rich text area', async () => {
    const { OdooHtml } = await import('./index');
    render(<OdooHtml value="<p>مرحبا</p>" onChange={() => {}} />);
    expect(screen.getByText('مرحبا')).toBeInTheDocument();
  });

  it('renders read-only HTML without editor chrome', async () => {
    const { OdooHtml } = await import('./index');
    const { container } = render(<OdooHtml value="<p>نص ثابت</p>" onChange={() => {}} readOnly />);
    expect(container.querySelector('[contenteditable]')).toBeNull();
    expect(screen.getByText('نص ثابت')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**
- [ ] **Step 4: Implement `OdooHtml`**

Uses `useEditor` from `@tiptap/react` with StarterKit. Toolbar buttons vary by `toolbar` prop. Read-only renders sanitized HTML in a `prose` div. Editor content syncs to `onChange` via `onUpdate`.

- [ ] **Step 5: Add export to `index.ts`**
- [ ] **Step 6: Run tests to verify they pass**
- [ ] **Step 7: Commit**

```bash
git commit -m "feat(web): add OdooHtml rich text editor with Tiptap"
```

---

## Phase 3: Advanced Inputs (Components 26–32)

### Task 16: OdooOne2ManyList

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooOne2ManyList.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `OdooInput`, `OdooInteger`, `OdooSelection`, `OdooBooleanToggle`, `OdooHandle` from earlier tasks
- Produces: `OdooOne2ManyList(props: { columns: Array<{ key: string; label: string; type: 'text' | 'number' | 'select' | 'boolean' | 'date' | 'many2one'; options?: any; width?: string }>; rows: Array<Record<string, any>>; onChange: (rows: Array<Record<string, any>>) => void; readOnly?: boolean; onAdd?: () => Record<string, any>; maxRows?: number; reorderable?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooOne2ManyList', () => {
  it('renders rows and adds new row on "Add a line" click', async () => {
    const { OdooOne2ManyList } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    const columns = [{ key: 'name', label: 'الاسم', type: 'text' as const }];
    render(<OdooOne2ManyList columns={columns} rows={[]} onChange={onChange} onAdd={() => ({ id: 'new', name: '' })} />);
    await user.click(screen.getByRole('button', { name: /إضافة سطر/ }));
    expect(onChange).toHaveBeenCalledWith([{ id: 'new', name: '' }]);
  });

  it('deletes a row on trash click', async () => {
    const { OdooOne2ManyList } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    const columns = [{ key: 'name', label: 'الاسم', type: 'text' as const }];
    const rows = [{ id: '1', name: 'سطر' }];
    render(<OdooOne2ManyList columns={columns} rows={rows} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: /حذف/ }));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('edits cell inline on click', async () => {
    const { OdooOne2ManyList } = await import('./index');
    const onChange = vi.fn();
    const user = userEvent.setup();
    const columns = [{ key: 'name', label: 'الاسم', type: 'text' as const }];
    const rows = [{ id: '1', name: 'قديم' }];
    render(<OdooOne2ManyList columns={columns} rows={rows} onChange={onChange} />);
    await user.click(screen.getByText('قديم'));
    const input = screen.getByDisplayValue('قديم');
    await user.clear(input);
    await user.type(input, 'جديد');
    await user.tab();
    expect(onChange).toHaveBeenCalledWith([{ id: '1', name: 'جديد' }]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooOne2ManyList`**

`role="grid"` table. Each cell click enters edit mode rendering the matching input widget by `type`. "Add a line" button at bottom. Delete button per row. Rows keyed by `id` field (stable identity). Tab between cells.

- [ ] **Step 4: Add export, run tests, commit**

```bash
git commit -m "feat(web): add OdooOne2ManyList inline editable sub-table"
```

---

### Task 17: OdooSignature, OdooTimePicker, OdooDateRange

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooSignature.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooTimePicker.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooDateRange.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `OdooDate` from Task 7, `cn()` from `@/lib/utils`
- Produces:
  - `OdooSignature(props: { value?: string; onChange: (dataUrl: string) => void; onClear?: () => void; width?: number; height?: number; readOnly?: boolean; className?: string })`
  - `OdooTimePicker(props: { value: string | null; onChange: (time: string | null) => void; minuteStep?: number; readOnly?: boolean; placeholder?: string; className?: string })`
  - `OdooDateRange(props: { startDate: string | null; endDate: string | null; onChange: (start: string | null, end: string | null) => void; quickShortcuts?: boolean; readOnly?: boolean; labels?: { start?: string; end?: string }; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooSignature', () => {
  it('renders canvas and clear button', async () => {
    const { OdooSignature } = await import('./index');
    const { container } = render(<OdooSignature onChange={() => {}} onClear={() => {}} />);
    expect(container.querySelector('canvas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'مسح التوقيع' })).toBeInTheDocument();
  });

  it('renders static image in readOnly', async () => {
    const { OdooSignature } = await import('./index');
    render(<OdooSignature value="data:image/png;base64,abc" onChange={() => {}} readOnly />);
    expect(screen.getByRole('img')).toBeInTheDocument();
  });
});

describe('OdooTimePicker', () => {
  it('renders hour and minute spinners', async () => {
    const { OdooTimePicker } = await import('./index');
    render(<OdooTimePicker value="14:30" onChange={() => {}} />);
    expect(screen.getByDisplayValue('14')).toBeInTheDocument();
    expect(screen.getByDisplayValue('30')).toBeInTheDocument();
  });
});

describe('OdooDateRange', () => {
  it('renders start and end date inputs', async () => {
    const { OdooDateRange } = await import('./index');
    render(<OdooDateRange startDate="2026-01-01" endDate="2026-01-31" onChange={() => {}} />);
    expect(screen.getByDisplayValue('2026-01-01')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2026-01-31')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three**

OdooSignature: Canvas with pointer event listeners for drawing. Exports as PNG on pointer up + debounce. OdooTimePicker: Two numeric spinners (hours/minutes) with colon separator. OdooDateRange: Two `OdooDate` instances side by side with arrow connector.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooSignature, OdooTimePicker, OdooDateRange"
```

---

### Task 18: OdooBinaryFile, OdooReference, OdooTagColorEdit

**Files:**
- Create: `apps/web/src/components/odoo/inputs/OdooBinaryFile.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooReference.tsx`
- Create: `apps/web/src/components/odoo/inputs/OdooTagColorEdit.tsx`
- Modify: `apps/web/src/components/odoo/inputs/index.ts`
- Test: `apps/web/src/components/odoo/inputs/odoo-inputs.test.tsx`

**Interfaces:**
- Consumes: `OdooSelection` from Task 13, `OdooMany2One` from Task 5, `OdooMany2ManyTags` from Task 4, `OdooColor` from Task 11
- Produces:
  - `OdooBinaryFile(props: { value?: { name: string; url?: string; size?: number } | null; onChange: (file: { name: string; data: string; size: number } | null) => void; accept?: string; maxSize?: number; readOnly?: boolean; className?: string })`
  - `OdooReference(props: { modelValue: string | null; recordValue: string | null; onChange: (model: string | null, recordId: string | null) => void; models: Array<{ name: string; label: string }>; searchRecord: (model: string, query: string) => Promise<Array<{ id: string; label: string }>>; readOnly?: boolean; className?: string })`
  - `OdooTagColorEdit(props: { tags: Array<{ id: string; label: string; color: number }>; onChange: (tags: Array<{ id: string; label: string; color: number }>) => void; availableTags?: Array<{ id: string; label: string; color: number }>; readOnly?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooBinaryFile', () => {
  it('renders drop zone when no file', async () => {
    const { OdooBinaryFile } = await import('./index');
    render(<OdooBinaryFile onChange={() => {}} />);
    expect(screen.getByText(/اسحب ملف/)).toBeInTheDocument();
  });

  it('shows file info when value present', async () => {
    const { OdooBinaryFile } = await import('./index');
    render(<OdooBinaryFile value={{ name: 'report.pdf', size: 1024 }} onChange={() => {}} />);
    expect(screen.getByText('report.pdf')).toBeInTheDocument();
  });
});

describe('OdooReference', () => {
  it('renders model selector and record selector', async () => {
    const { OdooReference } = await import('./index');
    const models = [{ name: 'student', label: 'طالب' }, { name: 'teacher', label: 'أستاذ' }];
    render(<OdooReference modelValue={null} recordValue={null} onChange={() => {}} models={models} searchRecord={vi.fn()} />);
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });
});

describe('OdooTagColorEdit', () => {
  it('renders tags with color edit on click', async () => {
    const { OdooTagColorEdit } = await import('./index');
    render(<OdooTagColorEdit tags={[{ id: '1', label: 'مهم', color: 1 }]} onChange={() => {}} />);
    expect(screen.getByText('مهم')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three**

OdooBinaryFile: Drop zone with drag events + hidden file input. FileReader for base64 encoding. OdooReference: `OdooSelection` for model + `OdooMany2One` for record (scoped search). OdooTagColorEdit: Extends `OdooMany2ManyTags` with `OdooColor` popover per tag.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooBinaryFile, OdooReference, OdooTagColorEdit"
```

---

## Phase 4: Layout (Components 33–38)

### Task 19: OdooGroup, OdooSeparator, OdooLabel

**Files:**
- Create: `apps/web/src/components/odoo/layout/OdooGroup.tsx`
- Create: `apps/web/src/components/odoo/layout/OdooSeparator.tsx`
- Create: `apps/web/src/components/odoo/layout/OdooLabel.tsx`
- Create: `apps/web/src/components/odoo/layout/index.ts`
- Create: `apps/web/src/components/odoo/layout/odoo-layout.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `Info` from `lucide-react`
- Produces:
  - `OdooGroup(props: { columns?: number; title?: string; children: ReactNode; className?: string })`
  - `OdooSeparator(props: { label?: string; className?: string })`
  - `OdooLabel(props: { htmlFor: string; required?: boolean; children: ReactNode; tooltip?: string; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooGroup', () => {
  it('renders 2-column grid by default', async () => {
    const { OdooGroup } = await import('./index');
    const { container } = render(<OdooGroup><div>أ</div><div>ب</div></OdooGroup>);
    expect(container.firstElementChild?.className).toContain('grid-cols-2');
  });
});

describe('OdooSeparator', () => {
  it('renders labeled divider', async () => {
    const { OdooSeparator } = await import('./index');
    render(<OdooSeparator label="معلومات شخصية" />);
    expect(screen.getByText('معلومات شخصية')).toBeInTheDocument();
  });
});

describe('OdooLabel', () => {
  it('shows required dot indicator', async () => {
    const { OdooLabel } = await import('./index');
    const { container } = render(<OdooLabel htmlFor="name" required>الاسم</OdooLabel>);
    expect(container.querySelector('[data-required]')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three**

OdooGroup: CSS grid div with responsive column collapse. OdooSeparator: `<hr>` with absolute-positioned label. OdooLabel: `<label>` with optional red dot span and info tooltip icon.

- [ ] **Step 4: Run tests, commit**

```bash
git commit -m "feat(web): add OdooGroup, OdooSeparator, OdooLabel layout primitives"
```

---

### Task 20: OdooNotebook, OdooButtonBox, OdooSettingsPage

**Files:**
- Create: `apps/web/src/components/odoo/layout/OdooNotebook.tsx`
- Create: `apps/web/src/components/odoo/layout/OdooButtonBox.tsx`
- Create: `apps/web/src/components/odoo/layout/OdooSettingsPage.tsx`
- Modify: `apps/web/src/components/odoo/layout/index.ts`
- Test: `apps/web/src/components/odoo/layout/odoo-layout.test.tsx`

**Interfaces:**
- Consumes: `cn()` from `@/lib/utils`
- Produces:
  - `OdooNotebook(props: { tabs: Array<{ id: string; label: string; content: ReactNode; badge?: number }>; defaultTab?: string; onChange?: (tabId: string) => void; className?: string })`
  - `OdooButtonBox(props: { children: ReactNode; maxVisible?: number; className?: string })`
  - `OdooSettingsPage(props: { sections: Array<{ id: string; title: string; icon?: ReactNode; content: ReactNode }>; searchable?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooNotebook', () => {
  it('renders tabs and switches content on click', async () => {
    const { OdooNotebook } = await import('./index');
    const user = userEvent.setup();
    render(<OdooNotebook tabs={[
      { id: 'a', label: 'عام', content: <div>محتوى عام</div> },
      { id: 'b', label: 'تفاصيل', content: <div>محتوى تفاصيل</div> },
    ]} />);
    expect(screen.getByText('محتوى عام')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'تفاصيل' }));
    expect(screen.getByText('محتوى تفاصيل')).toBeInTheDocument();
  });
});

describe('OdooButtonBox', () => {
  it('renders children as smart buttons', async () => {
    const { OdooButtonBox } = await import('./index');
    render(<OdooButtonBox><button>زر 1</button><button>زر 2</button></OdooButtonBox>);
    expect(screen.getByText('زر 1')).toBeInTheDocument();
    expect(screen.getByText('زر 2')).toBeInTheDocument();
  });
});

describe('OdooSettingsPage', () => {
  it('renders sections with left nav', async () => {
    const { OdooSettingsPage } = await import('./index');
    render(<OdooSettingsPage sections={[
      { id: 'general', title: 'عام', content: <div>إعدادات عامة</div> },
    ]} />);
    expect(screen.getByText('عام')).toBeInTheDocument();
    expect(screen.getByText('إعدادات عامة')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three**

OdooNotebook: Extract tab logic from OdooSheet into standalone component with `tablist`/`tab`/`tabpanel` ARIA. OdooButtonBox: Flex container, overflow into dropdown. OdooSettingsPage: Two-column layout with intersection observer for active section tracking.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooNotebook, OdooButtonBox, OdooSettingsPage layout"
```

---

## Phase 5: UI Widgets (Components 39–44)

### Task 21: OdooAvatar & OdooBreadcrumb

**Files:**
- Create: `apps/web/src/components/odoo/widgets/OdooAvatar.tsx`
- Create: `apps/web/src/components/odoo/widgets/OdooBreadcrumb.tsx`
- Create: `apps/web/src/components/odoo/widgets/index.ts`
- Create: `apps/web/src/components/odoo/widgets/odoo-widgets.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `ChevronRight`, `ChevronLeft` from `lucide-react`
- Produces:
  - `OdooAvatar(props: { src?: string | null; name: string; size?: 'sm' | 'md' | 'lg'; status?: 'online' | 'offline' | 'away' | 'busy'; shape?: 'circle' | 'square'; className?: string })`
  - `OdooBreadcrumb(props: { items: Array<{ label: string; href?: string; onClick?: () => void }>; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooAvatar', () => {
  it('shows initials when no image', async () => {
    const { OdooAvatar } = await import('./index');
    render(<OdooAvatar name="أحمد بن علي" />);
    expect(screen.getByText('أب')).toBeInTheDocument();
  });

  it('shows status badge', async () => {
    const { OdooAvatar } = await import('./index');
    const { container } = render(<OdooAvatar name="سارة" status="online" />);
    expect(container.querySelector('[data-status="online"]')).toBeInTheDocument();
  });
});

describe('OdooBreadcrumb', () => {
  it('renders items with last one bold', async () => {
    const { OdooBreadcrumb } = await import('./index');
    render(<OdooBreadcrumb items={[{ label: 'الرئيسية', href: '/' }, { label: 'الطلاب' }]} />);
    expect(screen.getByText('الرئيسية')).toBeInTheDocument();
    expect(screen.getByText('الطلاب').className).toContain('font-semibold');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement both**

OdooAvatar: Initials from first letter of first two words. Deterministic pastel background from name hash. Status dot at bottom-right corner. OdooBreadcrumb: `<nav aria-label="breadcrumb">` with chevron separators (direction-aware).

- [ ] **Step 4: Run tests, commit**

```bash
git commit -m "feat(web): add OdooAvatar and OdooBreadcrumb widgets"
```

---

### Task 22: OdooConfirmDialog, OdooNotification, OdooFileViewer, OdooDropdown

**Files:**
- Create: `apps/web/src/components/odoo/widgets/OdooConfirmDialog.tsx`
- Create: `apps/web/src/components/odoo/widgets/OdooNotification.tsx`
- Create: `apps/web/src/components/odoo/widgets/OdooFileViewer.tsx`
- Create: `apps/web/src/components/odoo/widgets/OdooDropdown.tsx`
- Modify: `apps/web/src/components/odoo/widgets/index.ts`
- Test: `apps/web/src/components/odoo/widgets/odoo-widgets.test.tsx`

**Interfaces:**
- Consumes: Radix AlertDialog, Radix DropdownMenu, `cn()`, various Lucide icons
- Produces:
  - `OdooConfirmDialog(props: { open: boolean; onOpenChange: (open: boolean) => void; title: string; message: string | ReactNode; confirmLabel?: string; cancelLabel?: string; variant?: 'default' | 'danger'; onConfirm: () => void | Promise<void>; })`
  - `OdooNotificationProvider` component + `useOdooNotification()` hook returning `{ notify: (opts: { type: 'success' | 'warning' | 'danger' | 'info'; title: string; message?: string; sticky?: boolean; duration?: number }) => void; dismiss: (id: string) => void }`
  - `OdooFileViewer(props: { files: Array<{ name: string; url: string; mimeType: string; size?: number }>; onDownload?: (file: any) => void; onDelete?: (file: any) => void; readOnly?: boolean; className?: string })`
  - `OdooDropdown(props: { trigger: ReactNode; items: Array<{ label: string; icon?: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean; separator?: boolean }>; align?: 'start' | 'end'; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooConfirmDialog', () => {
  it('renders title and calls onConfirm', async () => {
    const { OdooConfirmDialog } = await import('./index');
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<OdooConfirmDialog open title="تأكيد الحذف" message="هل أنت متأكد؟" onConfirm={onConfirm} onOpenChange={() => {}} />);
    expect(screen.getByText('تأكيد الحذف')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'تأكيد' }));
    expect(onConfirm).toHaveBeenCalled();
  });
});

describe('OdooNotification', () => {
  it('shows toast on notify call', async () => {
    const { OdooNotificationProvider, useOdooNotification } = await import('./index');
    function TestComp() {
      const { notify } = useOdooNotification();
      return <button onClick={() => notify({ type: 'success', title: 'تم الحفظ' })}>أظهر</button>;
    }
    const user = userEvent.setup();
    render(<OdooNotificationProvider><TestComp /></OdooNotificationProvider>);
    await user.click(screen.getByText('أظهر'));
    expect(await screen.findByText('تم الحفظ')).toBeInTheDocument();
  });
});

describe('OdooDropdown', () => {
  it('opens menu and calls item onClick', async () => {
    const { OdooDropdown } = await import('./index');
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<OdooDropdown trigger={<button>القائمة</button>} items={[{ label: 'حذف', onClick, danger: true }]} />);
    await user.click(screen.getByText('القائمة'));
    await user.click(screen.getByText('حذف'));
    expect(onClick).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all four**

OdooConfirmDialog: Radix AlertDialog with danger variant styling. OdooNotification: React context + state array, toasts render as fixed-position cards. OdooFileViewer: List of files with type icons and actions. OdooDropdown: Radix DropdownMenu with Odoo styling.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooConfirmDialog, OdooNotification, OdooFileViewer, OdooDropdown"
```

---

## Phase 6: View Types (Components 45–49)

### Task 23: OdooListView

**Files:**
- Create: `apps/web/src/components/odoo/views/OdooListView.tsx`
- Create: `apps/web/src/components/odoo/views/index.ts`
- Create: `apps/web/src/components/odoo/views/odoo-views.test.tsx`

**Interfaces:**
- Consumes: `OdooInput`, `OdooInteger`, `OdooSelection`, `OdooBooleanToggle` from `../inputs`, `cn()`
- Produces: `OdooListView(props: { columns: Array<{ key: string; label: string; type: string; sortable?: boolean; width?: string; aggregate?: 'sum' | 'avg' | 'count' }>; rows: Array<Record<string, any>>; onRowClick?: (row: any) => void; onSort?: (key: string, direction: 'asc' | 'desc') => void; selectable?: boolean; onSelectionChange?: (ids: string[]) => void; editable?: 'top' | 'bottom' | false; onRowChange?: (rowId: string, changes: Record<string, any>) => void; groupBy?: string; loading?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooListView', () => {
  it('renders table with column headers and rows', async () => {
    const { OdooListView } = await import('./index');
    const columns = [{ key: 'name', label: 'الاسم', type: 'text' }];
    const rows = [{ id: '1', name: 'أحمد' }];
    render(<OdooListView columns={columns} rows={rows} />);
    expect(screen.getByText('الاسم')).toBeInTheDocument();
    expect(screen.getByText('أحمد')).toBeInTheDocument();
  });

  it('sorts on column header click', async () => {
    const { OdooListView } = await import('./index');
    const onSort = vi.fn();
    const user = userEvent.setup();
    render(<OdooListView columns={[{ key: 'name', label: 'الاسم', type: 'text', sortable: true }]} rows={[]} onSort={onSort} />);
    await user.click(screen.getByText('الاسم'));
    expect(onSort).toHaveBeenCalledWith('name', 'asc');
  });

  it('selects rows via checkboxes', async () => {
    const { OdooListView } = await import('./index');
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<OdooListView columns={[{ key: 'name', label: 'الاسم', type: 'text' }]} rows={[{ id: '1', name: 'أ' }]} selectable onSelectionChange={onSelect} />);
    await user.click(screen.getByRole('checkbox'));
    expect(onSelect).toHaveBeenCalledWith(['1']);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooListView`**

`role="grid"` table. Header cells with sort button. Checkbox column when `selectable`. Inline edit on row click when `editable`. GroupBy renders collapsible section headers. Footer aggregation row.

- [ ] **Step 4: Run tests, commit**

```bash
git commit -m "feat(web): add OdooListView sortable table with inline edit"
```

---

### Task 24: OdooCalendarView

**Files:**
- Create: `apps/web/src/components/odoo/views/OdooCalendarView.tsx`
- Modify: `apps/web/src/components/odoo/views/index.ts`
- Test: `apps/web/src/components/odoo/views/odoo-views.test.tsx`

**Interfaces:**
- Consumes: `cn()`, `ChevronLeft`, `ChevronRight` from `lucide-react`
- Produces: `OdooCalendarView(props: { events: Array<{ id: string; title: string; start: string; end?: string; color?: number; allDay?: boolean }>; view?: 'month' | 'week' | 'day'; onViewChange?: (view: string) => void; onEventClick?: (event: any) => void; onDateClick?: (date: string) => void; locale?: string; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooCalendarView', () => {
  it('renders month grid with events', async () => {
    const { OdooCalendarView } = await import('./index');
    render(<OdooCalendarView events={[{ id: '1', title: 'اجتماع', start: '2026-11-14' }]} view="month" />);
    expect(screen.getByText('اجتماع')).toBeInTheDocument();
  });

  it('navigates months with prev/next', async () => {
    const { OdooCalendarView } = await import('./index');
    const user = userEvent.setup();
    render(<OdooCalendarView events={[]} view="month" />);
    const prevBtn = screen.getByRole('button', { name: /السابق/ });
    await user.click(prevBtn);
    // Month header should change
    expect(screen.getByRole('heading')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement `OdooCalendarView`**

Pure React implementation (no external calendar lib). Month view: 7-column CSS grid. Week/day views: time grid with positioned event blocks. Navigation buttons. Events colored by Odoo palette. RTL: week starts on Saturday for `ar-DZ`.

- [ ] **Step 4: Run tests, commit**

```bash
git commit -m "feat(web): add OdooCalendarView month/week/day calendar"
```

---

### Task 25: OdooPivotTable, OdooGraphView, OdooActivityView

**Files:**
- Create: `apps/web/src/components/odoo/views/OdooPivotTable.tsx`
- Create: `apps/web/src/components/odoo/views/OdooGraphView.tsx`
- Create: `apps/web/src/components/odoo/views/OdooActivityView.tsx`
- Modify: `apps/web/src/components/odoo/views/index.ts`
- Test: `apps/web/src/components/odoo/views/odoo-views.test.tsx`

**Interfaces:**
- Consumes: `cn()` from `@/lib/utils`
- Produces:
  - `OdooPivotTable(props: { data: Array<Record<string, any>>; rows: Array<{ key: string; label: string }>; columns: Array<{ key: string; label: string }>; measures: Array<{ key: string; label: string; aggregate: 'sum' | 'avg' | 'count' | 'min' | 'max' }>; expandable?: boolean; className?: string })`
  - `OdooGraphView(props: { data: Array<Record<string, any>>; type?: 'bar' | 'line' | 'pie'; groupBy: string; measure: string; stacked?: boolean; className?: string })`
  - `OdooActivityView(props: { activities: Array<{ id: string; type: string; summary?: string; dueDate: string; state: 'overdue' | 'today' | 'planned'; recordId: string; recordName: string }>; activityTypes: Array<{ key: string; label: string }>; onSchedule?: (recordId: string, type: string) => void; onComplete?: (activityId: string) => void; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooPivotTable', () => {
  it('renders pivot with row and column headers', async () => {
    const { OdooPivotTable } = await import('./index');
    render(<OdooPivotTable data={[{ category: 'أ', region: 'شرق', amount: 100 }]} rows={[{ key: 'category', label: 'الفئة' }]} columns={[{ key: 'region', label: 'المنطقة' }]} measures={[{ key: 'amount', label: 'المبلغ', aggregate: 'sum' }]} />);
    expect(screen.getByText('الفئة')).toBeInTheDocument();
    expect(screen.getByText('المنطقة')).toBeInTheDocument();
  });
});

describe('OdooGraphView', () => {
  it('renders bar chart SVG', async () => {
    const { OdooGraphView } = await import('./index');
    const { container } = render(<OdooGraphView data={[{ month: 'يناير', sales: 100 }]} type="bar" groupBy="month" measure="sales" />);
    expect(container.querySelector('svg')).toBeInTheDocument();
  });
});

describe('OdooActivityView', () => {
  it('renders activity matrix with colored indicators', async () => {
    const { OdooActivityView } = await import('./index');
    render(<OdooActivityView
      activities={[{ id: '1', type: 'call', dueDate: '2026-11-10', state: 'overdue', recordId: 'r1', recordName: 'أحمد' }]}
      activityTypes={[{ key: 'call', label: 'مكالمة' }]}
    />);
    expect(screen.getByText('أحمد')).toBeInTheDocument();
    expect(screen.getByText('مكالمة')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three**

OdooPivotTable: HTML table with grouped headers. Computes aggregates from raw data. OdooGraphView: SVG bar/line/pie. Bar = scaled `<rect>`, line = `<polyline>`, pie = `<path>` arcs. OdooActivityView: CSS grid matrix, colored dots per state, popover on click.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooPivotTable, OdooGraphView, OdooActivityView"
```

---

## Phase 7: Navigation & Chrome (Components 50–52)

### Task 26: OdooSystray, OdooAppSwitcher, OdooUserMenu

**Files:**
- Create: `apps/web/src/components/odoo/navigation/OdooSystray.tsx`
- Create: `apps/web/src/components/odoo/navigation/OdooAppSwitcher.tsx`
- Create: `apps/web/src/components/odoo/navigation/OdooUserMenu.tsx`
- Create: `apps/web/src/components/odoo/navigation/index.ts`
- Create: `apps/web/src/components/odoo/navigation/odoo-navigation.test.tsx`

**Interfaces:**
- Consumes: `OdooAvatar` from `../widgets`, `OdooDropdown` from `../widgets`, `cn()`
- Produces:
  - `OdooSystray(props: { items: Array<{ id: string; icon: ReactNode; badge?: number; onClick: () => void; popover?: ReactNode }>; className?: string })`
  - `OdooAppSwitcher(props: { apps: Array<{ id: string; name: string; icon: ReactNode; href: string; description?: string; color?: string }>; open: boolean; onOpenChange: (open: boolean) => void; className?: string })`
  - `OdooUserMenu(props: { user: { name: string; email?: string; avatar?: string; role?: string }; items?: Array<{ label: string; icon?: ReactNode; onClick: () => void; separator?: boolean }>; onLogout: () => void; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooSystray', () => {
  it('renders icon items with badges', async () => {
    const { OdooSystray } = await import('./index');
    render(<OdooSystray items={[{ id: 'notif', icon: <span data-testid="bell" />, badge: 3, onClick: () => {} }]} />);
    expect(screen.getByTestId('bell')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });
});

describe('OdooAppSwitcher', () => {
  it('renders grid of app tiles', async () => {
    const { OdooAppSwitcher } = await import('./index');
    render(<OdooAppSwitcher open apps={[{ id: '1', name: 'الطلاب', icon: <span />, href: '/students' }]} onOpenChange={() => {}} />);
    expect(screen.getByText('الطلاب')).toBeInTheDocument();
  });

  it('filters apps on search', async () => {
    const { OdooAppSwitcher } = await import('./index');
    const user = userEvent.setup();
    render(<OdooAppSwitcher open apps={[
      { id: '1', name: 'الطلاب', icon: <span />, href: '/students' },
      { id: '2', name: 'المقابلات', icon: <span />, href: '/interviews' },
    ]} onOpenChange={() => {}} />);
    await user.type(screen.getByRole('searchbox'), 'طلاب');
    expect(screen.getByText('الطلاب')).toBeInTheDocument();
    expect(screen.queryByText('المقابلات')).not.toBeInTheDocument();
  });
});

describe('OdooUserMenu', () => {
  it('renders user info and logout', async () => {
    const { OdooUserMenu } = await import('./index');
    render(<OdooUserMenu user={{ name: 'محمد', email: 'test@test.com' }} onLogout={() => {}} />);
    expect(screen.getByText('محمد')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three**

OdooSystray: `role="toolbar"` flex row, badge as absolute-positioned count. OdooAppSwitcher: Dialog/overlay with search + grid of tiles. OdooUserMenu: OdooAvatar trigger + OdooDropdown with user info header.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooSystray, OdooAppSwitcher, OdooUserMenu navigation"
```

---

## Phase 8: Data Display & Workflow (Components 53–55)

### Task 27: OdooStatCard, OdooCountdownTimer, OdooApproval

**Files:**
- Create: `apps/web/src/components/odoo/workflow/OdooStatCard.tsx`
- Create: `apps/web/src/components/odoo/workflow/OdooCountdownTimer.tsx`
- Create: `apps/web/src/components/odoo/workflow/OdooApproval.tsx`
- Create: `apps/web/src/components/odoo/workflow/index.ts`
- Create: `apps/web/src/components/odoo/workflow/odoo-workflow.test.tsx`

**Interfaces:**
- Consumes: `OdooAvatar` from `../widgets`, `cn()`, `TrendingUp`, `TrendingDown`, `Minus` from `lucide-react`
- Produces:
  - `OdooStatCard(props: { label: string; value: string | number; previousValue?: number; trend?: 'up' | 'down' | 'neutral'; icon?: ReactNode; sparkline?: number[]; color?: 'primary' | 'success' | 'warning' | 'danger'; onClick?: () => void; className?: string })`
  - `OdooCountdownTimer(props: { targetDate?: string; mode?: 'countdown' | 'stopwatch'; running?: boolean; onComplete?: () => void; format?: 'full' | 'compact'; showControls?: boolean; className?: string })`
  - `OdooApproval(props: { approvers: Array<{ id: string; name: string; avatar?: string; status: 'pending' | 'approved' | 'refused' | 'delegated'; date?: string }>; currentUserId?: string; onApprove?: () => void; onRefuse?: (reason?: string) => void; readOnly?: boolean; className?: string })`

- [ ] **Step 1: Write failing tests**

```tsx
describe('OdooStatCard', () => {
  it('renders metric value and trend arrow', async () => {
    const { OdooStatCard } = await import('./index');
    render(<OdooStatCard label="الطلاب" value={150} previousValue={120} />);
    expect(screen.getByText('150')).toBeInTheDocument();
    expect(screen.getByText('الطلاب')).toBeInTheDocument();
  });
});

describe('OdooCountdownTimer', () => {
  it('renders countdown in compact format', async () => {
    const { OdooCountdownTimer } = await import('./index');
    const future = new Date(Date.now() + 3600_000).toISOString();
    render(<OdooCountdownTimer targetDate={future} format="compact" />);
    expect(screen.getByText(/:/)).toBeInTheDocument();
  });
});

describe('OdooApproval', () => {
  it('renders approver avatars with status', async () => {
    const { OdooApproval } = await import('./index');
    render(<OdooApproval approvers={[
      { id: '1', name: 'أحمد', status: 'approved' },
      { id: '2', name: 'سارة', status: 'pending' },
    ]} />);
    expect(screen.getByText('أ')).toBeInTheDocument(); // avatar initials
  });

  it('shows approve/refuse buttons for current user', async () => {
    const { OdooApproval } = await import('./index');
    render(<OdooApproval approvers={[{ id: '1', name: 'أحمد', status: 'pending' }]} currentUserId="1" onApprove={() => {}} onRefuse={() => {}} />);
    expect(screen.getByRole('button', { name: /موافقة/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /رفض/ })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
- [ ] **Step 3: Implement all three**

OdooStatCard: Card with large value, label, trend arrow (computed from previousValue), optional SVG sparkline (tiny `<polyline>`). OdooCountdownTimer: `requestAnimationFrame` loop computing remaining time, digit display. OdooApproval: Horizontal avatar list with status icons and connector line, action buttons for current approver.

- [ ] **Step 4: Add exports, run tests, commit**

```bash
git commit -m "feat(web): add OdooStatCard, OdooCountdownTimer, OdooApproval workflow"
```

---

## Phase 9: Form Upgrades

### Task 28: Upgrade Student Profile form

**Files:**
- Modify: `apps/web/src/app/(app)/students/[id]/page.tsx`

**Interfaces:**
- Consumes: `OdooBooleanToggle`, `OdooMany2ManyTags`, `OdooImageUploader`, `OdooPhone`, `OdooEmail`, `OdooGroup`, `OdooSeparator`, `OdooLabel` from `@/components/odoo/{inputs,layout}`

- [ ] **Step 1: Replace `isOrphan` checkbox with `OdooBooleanToggle`**
- [ ] **Step 2: Replace `specialNeeds` and `healthNotes` text fields with `OdooMany2ManyTags` (split/join on `، `)**
- [ ] **Step 3: Wire `OdooImageUploader` into the avatar slot with `localStorage` persistence**
- [ ] **Step 4: Replace phone/email fields with `OdooPhone` and `OdooEmail`**
- [ ] **Step 5: Wrap form sections in `OdooGroup`, add `OdooSeparator` dividers, use `OdooLabel` for field labels**
- [ ] **Step 6: Run existing student page tests + typecheck**
- [ ] **Step 7: Commit**

```bash
git commit -m "feat(web): upgrade Student Profile form with Odoo input primitives"
```

---

### Task 29: Upgrade Casework Interviews & Activity Scheduler

**Files:**
- Modify: `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`
- Modify: `apps/web/src/components/odoo/ActivitySchedulerDialog.tsx`

**Interfaces:**
- Consumes: `OdooBadgeSelect`, `OdooTextarea`, `OdooInput`, `OdooDate`, `OdooPriority`, `OdooStatusbar`

- [ ] **Step 1: Replace interview `outcome` select with `OdooBadgeSelect`**
- [ ] **Step 2: Upgrade interview notes/summary to `OdooTextarea` and `OdooInput`**
- [ ] **Step 3: Add `OdooStatusbar` to interview detail view**
- [ ] **Step 4: Upgrade ActivitySchedulerDialog: summary → `OdooInput`, type → `OdooBadgeSelect`, date → `OdooDate`, add `OdooPriority`**
- [ ] **Step 5: Run existing tests + typecheck**
- [ ] **Step 6: Commit**

```bash
git commit -m "feat(web): upgrade Interviews and ActivityScheduler with Odoo inputs"
```

---

### Task 30: Upgrade Follow-ups Board

**Files:**
- Modify: `apps/web/src/app/(app)/casework/follow-ups/page.tsx`

**Interfaces:**
- Consumes: `OdooBadgeSelect`, `OdooPriority`, `OdooProgressBar`, `OdooConfirmDialog`, `OdooNotification`

- [ ] **Step 1: Replace status/urgency filter controls with `OdooBadgeSelect` and `OdooPriority`**
- [ ] **Step 2: Add `OdooProgressBar` for follow-up progress tracking**
- [ ] **Step 3: Wire delete/archive actions through `OdooConfirmDialog`**
- [ ] **Step 4: Add `OdooNotification` toasts for success/error feedback**
- [ ] **Step 5: Run existing follow-ups tests + typecheck**
- [ ] **Step 6: Commit**

```bash
git commit -m "feat(web): upgrade Follow-ups Board with Odoo widgets"
```

---

## Final Verification

### Task 31: Full test suite & lint pass

- [ ] **Step 1: Run full test suite**

```bash
pnpm --filter @oriachad/web test -- --run
```

- [ ] **Step 2: Run typecheck**

```bash
pnpm --filter @oriachad/web typecheck
```

- [ ] **Step 3: Run lint**

```bash
pnpm --filter @oriachad/web lint
```

- [ ] **Step 4: Verify zero `transition-all` usage**

```bash
grep -r "transition-all" apps/web/src/components/odoo/ && echo "FAIL: found transition-all" || echo "PASS: no transition-all"
```

- [ ] **Step 5: Verify all exports are barrel-accessible**

```bash
# Quick smoke: TypeScript should resolve these imports
echo "import { OdooInput, OdooPriority, OdooStatusbar } from '@/components/odoo/inputs';" > /tmp/smoke.ts
echo "import { OdooGroup, OdooLabel } from '@/components/odoo/layout';" >> /tmp/smoke.ts
echo "import { OdooAvatar, OdooNotificationProvider } from '@/components/odoo/widgets';" >> /tmp/smoke.ts
echo "import { OdooListView } from '@/components/odoo/views';" >> /tmp/smoke.ts
echo "import { OdooSystray } from '@/components/odoo/navigation';" >> /tmp/smoke.ts
echo "import { OdooStatCard } from '@/components/odoo/workflow';" >> /tmp/smoke.ts
```

- [ ] **Step 6: Final commit if any fixes needed**
