# Editable Print Document Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users lightly edit a generated document on screen (type anywhere, hide sections) and then print it, via a reusable engine, starting with the planning-journal report and weekly-program pages.

**Architecture:** A new client component `EditableDocument` (near drop-in for the existing `PrintLayout`) renders the ministry header + a body, plus a `.no-print` toolbar (edit / print / reset). Edit mode and block-hiding are applied **imperatively to the DOM** (contentEditable attribute, a CSS class toggle) so React never reconciles over the user's typed edits; **Reset** remounts the body via a `key` bump. A `DocumentBlock` wrapper marks hideable sections and shows its hide/restore controls purely via CSS driven by a `data-editing` ancestor attribute, so it needs no React state.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind, vitest + @testing-library/react (jsdom). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-23-editable-print-document-design.md`

## Global Constraints

- No new npm dependencies.
- No saving edits to data/backend — edits are ephemeral (lost on Reset / page close).
- Arabic/RTL output must stay correct — browser renders and prints; no PDF library.
- Reuse existing `print.css` (hides `[data-shell]` and `.no-print`, sets A4).
- Toolbar and all edit/hide chrome must carry the `no-print` class so they never print.
- Arabic UI labels, verbatim: edit `تعديل`, exit edit `إنهاء التعديل`, print `طباعة`, reset `استرجاع`, hide block `إخفاء`, restore block `استرجاع القسم`.

## Review Focus

- **Printing while edit mode is on** — the contentEditable focus outline must not appear in the printout (screen-only outline). → Task 1 CSS + test that the outline rule is under screen, and toolbar has `no-print`.
- **A hidden block must not print** — hidden blocks disappear entirely from paper, not just on screen. → Task 1 test: hiding a block sets the hidden state and a `@media print` rule removes it.
- **Reset while editing** — reset must both restore original content and leave edit mode off. → Task 1 test.
- **A document with no `DocumentBlock`** (a page that only wraps text, no hideable sections) — must still render, edit, and print without error. → Task 1 test renders children with no block.
- **Toggling edit mode must not wipe hidden/typed state unexpectedly** — toggling edit off then on keeps a block hidden (state lives in the DOM, not React). → Task 1 test.

---

### Task 1: `EditableDocument` + `DocumentBlock` engine

**Files:**
- Create: `apps/web/src/components/print/EditableDocument.tsx`
- Modify: `apps/web/src/components/print/print.css` (add edit-outline + hidden-block + control-visibility rules)
- Test: `apps/web/src/components/print/EditableDocument.test.tsx`

**Interfaces:**
- Consumes: `PrintHeader` from `@oriachad/shared` (fields: `wilaya`, `establishmentName`, `schoolYearLabel`, `documentTitle`, optional `logoUrl`, `stampUrl`, `directorName`).
- Produces:
  - `EditableDocument(props: { header: PrintHeader; children: ReactNode }): JSX.Element`
  - `DocumentBlock(props: { children: ReactNode; label?: string }): JSX.Element`

Behavioral contract:
- Outer container renders the same ministry header block as `PrintLayout` and sets `data-editing="true"` on itself (or a wrapper) when edit mode is on.
- Body is a `<main>` with `ref`, `key={version}`, class `font-arabic`.
- Toolbar (`div.no-print`) has three buttons: toggle-edit (label `تعديل` / `إنهاء التعديل`), `طباعة` (calls `window.print()`), `استرجاع` (reset: sets editing off and bumps `version`).
- Entering edit mode sets `contenteditable="true"` on the `<main>` via `setAttribute` in an effect keyed on `[editing, version]`; leaving sets it to `"false"`.
- `DocumentBlock` renders a wrapper carrying a `data-doc-block` attribute, a `.no-print` hide button (`إخفاء`), the content, and a `.no-print` restore button (`استرجاع القسم`). Hiding toggles a class `doc-block--hidden` on the wrapper via ref (no React state). CSS shows hide/restore buttons only inside a `[data-editing="true"]` ancestor, shows the content when not hidden, shows only the restore bar when hidden, and removes `.doc-block--hidden` entirely under `@media print`.

- [ ] **Step 1: Write the failing tests**

