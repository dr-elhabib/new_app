# Typst pilot — official activity report — design

Date: 2026-12-01 · Area: `packages/shared`, `apps/api` (journal), `apps/web` (planning/journal) · Status: draft for approval

## Intent

Advisers print official documents and need the screen to match the printer exactly, while still
correcting any text before printing. The HTML print engine cannot guarantee page-exact output
(Paged.js broke on right-to-left text). This pilot moves **one document — the official activity
report (monthly / term / annual, secondary and middle school)** — to **Typst**: the backend lays the
report out as a real PDF, the screen shows those exact pages, and the adviser **clicks any item on
the page, edits it in a small rich-text box, and the pages recompile**. If the pilot works, the other
12 documents follow the same path.

## Decisions taken with the user

- Typst replaces HTML layout for this document; editing happens through the UI, never Typst code.
- **Edit model:** click any item on the page preview → an anchored rich-text editor opens on it →
  the pages recompile. Every item is editable, including titles and computed numbers; an
  overridden number is marked and can be restored.
- **Compile on the backend** (approach A): the API runs Typst through its Node binding.
- Pilot features chosen: **live preview while typing**, **Tab / Shift+Tab to next / previous
  item**, **undo / redo / restore** (per item and whole report, with change markers and a
  changes list), **exact PDF download and print** from the same compiled PDF.
- Not chosen for the pilot: autosave/versions, copy from last month, remembered defaults, ready
  phrases.

## Goals

1. A new page shows the official report as exact A4 page images compiled by Typst, Arabic RTL.
2. Hovering an editable item outlines it; clicking opens an anchored editor (bold, italic,
   underline, bullet list, line break). Enter (without Shift) applies, Shift+Enter is a line
   break, Esc cancels.
3. While the editor is open, the pages recompile ~400 ms after typing stops (live preview).
4. Tab / Shift+Tab moves the editor to the next / previous item in reading order (page, then
   top-to-bottom, then right-to-left).
5. Undo / redo (Ctrl+Z / Ctrl+Y and Ctrl+Shift+Z) over applied edits; «استرجاع القيمة» per item;
   «استرجاع الكل» for the report. Edited items get a subtle marker; a side panel lists changes and
   jumps to them.
6. A side panel also offers show/hide per section (cover, each axis, signatures).
7. «تحميل PDF» downloads, «طباعة» prints — both from the same compiled PDF as the preview.

## Non-goals

- Persisting edits (they live for the session, as edits do today). *Claude's call, from the
  user not choosing autosave.*
- The other 12 documents; the daily report (it keeps its HTML page).
- Offline compilation (browser WebAssembly compiler) — possible later behind the same interface.
- Page setup controls (orientation, margins, scale) — the template is A4 portrait like the
  official form.
- Removing the existing HTML report page (it stays until the pilot is accepted).

## Anti-goals

- User text can ever be interpreted as Typst code (template injection).
- Another adviser's data reachable through the new endpoint.
- The preview, the download and the printout differ.
- Typing freezes the API for other users.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Typst in the API via `@myriaddreamin/typst-ts-node-compiler`** | Native addon in-process, warm compiler, one compile yields pages + positions + PDF; needs the musl binary in the Alpine image; printing needs the server | **Chosen** |
| B. `typst` CLI spawned per compile | Simple install, but a process + two runs (compile, query) per update — too slow for live preview | Rejected |
| C. Browser compile (typst.ts WASM, cached) | Offline + no server load, but ~28 MB module, slow on old PCs; app has no offline shell today so no offline gain yet | Later, behind the same interface |

## Design

### Contract (`packages/shared`, new `schemas/typst-report.ts`)

```ts
// Rich text kept as data, never as markup.
export type RichRun = { text: string; bold?: boolean; italic?: boolean; underline?: boolean };
export type RichBlock = { kind: 'p' | 'li'; runs: RichRun[] };
export type RichText = RichBlock[];

export const reportEditsSchema; // z.object({
//   overrides: z.record(fieldId, richTextSchema)   // ≤ 300 entries
//   hidden: z.array(sectionId)                       // ≤ 20
// })
// limits: fieldId /^[a-z0-9.\-]{1,80}$/, ≤ 50 blocks per field, run text ≤ 2000 chars,
//         total text ≤ 20 000 chars.
export const renderReportRequestSchema; // { period?: string; edits: ReportEdits }

export interface FieldBox { id: string; page: number; x: number; y: number; w: number; h: number } // pt
export interface RenderedReportView {
  pages: string[];          // one SVG document per page
  pageSize: { w: number; h: number }; // pt (A4 595.28 × 841.89)
  fields: FieldBox[];
  defaults: Record<string, RichText>; // current value of every field before overrides
}
```

