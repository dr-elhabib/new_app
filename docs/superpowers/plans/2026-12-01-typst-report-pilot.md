# Typst Report Pilot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The official activity report is laid out by Typst in the API and shown as exact page images that the adviser edits by clicking items on the page, with live recompiles, undo/redo, and PDF download/print from the same compile.

**Architecture:** The API owns one Typst `NodeCompiler` inside a `worker_threads` worker. A pure `toTemplateInput` builds every printable text as a `RichText` value keyed by a stable field id (defaults, then overrides) and the data-only template lays them out, recording each field's box as `<oria-field>` metadata. The web app renders the per-page SVGs, overlays click targets from the boxes, and keeps edits in a client reducer.

**Tech Stack:** NestJS 10, Zod, `@myriaddreamin/typst-ts-node-compiler@0.7.0`, Typst template language, Next.js 15 / React 19, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-01-typst-report-pilot-design.md` (approved). Its "Builder calls" C1–C8 bind.

**Spec amendment (user informed 2026-12-01):** fonts are not downloaded. Task 1 converts the app's own Cairo WOFF2 files (`apps/web/src/app/fonts/cairo-{arabic,latin}-{400,700}.woff2`) to TTF with fontTools; the Latin half is renamed to family `Cairo Latin`; the template uses `font: ("Cairo", "Cairo Latin")`.

**Design refinement (Claude, from the spec's "defaults" contract):** the template draws **every** text from `input.values[fieldId]`; titles and labels are defaults defined in TypeScript (`report-labels.ts`), never literals in the template. This makes `defaults` complete and keeps the template data-only.

## Global Constraints

- AGENTS.md binds; read `.claude/skills/clean-code-backend/SKILL.md` for `apps/api/**`, `.claude/skills/clean-code-frontend/SKILL.md` for `apps/web/**`, both for `packages/shared/**`.
- Rebuild shared before checking api/web: `pnpm --filter @oriachad/shared build`.
- No `any`, no `as unknown as`, no `@ts-ignore`/`@ts-expect-error`/`eslint-disable`, no `.skip`/`.only`.
- `@myriaddreamin/typst-ts-node-compiler` pinned exactly `0.7.0` in `apps/api/package.json`; imported only in `apps/api/src/typst/typst.worker.ts`.
- User text reaches Typst only inside `inputs.data` JSON; never concatenated into template source.
- Endpoints: `POST /api/journal/official-reports/:kind/render` → `RenderedReportView`; `POST /api/journal/official-reports/:kind/pdf` → `application/pdf`; kinds `monthly|term|annual`, else `NOT_FOUND`; same guards as `GET official-reports/:kind` (`@AdviserScoped()` controller + `@AllowPreviousYear()`).
- Limits: field id `/^[a-z0-9.\-]{1,80}$/`; ≤ 300 overrides; ≤ 50 blocks per field; run text ≤ 2000 chars; total override text ≤ 20 000 chars; ≤ 20 hidden sections.
- Rich capability (C4): `inline` = one `p` block, runs with bold/italic/underline only; `block` adds `li` blocks and multiple blocks.
- Compile queue (C1): one worker; latest-wins per key (`adviserId`); timeout 5000 ms → terminate + recreate worker, request fails with `RENDER_FAILED`.
- Template: A4 portrait, margins `15mm` (top/bottom) × `12mm` (sides), `set text(font: ("Cairo", "Cairo Latin"), lang: "ar", dir: rtl, size: 11pt)`, tables `table.header(..., repeat: true)`, Western digits (C8).
- Edits clear on kind/period change; unknown override ids ignored silently (C3).
- No report text in logs (ids only).
- Web: logical properties, real `<button>`s with accessible names, services own `apiFetch`, component files ≤ ~250 lines.
- Arabic copy: «النسخة الجديدة (تجريبية)», «تحميل PDF», «طباعة», «استرجاع القيمة», «استرجاع الكل», «إظهار الأقسام», «التعديلات», «جارٍ تحديث الصفحات…», «تعذر تجهيز التقرير.», «إعادة المحاولة», «تطبيق», «إلغاء».
- Definition of Done per touched package: `pnpm --filter @oriachad/<pkg> typecheck && … lint && … test`; failures may not exceed the baseline (shared 6, api 14, web 1 before this branch).
- One test file: `pnpm --filter <pkg> exec vitest run <path>`.

## Review Focus

1. An override for a field that disappears after a data change (row removed) — ignored, render succeeds (Task 4 test `ignores unknown override ids`).
2. A list or second paragraph sent for an `inline` field (crafted request) — 400 `VALIDATION`, nothing compiled (Task 5 test `rejects block content on inline fields`).
3. Text containing Typst syntax (`#import`, `]`, `$`, `\`, `<label>`) — printed literally (Task 4 test `renders typst syntax literally`).
4. Typing fast: five renders in 100 ms from one adviser — only the last compiles; earlier calls resolve as superseded (Task 3 test `latest-wins per key`).
5. Adviser B requesting A's report render/pdf — data is B's own (scope), never A's (Task 5 e2e `tenant isolation`).

---

## File structure

| File | Responsibility |
|---|---|
| `packages/shared/src/schemas/typst-report.ts` (+test) | RichText, edits, render request schemas; FieldBox, RenderedReportView types |
| `packages/shared/src/errors.ts` | + `RENDER_FAILED` |
| `apps/api/assets/fonts/*.ttf`, `apps/api/assets/fonts/README.md`, `apps/api/scripts/convert-fonts.py` | Cairo TTF converted from the web app's WOFF2 |
| `apps/api/src/typst/typst.worker.ts` | worker entry: owns `NodeCompiler`, compiles, returns svg/fields/pdf |
| `apps/api/src/typst/typst-renderer.ts` (+test) | Nest provider: worker lifecycle, latest-wins queue, timeout, SVG page split |
| `apps/api/src/typst/typst.module.ts` | exports `TypstRenderer` |
| `apps/api/src/typst/templates/oria.typ` | `field()`, `section()`, rich-text rendering helpers |
| `apps/api/src/typst/templates/official-report.typ` | the report layout (data-only) |
| `apps/api/src/journal/report-labels.ts` | Arabic titles/labels as default values |
| `apps/api/src/journal/report-template-input.ts` (+test) | `toTemplateInput`, field ids, capabilities, override merge/validation |
| `apps/api/src/journal/typst-report.service.ts` (+test) | render/pdf use cases |
| `apps/api/src/journal/journal.controller.ts`, `journal.module.ts` | two POST routes, wiring |
| `apps/api/test/typst-report.e2e.test.ts` | HTTP e2e |
| `apps/web/src/services/typst-report.service.ts` | `render`, `pdf` |
| `apps/web/src/app/(app)/planning/journal/typst/[report]/page.tsx` | route |
| `…/typst/[report]/_components/useReportEdits.ts` (+test) | edits reducer with history |
| `…/_components/useRenderedReport.ts` (+test) | render lifecycle, abort, keep last pages |
| `…/_components/PageCanvas.tsx` (+test) | page images + field overlay |
| `…/_components/FieldEditor.tsx`, `rich-text-dom.ts` (+tests) | anchored editor, RichText ↔ DOM |
| `…/_components/ReportSidePanel.tsx` (+test) | sections, changes, restore all, PDF, print |
| `apps/web/src/lib/print-pdf.ts` | print a PDF blob via hidden iframe (fallback new tab) |

---

### Task 1: Spike gate — Typst runs, Arabic renders, table boxes, speed

**Files:** Modify `apps/api/package.json`, `pnpm-workspace.yaml` (or `.npmrc`) for `supportedArchitectures` (`os: [current, linux]`, `cpu: [current, x64]`, `libc: [current, musl]`), `pnpm-lock.yaml`. Create `apps/api/scripts/convert-fonts.py`, `apps/api/assets/fonts/{Cairo-Regular,Cairo-Bold,CairoLatin-Regular,CairoLatin-Bold}.ttf`, `apps/api/assets/fonts/README.md` (source + OFL note), `apps/api/src/typst/templates/oria.typ`, `apps/api/src/typst/spike.typ`, `apps/api/src/typst/typst-spike.test.ts`.

**Interfaces — Produces:** `oria.typ` exporting `field(id, value, rich: "inline" | "block")` and `section(id, hidden, body)`; `rich(value)` renders a RichText JSON array (`p`/`li` blocks, runs with `bold`/`italic`/`underline`) using `strong`/`emph`/`underline`/`list` — **text via `[#run.text]`-free construction only, i.e. `text(run.text)`**, never `eval`.

- [ ] **Step 1:** install `pnpm --filter @oriachad/api add @myriaddreamin/typst-ts-node-compiler@0.7.0 --save-exact`; confirm the musl package is in the lockfile (`grep linux-x64-musl pnpm-lock.yaml`).
- [ ] **Step 2:** `convert-fonts.py` (fontTools + brotli): read the four WOFF2, write TTF; rename the Latin files' family to `Cairo Latin` (name IDs 1, 4, 6, 16). Run it; commit the TTFs.
- [ ] **Step 3: Failing test** `typst-spike.test.ts` (real compiler, no mocks): compile `spike.typ` with `inputs.data` = JSON containing an Arabic paragraph with Western digits, a 3×3 table whose cells use `field("t.r<i>.c<j>", …)`, a `block` field with a 2-item list, and a value `"#import \"x\": * ] $ \\ <l>"`.
  - `svg` split gives exactly 1 page; `query('<oria-field>')` returns 11 boxes, each `{id, page: 1, x, y, w, h}` with `w > 0`, `h > 0`, all inside the A4 page (595.28 × 841.89 pt);
  - table cell boxes are ordered right-to-left within a row (`x` of `c1` > `x` of `c2`);
  - compile succeeds with the Typst-syntax value (no error diagnostics);
  - warm compile (2nd–6th compile of the same doc, inputs varied) median < 150 ms (log the numbers).
- [ ] **Step 4:** implement `oria.typ` + `spike.typ` until green. Field boxes: `context` + `here().position()` for the origin and `measure(body)` for size; adjust for RTL so `x` is the box's left edge.
- [ ] **Step 5:** export the spike PDF to `apps/api/test-artifacts/` (git-ignored) and render PNG with `pdftoppm -r 80`; attach the PNG path in the report for the controller's visual check (Arabic joining, RTL table, digits).
- [ ] **Step 6:** commit `feat(api): Typst compiler spike with Arabic fonts and field boxes`.

**Gate (controller):** risks 1–4 of the spec. Any failure → stop and report to the user (C7).

### Task 2: Shared contract

**Files:** Create `packages/shared/src/schemas/typst-report.ts` (+ `.test.ts`), export from `packages/shared/src/index.ts`; Modify `packages/shared/src/errors.ts` (+ `RENDER_FAILED`, Arabic message «تعذر تجهيز التقرير.» wherever messages live).

**Interfaces — Produces:**
```ts
export const richRunSchema, richBlockSchema, richTextSchema; // types RichRun, RichBlock, RichText
export const FIELD_ID_PATTERN = /^[a-z0-9.\-]{1,80}$/;
export const reportEditsSchema;          // { overrides: Record<id, RichText>; hidden: string[] } with all limits
export type ReportEdits = z.infer<typeof reportEditsSchema>;
export const renderReportRequestSchema;  // { period?: string (trim,1..10); edits: ReportEdits }
export type RenderReportRequest = z.infer<…>;
export type FieldCapability = 'inline' | 'block';
export interface FieldBox { id: string; page: number; x: number; y: number; w: number; h: number; rich: FieldCapability }
export interface RenderedReportView { pages: string[]; pageSize: { w: number; h: number }; fields: FieldBox[]; defaults: Record<string, RichText> }
export function plainText(value: RichText): string; // joins runs; blocks with '\n'
```
- [ ] Tests: valid edits parse; each limit rejects at limit+1 (301 overrides, 51 blocks, 2001-char run, 20 001 total chars, 21 hidden, bad id `A B`); `plainText` joins as specified.
- [ ] FAIL → implement → PASS; build shared; typecheck/lint/test shared; commit `feat(shared): Typst report render contract`.

### Task 3: Worker renderer with latest-wins queue

**Files:** Create `apps/api/src/typst/typst.worker.ts`, `typst-renderer.ts`, `typst.module.ts`, `typst-renderer.test.ts`.

**Interfaces:**
- Consumes: Task 1 fonts/templates; Task 2 `FieldBox`.
- Produces:
  ```ts
  export interface CompileJob { key: string; template: string; data: unknown; pdf: boolean }
  export interface CompileOutput { pages: string[]; fields: Array<Omit<FieldBox, 'rich'> & { rich: FieldCapability }>; pageSize: { w: number; h: number }; pdf?: Buffer }
  export class SupersededError extends Error {}
  @Injectable() export class TypstRenderer implements OnModuleDestroy {
    compile(job: CompileJob): Promise<CompileOutput>; // rejects SupersededError when a newer job with the same key replaced it while queued
  }
  ```
  Worker fields metadata carries `rich`. Compile errors → `AppError(ErrorCode.RENDER_FAILED)` (log template name + key only).
- [ ] Tests (real worker, `spike.typ`): compiles and returns pages/fields; `latest-wins per key` (5 jobs same key enqueued while one runs → first and last resolve, middle three reject `SupersededError`); different keys all resolve in FIFO order; `timeout restarts the worker` (inject `timeoutMs: 50` via constructor option and a template that loops — e.g. a large `range` sum — → `RENDER_FAILED`, then a normal job succeeds); `pdf: true` returns bytes starting `%PDF`.
- [ ] FAIL → implement → PASS; api typecheck/lint/test; commit `feat(api): Typst renderer in a worker with latest-wins queue`.

### Task 4: Template input, labels and the report template

**Files:** Create `apps/api/src/journal/report-labels.ts`, `report-template-input.ts` (+test), `apps/api/src/typst/templates/official-report.typ`, `apps/api/test/typst-template.test.ts`.

**Interfaces:**
- Consumes: `OfficialReportView` (existing), `PrintHeader`, Task 2 types.
- Produces:
  ```ts
  export interface TemplateInput { schoolType: 'SECONDARY' | 'MIDDLE'; kind: OfficialReportKind; hidden: string[]; values: Record<string, RichText>; caps: Record<string, FieldCapability>; rows: TemplateRows }
  export function buildDefaults(view: OfficialReportView, header: PrintHeader, kind: OfficialReportKind): { values: Record<string, RichText>; caps: Record<string, FieldCapability>; rows: TemplateRows };
  export function applyOverrides(defaults: …, edits: ReportEdits): TemplateInput; // unknown ids ignored; throws AppError(VALIDATION, {fieldId}) for block content on inline fields
  export const SECTION_IDS: readonly string[]; // 'cover','sector','information','guidance','care','evaluation','free-text','signatures'
  ```
  `TemplateRows` lists the ids of dynamic rows in order (so the template can iterate). Field ids per C3 (`sector.<levelCode>.<streamCode>.<column>`, `care.<levelCode>.<column>`, `activity.<taskId>.<column>`, fixed ones like `cover.center`, `cover.date`, `title.main`, `axis2.heading`, `free.comment`, `free.difficulties`, `sign.place`, `sign.date`).
- The template reproduces the current HTML report (read `apps/web/src/app/(app)/planning/journal/print/[report]/_components/*` and its tests for structure, headings, columns, middle-school variant, ruled blank lines for empty free-text fields) using only `values`/`rows`.
- [ ] Unit tests (`report-template-input.test.ts`): defaults contain `title.main` and one value per sector cell; numbers render as Western-digit strings; `ignores unknown override ids`; override replaces default; `block content on inline field` throws VALIDATION; hidden passes through; middle-school builds `1AM…4AM` rows.
- [ ] Template tests (`typst-template.test.ts`, real compiler via a direct `NodeCompiler` in the test, not the worker): secondary monthly fixture → fields include `cover.center`, a `sector.*` cell, `free.comment`, `sign.place`; hiding `cover` removes `cover.*` boxes; `renders typst syntax literally` (override with `#import "x": *` compiles without error and the PDF text — via `pdftotext` if available, else the field's `query` value — contains it literally); middle-school fixture compiles; page count ≥ 2 for the secondary fixture (cover on its own page, as today).
- [ ] FAIL → implement → PASS; export a fixture PDF+PNG to `apps/api/test-artifacts/` for the controller's visual comparison with the HTML report; commit `feat(api): official report Typst template and input builder`.

### Task 5: Render and PDF endpoints

**Files:** Create `apps/api/src/journal/typst-report.service.ts` (+test), `apps/api/test/typst-report.e2e.test.ts`; Modify `journal.controller.ts`, `journal.module.ts` (import `TypstModule`, `ProfileModule`).

**Interfaces:**
- Produces: `TypstReportService.render(scope: OwnerScope, kind: OfficialReportKind, req: RenderReportRequest): Promise<RenderedReportView>`; `.pdf(scope, kind, req): Promise<{ bytes: Buffer; filename: string }>`; header via `ProfileService.getPrintHeader(scope.adviserId, scope.yearId)` with `documentTitle` = the official title for the kind; `SupersededError` → `AppError(ErrorCode.CONFLICT)` (client ignores it because it aborted).
- Controller: two `@Post` routes, `@AllowPreviousYear()`, `@HttpCode(200)`, `ZodValidationPipe(renderReportRequestSchema)`, kind guard → `NOT_FOUND`; pdf route sets `Content-Type: application/pdf` and `Content-Disposition: attachment; filename*=UTF-8''<encoded>` (controller-only HTTP concern).
- [ ] Service unit test (mocked collaborators): composes defaults + overrides, passes `key = String(scope.adviserId)`, maps `defaults` from `buildDefaults` values.
- [ ] E2E: render 200 with `pages.length ≥ 1`, `fields` non-empty, `defaults['title.main']`; pdf 200 starts `%PDF` with the header; unknown kind 404; invalid body 400; `rejects block content on inline fields` 400; `tenant isolation` (adviser B's render shows B's establishment name in `defaults['cover.establishment']`, never A's); previous-year header accepted like GET.
- [ ] FAIL → implement → PASS; api DoD; commit `feat(api): render and PDF endpoints for the Typst report`.

### Task 6: Web service and edits reducer

**Files:** Create `apps/web/src/services/typst-report.service.ts`, `…/typst/[report]/_components/useReportEdits.ts` (+test).

**Interfaces — Produces:**
```ts
export const typstReportService = {
  render(kind: OfficialReportKind, req: RenderReportRequest, signal?: AbortSignal): Promise<RenderedReportView>,
  pdf(kind: OfficialReportKind, req: RenderReportRequest): Promise<Blob>,
};
export interface EditsState { edits: ReportEdits; past: ReportEdits[]; future: ReportEdits[] }
export type EditsAction =
  | { type: 'apply'; id: string; value: RichText } | { type: 'restore'; id: string } | { type: 'restoreAll' }
  | { type: 'toggleSection'; id: string } | { type: 'undo' } | { type: 'redo' } | { type: 'reset' };
export function editsReducer(s: EditsState, a: EditsAction): EditsState;
export function useReportEdits(resetKey: string): { state: EditsState; dispatch: Dispatch<EditsAction> }; // resets when kind/period change (C3)
```
`pdf` uses the existing transport helper for binary responses (add one to `lib/api.ts` only if none exists, with a test). History: every action except undo/redo/reset pushes the previous `edits` and clears `future`; `apply` with a value equal to the current one is a no-op (no history entry).
- [ ] Tests: each action; undo/redo round trip; no-op apply adds no history; `reset` on key change; service calls the right paths with the request body (mock `apiFetch` with the real contract shapes).
- [ ] FAIL → implement → PASS; web DoD; commit `feat(web): Typst report service and edits history`.

### Task 7: Route, page canvas and render lifecycle

**Files:** Create `…/typst/[report]/page.tsx`, `useRenderedReport.ts` (+test), `PageCanvas.tsx` (+test); Modify the existing print page to add the link «النسخة الجديدة (تجريبية)» for official kinds (not daily).

**Interfaces — Produces:**
```ts
export function useRenderedReport(kind: OfficialReportKind, period: string | undefined, edits: ReportEdits, draft?: { id: string; value: RichText }):
  { view: RenderedReportView | null; status: 'loading' | 'ready' | 'updating' | 'error'; retry(): void };
// debounce 400 ms; aborts the previous request; keeps the last good view while updating; ignores CONFLICT
export function PageCanvas(props: { view: RenderedReportView; edited: ReadonlySet<string>; activeId: string | null; onSelect(id: string): void }): JSX.Element;
```
PageCanvas: page `<img>` from each SVG (`data:image/svg+xml;charset=utf-8,` + encoded), width-fit scale; overlay `<button aria-label={plainText(defaultOrCurrent)}>` per field positioned with `inset-inline-start` computed from `x` (RTL: start = page width − x − w) and `top`, sizes scaled pt→px; hover outline; edited marker class.
- [ ] Tests: hook (fake timers) — one request per debounce window, abort called on supersede, last view kept during `updating`, error then `retry`; canvas — renders one img per page, one button per field at scaled positions, click calls `onSelect(id)`, edited fields carry the marker; route renders loading then canvas with a mocked service.
- [ ] FAIL → implement → PASS; web DoD; commit `feat(web): Typst report page canvas and live rendering`.

### Task 8: Field editor, keyboard flow and side panel

**Files:** Create `rich-text-dom.ts` (+test), `FieldEditor.tsx` (+test), `ReportSidePanel.tsx` (+test), `apps/web/src/lib/print-pdf.ts` (+test); Modify `page.tsx` to compose.

**Interfaces — Produces:**
```ts
export function richTextToDom(value: RichText, doc: Document): DocumentFragment; // <p>/<ul><li> with <strong>/<em>/<u>
export function domToRichText(root: HTMLElement, cap: FieldCapability): RichText; // inline: single p, newlines dropped
export function FieldEditor(props: { field: FieldBox; value: RichText; anchor: DOMRect; onDraft(v: RichText): void; onApply(v: RichText): void; onCancel(): void; onNavigate(dir: 1 | -1): void }): JSX.Element;
export function ReportSidePanel(props: { sections: readonly string[]; hidden: readonly string[]; changes: Array<{ id: string; label: string }>; onToggleSection(id: string): void; onJump(id: string): void; onRestoreAll(): void; onDownload(): void; onPrint(): void; busy: boolean }): JSX.Element;
export function printPdf(blob: Blob, win?: Window): Promise<void>;
export function fieldOrder(fields: FieldBox[]): string[]; // page asc, y asc (3pt tolerance), x desc (RTL)
```
Editor toolbar: B / I / U, plus «•» list only for `block`; Enter applies (Shift+Enter = line break, `block` only); Esc cancels (draft discarded, preview returns to the applied value); Tab / Shift+Tab apply then `onNavigate(±1)`; «استرجاع القيمة» inside the editor when the field is overridden. Undo/redo shortcuts on the page when the editor is closed.
- [ ] Tests: DOM↔RichText round trips (bold/italic/underline/list), inline strips lists; editor key handling (Enter/Shift+Enter/Esc/Tab/Shift+Tab); draft fires debounced; `fieldOrder` RTL ordering; side panel toggles, jump, restore all, download/print disabled while `busy`; `printPdf` creates an iframe and calls `print`, falls back to `window.open` when the iframe has no `contentWindow.print`.
- [ ] FAIL → implement → PASS; web DoD; commit `feat(web): click-to-edit field editor and report side panel`.

### Task 9: Browser verification and Definition of Done (controller)

- [ ] Scratch API on 4100 + branch web on 3100 (as in the page-view gate). Monthly, term, annual; secondary and middle fixture adviser.
- [ ] Check: pages match the HTML report's structure; hover/click/edit a title, a table cell, a free-text section (list); live preview updates; Tab order RTL; undo/redo/restore/restore all; hide a section; PDF download opens with the same pages; print dialog shows the same pages; compile timing under typing (API log).
- [ ] Full DoD for shared, api, web; report counts vs baseline.