```tsx
// EditableDocument.test.tsx
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

const header = {
  wilaya: 'وهران', establishmentName: 'ثانوية تجريبية',
  schoolYearLabel: '2025/2026', documentTitle: 'تقرير تجريبي',
};

describe('EditableDocument', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renders the document title and children', () => {
    render(<EditableDocument header={header}><p>محتوى</p></EditableDocument>);
    expect(screen.getByText('تقرير تجريبي')).toBeInTheDocument();
    expect(screen.getByText('محتوى')).toBeInTheDocument();
  });

  it('keeps the toolbar out of print', () => {
    render(<EditableDocument header={header}><p>محتوى</p></EditableDocument>);
    const toolbar = screen.getByTestId('doc-toolbar');
    expect(toolbar).toHaveClass('no-print');
  });

  it('toggles contentEditable on the body when editing', async () => {
    render(<EditableDocument header={header}><p>محتوى</p></EditableDocument>);
    const body = screen.getByTestId('doc-body');
    expect(body.getAttribute('contenteditable')).toBe('false');
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    expect(body.getAttribute('contenteditable')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: 'إنهاء التعديل' }));
    expect(body.getAttribute('contenteditable')).toBe('false');
  });

  it('calls window.print when طباعة is clicked', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<EditableDocument header={header}><p>محتوى</p></EditableDocument>);
    await userEvent.click(screen.getByRole('button', { name: 'طباعة' }));
    expect(printSpy).toHaveBeenCalledOnce();
  });

  it('hides a DocumentBlock and keeps it hidden across an edit-mode toggle', async () => {
    render(
      <EditableDocument header={header}>
        <DocumentBlock><table><tbody><tr><td>قسم</td></tr></tbody></table></DocumentBlock>
      </EditableDocument>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    const block = screen.getByTestId('doc-body').querySelector('[data-doc-block]')!;
    await userEvent.click(within(block as HTMLElement).getByRole('button', { name: 'إخفاء' }));
    expect(block).toHaveClass('doc-block--hidden');
    await userEvent.click(screen.getByRole('button', { name: 'إنهاء التعديل' }));
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    expect(block).toHaveClass('doc-block--hidden');
  });

  it('reset restores hidden blocks and leaves edit mode', async () => {
    render(
      <EditableDocument header={header}>
        <DocumentBlock><table><tbody><tr><td>قسم</td></tr></tbody></table></DocumentBlock>
      </EditableDocument>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    const body = screen.getByTestId('doc-body');
    await userEvent.click(within(body.querySelector('[data-doc-block]') as HTMLElement).getByRole('button', { name: 'إخفاء' }));
    await userEvent.click(screen.getByRole('button', { name: 'استرجاع' }));
    expect(body.getAttribute('contenteditable')).toBe('false');
    expect(body.querySelector('.doc-block--hidden')).toBeNull();
    expect(screen.getByRole('button', { name: 'تعديل' })).toBeInTheDocument();
  });

  it('renders and edits with no DocumentBlock present', async () => {
    render(<EditableDocument header={header}><p>فقط نص</p></EditableDocument>);
    await userEvent.click(screen.getByRole('button', { name: 'تعديل' }));
    expect(screen.getByTestId('doc-body').getAttribute('contenteditable')).toBe('true');
  });
});
```