`defaults` lets the editor open with the current text of any item (computed or template text)
and lets «استرجاع القيمة» show what will come back.

### API (`apps/api/src/journal/` + new `apps/api/src/typst/`)

- `POST /api/journal/official-reports/:kind/render` (kind = monthly | term | annual) — body
  `renderReportRequestSchema`, `@AllowPreviousYear()`, tenant-scoped. Returns `RenderedReportView`.
- `POST /api/journal/official-reports/:kind/pdf` — same body, returns `application/pdf`
  (`Content-Disposition: attachment; filename*=UTF-8''<arabic title>.pdf`).
- POST (not GET) because edits are a body; both are read-only (no rows written).
- Controller: Zod pipes, `ParseKind`, one delegate each (layering rules unchanged).
- `TypstReportService.render(scope, kind, req)`:
  1. `OfficialReportService.build(scope, kind, period)` (existing, owner-scoped) + print header.
  2. Build the **template input** — one JSON object: report view, header, edits, labels — pure
     function `toTemplateInput(...)`, unit-tested.
  3. `TypstRenderer.compile(input)` → `{ pages, fields, defaults, pdf? }`.
- `TypstRenderer` (`apps/api/src/typst/typst-renderer.ts`) owns the Node compiler:
  - One `NodeCompiler` per worker, created with the fonts in `apps/api/assets/fonts/`
    (Cairo static TTF, regular + bold — SIL OFL; **WOFF2 is not usable by Typst**) and the
    template workspace `apps/api/src/typst/templates/`.
  - **Runs in a `node:worker_threads` worker** (one worker, FIFO queue, no new dependency):
    `compile` is a synchronous native call and must not block the API event loop (anti-goal).
  - Input is passed as `inputs: { data: JSON.stringify(input) }`; the template reads
    `json(bytes(sys.inputs.data))`. **User text never enters template source.**
  - Outputs: SVG split per page; field boxes from `query(selector: <oria-field>)`; PDF via
    `pdf(...)` only for the pdf endpoint.
  - Compile errors → `AppError(ErrorCode.INTERNAL)`-style code (add `RENDER_FAILED` to shared
    `ErrorCode` if none fits), logged with ids only (no report text — privacy rule).
- Dependencies: `@myriaddreamin/typst-ts-node-compiler@0.7.0` exact; the Alpine image needs the
  `linux-x64-musl` optional package (Dockerfile note + check).

### Template (`apps/api/src/typst/templates/official-report.typ`)

- Reproduces today's report (cover, sub-header, 5 axes, free-text sections, signatures, middle-
  school variant) as A4 portrait, `set text(font: "Cairo", lang: "ar", dir: rtl, size: 11pt)`,
  margins 15mm × 12mm, tables with `table.header(repeat: true)`.
- **Every printable text goes through one helper** `field(id, default)`:
  - looks up `edits.overrides.at(id, default: none)`; renders the override RichText (via
    `strong`/`emph`/`underline`/list functions built from data) or the default;
  - wraps the result so its position and size are recorded: `metadata((id: id, page, x, y, w, h))`
    labelled `<oria-field>` (position from `here().position()`, size from `measure`);
  - default values (computed numbers, labels, titles) are emitted into `defaults`.
- Sections are wrapped in `section(id, body)`; hidden sections (`edits.hidden`) render nothing.
- Field ids are stable, readable paths: `cover.center`, `cover.date`, `axis4.comment`,
  `sector.r3.c2`, `sign.place` …; a table of all ids lives at the top of the template.
- Free-text sections print ruled blank lines when empty (as today) and the typed text when set.

### Web (`apps/web`)

