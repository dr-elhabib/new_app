# Editable Print Document — Design

Date: 2026-11-23
Status: Proposed (awaiting approval)
Size: Small change (one reusable component + wiring two existing print pages)

## Intent & Why

The app generates official documents from its data (reports, programs). Users
need to **review and lightly edit** a generated document on screen — fix a
name, correct a number, change a sentence, drop a section they don't want —
and then **print it** (the browser's print dialog also offers "Save as PDF").

Today the two target documents already render for print via the shared
`PrintLayout` + `print.css` + `window.print()`, but nothing is editable: the
user prints exactly what the data produced. This adds a light, reusable
"edit-before-print" layer.

## Goals

- A **reusable engine** any print page can adopt, not a one-off.
- **Light inline editing**: in an "Edit" mode, the user can type directly
  anywhere in the document body (names, dates, numbers, sentences, notes).
- **Hide sections**: each marked block has a hide control so it is dropped
  from the printout.
- **Reset**: one action restores the original generated document.
- **Arabic / RTL stays perfect** — the browser renders and prints, so no font
  shaping problems.
- Wire the engine into the two existing print pages:
  - planning-journal report — `app/(app)/planning/journal/print/[report]/page.tsx`
  - weekly program — `app/(app)/program/week/print/page.tsx`

## Non-goals

- No saving edits back to the data/backend — edits are **for this printout
  only** (Reset discards them; closing the page discards them).
- No generation of a stored/archived PDF file, and no PDF library — printing
  (incl. "Save as PDF") is the output.
- No rich editing (no adding/removing whole sections beyond hide, no inserting
  tables/images, no layout/font changes).
- No change to how the documents' data is fetched or to the ministry header.

## Anti-goals (would make this a failure even if it "works")

- Edits silently lost, or the user unsure whether an edit will print.
- Arabic text breaking or reshaping incorrectly in the printout.
- A re-render (toggling edit mode, hiding a block) wiping the user's typed
  edits.
- The toolbar or hide controls appearing in the printed output.

## Constraints

- Next.js 15 / React 19, client components, offline-capable. No new deps.
- `print.css` already hides `[data-shell]` and `.no-print` and sets A4; reuse it.
- React must not reconcile over the user's free-form DOM edits. Therefore edit
  and hide are applied **imperatively to the DOM** (not via React state that
  re-renders the body); only **Reset** re-renders, by remounting the body.

## Approaches considered

- **A — Editable preview (chosen).** Evolve the shared layout into an
  `EditableDocument` wrapper with a toolbar (Edit / Print / Reset) hidden from
  print. In Edit mode the document body becomes `contentEditable`; marked
  blocks show a hide control. Least code, Arabic-safe, no deps, one-line
  adoption per page.
- **B — Field-level editing.** Each document declares exactly which values are
  editable as discrete inputs. More controlled and extensible to *saving*
  edits later, but more work per document and can't "add a note anywhere."
  Rejected for now: heavier, and saving isn't a current goal.
- **C — Real PDF engine (pdf-lib / react-pdf) + PDF editor.** Rejected:
  large effort, notorious Arabic/RTL shaping problems, and contradicts
  "edit then print."

Chosen: **A**.

## The How (decided)

New component `apps/web/src/components/print/EditableDocument.tsx`:

- Props: `{ header: PrintHeader; children: ReactNode }` — same surface as
  `PrintLayout`, so adoption is a near drop-in.
- Renders: the existing ministry header block, then a **body wrapper** (ref'd)
  containing `children`, then a `.no-print` toolbar.
- **Toolbar** (Arabic labels, `.no-print`): `تعديل` (toggle edit mode),
  `طباعة` (print — `window.print()`), `استرجاع` (reset). Edit mode shows a
  visible outline/affordance so the user knows editing is on.
- **Edit mode**: an effect sets `contentEditable` on the body wrapper via the
  ref when `editing` is on. The body `children` are memoized by a `version`
  key so toggling `editing` (toolbar state) does **not** re-render and wipe
  edits.
- **Hide blocks**: a small `DocumentBlock` wrapper component marks a hideable
  section. In edit mode each block shows a hide button that imperatively sets
  the block's `hidden` attribute (no React state → no re-render). Hidden
  blocks collapse to a thin "restore" bar visible only in edit mode; `hidden`
  blocks don't print.
- **Reset**: bump a `version` state → body remounts, restoring original
  content, clearing contentEditable edits, and un-hiding everything; editing
  turns off.

Page wiring: swap `<PrintLayout>` for `<EditableDocument>` in the two target
pages; wrap each table/section the user should be able to drop in a
`<DocumentBlock>`. Data fetching and header stay unchanged. `PrintLayout` and
`print-demo` are left as-is.

Testing: component-level tests (toolbar renders and is `.no-print`; edit
toggle sets `contentEditable`; hide sets `hidden`; reset restores). Follow
TDD during implementation.

## Left to the builder

- Exact toolbar styling/icons (match existing emerald print button).
- The precise "restore" affordance for a hidden block.
- Whether `PrintLayout` is later refactored to delegate to `EditableDocument`
  (not required for this change).