The test file imports `{ EditableDocument, DocumentBlock }` from `'./EditableDocument'`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd apps/web && pnpm vitest run src/components/print/EditableDocument.test.tsx`
Expected: FAIL — module `./EditableDocument` / exports not found.

- [ ] **Step 3: Implement `EditableDocument` and `DocumentBlock` in `apps/web/src/components/print/EditableDocument.tsx`**

Client component (`'use client'`). Signatures exactly as in Interfaces. Reuse the header markup from `PrintLayout` (ministry lines, logo, school-year, title). Requirements:
- Outer wrapper gets `data-editing={editing ? 'true' : undefined}`.
- Toolbar `<div data-testid="doc-toolbar" className="no-print …">` with the three buttons; match the existing emerald print-button styling from `PrintLayout`.
- `<main ref={bodyRef} key={version} data-testid="doc-body" className="w-full font-arabic">{children}</main>`.
- `useEffect(() => bodyRef.current?.setAttribute('contenteditable', editing ? 'true' : 'false'), [editing, version])`.
- `reset = () => { setEditing(false); setVersion(v => v + 1); }`.
- `DocumentBlock`: wrapper `<div data-doc-block ref={ref}>` with an `إخفاء` button (`.no-print`, calls `ref.current.classList.add('doc-block--hidden')`), a content div holding `children`, and an `استرجاع القسم` button (`.no-print`, removes the class). Optional `label` shown in the restore bar.

- [ ] **Step 4: Add CSS to `apps/web/src/components/print/print.css`**

Add screen + print rules (as a code block only because exact selectors matter):

```css
/* edit mode: visible outline on screen only */
[data-editing="true"] [data-testid="doc-body"] { outline: 2px dashed #10b981; outline-offset: 4px; }

/* block hide/restore controls: only inside edit mode */
[data-doc-block] .doc-hide-btn,
[data-doc-block] .doc-restore-btn { display: none; }
[data-editing="true"] [data-doc-block] .doc-hide-btn { display: inline-flex; }
[data-editing="true"] .doc-block--hidden .doc-restore-btn { display: inline-flex; }
.doc-block--hidden .doc-block__content { display: none; }

@media print {
  .doc-block--hidden { display: none !important; }
  [data-testid="doc-body"] { outline: none !important; }
}
```

(Class names `doc-hide-btn`, `doc-restore-btn`, `doc-block__content` must match the component markup.)

- [ ] **Step 5: Run the tests to verify they pass**

Run: `cd apps/web && pnpm vitest run src/components/print/EditableDocument.test.tsx`
Expected: PASS (all tests).

- [ ] **Step 6: Typecheck**

Run: `cd apps/web && pnpm typecheck`
Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/components/print/EditableDocument.tsx apps/web/src/components/print/EditableDocument.test.tsx apps/web/src/components/print/print.css
git commit -m "feat(print): add EditableDocument engine for edit-before-print"
```

---

### Task 2: Wire the two print pages to the engine

**Files:**
- Modify: `apps/web/src/app/(app)/planning/journal/print/[report]/page.tsx`
- Modify: `apps/web/src/app/(app)/program/week/print/page.tsx`

**Interfaces:**
- Consumes: `EditableDocument`, `DocumentBlock` from Task 1.
- Produces: nothing new (page wiring only).

These are client pages that fetch via `apiFetch` + `useParams`/`useSearchParams`; the repo has no unit tests for them, so this task is verified by typecheck, lint, and a browser preview check (matching the existing pattern).

- [ ] **Step 1: Swap the layout in the journal report page**

Replace `import { PrintLayout }` with `import { EditableDocument, DocumentBlock }` and render `<EditableDocument header={…}>` in place of `<PrintLayout>`. Wrap the summary table and the entries table each in their own `<DocumentBlock>`. Keep data fetching, the `header`/`documentTitle`, and table markup unchanged.

- [ ] **Step 2: Swap the layout in the weekly program page**

Same swap; wrap the week table in a single `<DocumentBlock>`. Keep everything else unchanged.

- [ ] **Step 3: Typecheck and lint**

Run: `cd apps/web && pnpm typecheck && pnpm lint`
Expected: no errors.

- [ ] **Step 4: Verify in the browser preview**

Start the dev server (`preview_start` with the web app), open each print route, and confirm: the toolbar shows and is not part of the page body; `تعديل` makes text editable and shows the outline; `إخفاء` drops a block and it is gone from the print preview; `استرجاع` restores; `طباعة` opens the print dialog with Arabic rendered correctly and no toolbar/outline on paper.

- [ ] **Step 5: Commit**

```bash
git add "apps/web/src/app/(app)/planning/journal/print/[report]/page.tsx" "apps/web/src/app/(app)/program/week/print/page.tsx"
git commit -m "feat(print): wire journal report and weekly program to EditableDocument"
```

---

## Self-Review

- **Spec coverage:** reusable engine (Task 1), light inline editing (Task 1 contentEditable), hide sections (Task 1 DocumentBlock), reset (Task 1), ephemeral/no-save (no persistence anywhere), Arabic via browser (no PDF lib), two pages wired (Task 2). All covered.
- **Type consistency:** `EditableDocument({ header, children })` and `DocumentBlock({ children, label? })` used identically in Task 2. `doc-body`, `doc-toolbar`, `data-doc-block`, `doc-block--hidden`, `doc-block__content`, `doc-hide-btn`, `doc-restore-btn` are consistent between component and CSS.
- **Review Focus:** print-outline, hidden-block-print, reset-while-editing, no-block document, and edit-toggle persistence each have a test or an explicit CSS rule in Task 1.
- **Proportion:** plan is mostly the test contract (the decisions the implementer can't make alone) + signatures; bodies are left to the implementer except the CSS selectors and the test assertions, which are exact values.