- New route `/planning/journal/typst/[report]` (pilot). The existing print page gains a link
  «النسخة الجديدة (تجريبية)»; Documents Center unchanged. *Claude's call: keep the old page
  until the pilot is accepted.*
- `services/typst-report.service.ts`: `render(kind, period, edits, signal)`, `pdf(kind, period, edits)`.
- `useReportEdits` — reducer: `{ overrides, hidden, past[], future[] }`, actions apply / restore /
  restoreAll / toggleSection / undo / redo; pure and unit-tested.
- `useRenderedReport(kind, period, edits)` — calls render with `AbortController`; keeps showing
  the last good pages while a new render is in flight (no flicker); error state with retry.
- `PageCanvas` — pages as `<img src="data:image/svg+xml…">` (or inline SVG) at a zoom that fits
  the width; an absolutely positioned overlay of `<button>` hit areas from `fields`
  (pt → px with the page scale; logical properties for RTL); hover outline; edited marker.
- `FieldEditor` — anchored popover over the clicked field: a small contentEditable-based editor
  that reads/writes `RichText` (B, I, U, list), live-preview via a draft override (debounced
  400 ms), Enter applies, Esc cancels (restores pre-edit value), Tab / Shift+Tab move.
- `ReportSidePanel` — sections show/hide, changes list (jump to field), «استرجاع الكل»,
  «تحميل PDF», «طباعة».
- Print: fetch the PDF blob → hidden `<iframe>` → `contentWindow.print()`; fallback opens the
  PDF in a new tab if the browser blocks iframe printing.

## Constraints

- AGENTS.md and both clean-code skills bind (layering, tenant scope on every query, Zod at the
  edge, shared contract, no `any`, no suppressions, RTL logical properties, real buttons).
- Rebuild `packages/shared` before checking api/web.
- Definition of Done for shared, api and web.
- Tenant isolation e2e test: adviser B cannot render adviser A's report (same as GET).
- No report text in logs.

## Risks to verify early (task 1 spike gate)

1. The musl/gnu native binary loads in dev (Linux x64) and in the Alpine image.
2. Arabic shaping, RTL tables and mixed digits look right with Cairo in Typst.
3. Position query returns usable boxes for fields inside tables.
4. Compile time for a full report < 150 ms warm on the dev machine (live preview budget).

If 1–3 fail, stop and report before building the editor.

## Builder calls (settled by Claude after the builder check)

- **C1 Compile queue.** One worker, latest-wins per user: a queued job is dropped when a newer job
  from the same user arrives; the client also aborts superseded requests. Compile timeout 5 s →
  the worker is terminated and recreated, the request fails with the render error. No extra rate
  limit in the pilot; pool size stays 1 unless the risk-4 measurement fails.
- **C2 Overriding a number changes only its printed text.** Totals and other cells keep their
  computed values; the changes list makes overrides visible.
- **C3 Field ids are semantic where data allows** (`sector.<levelCode>.<streamCode>.<column>`,
  `care.<levelCode>.<column>`, `activity.<taskId>.<column>`), positional only for fixed template
  rows. Edits are cleared when the kind or period changes; overrides whose id no longer exists
  are ignored silently.
- **C4 Rich-text capability per field.** `FieldBox` gains `rich: 'inline' | 'block'`. Titles,
  labels and table cells are `inline` (bold / italic / underline, no lists, no line breaks);
  free-text sections and cover paragraphs are `block` (adds bullet lists and line breaks). The
  schema enforces it server-side: lists or multiple blocks on an inline field → validation error.
- **C5 Access.** The POST endpoints copy the existing GET `official-reports/:kind` guards exactly
  (adviser scope + `@AllowPreviousYear()`).
- **C6 Native binary.** The API image is `node:22-alpine` (musl): depend on the main package and
  make sure `linux-x64-musl` is installed in the image; dev and test machines use `linux-x64-gnu`.
  Renderer tests run for real (no skips).
- **C7 Spike gate.** Any of risks 1–3 failing — including table fields only — stops the pilot and
  is reported to the user before the editor is built.
- **C8 Digits** follow the current HTML report exactly (Western digits).

## Left to the builder

SVG embedding method; exact debounce; popover placement rules; marker styling; the worker
message protocol; how per-page SVG is split from the compiler output.
