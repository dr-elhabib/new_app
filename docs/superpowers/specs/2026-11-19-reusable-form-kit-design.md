# Reusable Form Kit — Design

Date: 2026-11-19
Status: Proposed (awaiting approval)

## Intent & why

The student add/edit modal is today a basic form (accordion sections, plain
`<select>`s, bare checkboxes, two-button footer). The target design (provided
mockup + `CLAUDE.md`-referenced Odoo v18 spec §2.4 / §3.5) is a polished
form-modal: notebook tabs, a live identity strip, segmented controls, toggle
switch cards, inline helper pills, and a three-button footer.

Rather than hand-style the student form once, we build a small **reusable form
kit** of presentational primitives plus a form-modal shell, then compose the
student form from them. The next entity forms (professors, classes, school
years) reuse the same kit, so every form in Oriashad reads as one system.

## Goals

- A set of reusable, spec-accurate form primitives usable by any entity form.
- Rebuild `StudentFormDialog` on the kit to match the mockup exactly, with **all
  current fields, validation, and create/edit behavior preserved**.
- Full Arabic RTL, design-token colors only, accessible (labels, focus rings,
  `aria-*`, focus trap via existing Radix Dialog).
- No new runtime dependencies.

## Non-goals

- No change to API payloads, schemas, or student data model.
- Not rebuilding professors/classes/school-year forms in this task (kit is built
  so they *can* adopt it next; only the student form is migrated now).
- No form-state library (react-hook-form etc.) — keep the existing controlled
  `useState` style.
- Chatter/activity panel (spec §2.4) is out of scope — this is the modal only.

## Anti-goals (what would make this a failure)

- A config/schema-driven "form engine" abstraction that hides the fields behind
  JSON — harder to read, and it fights the bespoke bits (live age pill,
  conditional repeat count, live identity name).
- Primitives so coupled to "student" that the next form can't use them.
- Visual drift from the token system (hard-coded hex, non-RTL spacing).

## Approaches considered

**A. Presentational primitives + form-modal shell (chosen).**
Build the missing atoms (`Switch`, `SegmentedControl`, `ToggleCard`,
`FormField`) and a `FormModal` shell that composes the spec's layout (sticky
header + year badge, identity strip, notebook tabs as pills, 2-col scroll body,
sticky footer). Each form keeps its own `useState` and submit logic and just
*composes* these pieces. Reuses `OdooNotebook`, `OdooAvatar`, `Dialog`,
`Button`, `Badge`.
_Trade-off:_ each form still writes its own fields (no magic), which is exactly
what keeps it readable and flexible. **Recommended.**

**B. Config-driven `<EntityForm schema={…}>` engine.**
One generic component renders fields from a config object.
_Rejected:_ over-abstraction for ~4 forms; conditional/live fields (age pill,
repeat count, identity name) become awkward escape hatches; harder to read.

**C. Adopt react-hook-form + a component lib.**
_Rejected:_ new dependency and a different state style than the rest of the app;
no payoff at this scale.

## The kit (new files under `components/ui/form/`)

1. **`Switch`** — accessible pill toggle (Radix-free, button + `role="switch"`),
   `checked`/`onCheckedChange`, sizes, token colors.
2. **`SegmentedControl`** — `#F9F8F4` track (`surface-raised`), `p-1 rounded-lg
   border`; active segment `bg-primary text-primary-foreground`. Generic over an
   options array (`{value,label}`). Used for الجنس (2) and نظام التمدرس (3).
3. **`ToggleCard`** — `rounded-lg border p-3` clickable card: label + optional
   subtext + `Switch`. `tone?: 'brand' | 'amber'` softly tints border+bg when on
   (amber for معيد, brand/slate for مسؤول القسم).
4. **`FormField`** — label (+ required `*`), control slot, optional `trailing`
   slot (e.g. live age pill), optional helper text, and inline error message in
   `danger` color below the control.
5. **`FormModal`** — shell wrapping `Dialog`:
   - sticky header: title + right-aligned year badge + close ×;
   - optional `identity` slot (we provide `FormIdentityStrip`: `OdooAvatar` +
     live title + status pills, on a `surface-raised` strip);
   - `tabs` (renders `OdooNotebook` in a new **`variant="pill"`**) or plain
     `children`;
   - scrollable body `max-h-[65vh]`, 2-col grid helper;
   - sticky footer: `* حقول إجبارية` (start) + `إلغاء` / `حفظ وإضافة آخر` /
     `حفظ` (end). `حفظ وإضافة آخر` shown only in create mode.

Plus one small change to an existing primitive:
- **`OdooNotebook`**: add non-breaking `variant?: 'underline' | 'pill'` (default
  `underline`). `pill` renders the spec's solid `#1E435A` active pill for modal
  use. Existing callers unaffected.

Helper: `computeAgeYears(birthDate)` + an age pill in the student form's birth-
date `FormField.trailing`.

## Rebuilt `StudentFormDialog` (composition)

- `FormModal` with year badge (from active school year), identity strip
  (`lastName + firstName`, placeholder «اسم التلميذ الجديد…» when empty).
- Tabs (pill): **المعلومات الأساسية والتدريس** / **معلومات الولي والأسرة** /
  **الحالة الصحية والخاصة** — same three field groups as today, now tabs not
  accordions.
- Basic tab: اللقب*, الاسم*, الجنس* (SegmentedControl), تاريخ الميلاد* (+ age
  pill), مكان الازدياد, القسم* (styled select), نظام التمدرس (SegmentedControl),
  ToggleCards معيد (amber, reveals عدد مرات الإعادة) + مسؤول القسم (brand).
- Family tab & Health tab: existing fields via `FormField`; health checkboxes →
  ToggleCards where it reads better, else inline checkboxes.
- Footer: adds حفظ وإضافة آخر (create only) → submits, toasts, resets fields,
  keeps the modal open, refocuses اللقب (spec §4 interaction).
- Validation: unchanged rules; errors shown inline per field plus the existing
  guard. Keep the top error banner for submit/API errors.

## Left to the builder

- Exact pill-tab active styling tuned to the mockup (solid `bg-primary` pill).
- Whether القسم becomes a searchable combobox now or stays a styled native
  `<select>` (default: styled select; combobox is a later nice-to-have).
- Status pills content in the identity strip (e.g. «جديد» in create mode).
- Tests: unit tests for `Switch`, `SegmentedControl`, `ToggleCard`, `FormField`;
  update `student-form-dialog.test.tsx` for the new structure (tabs, segmented,
  toggles) keeping create/edit/validation coverage.

## Verification

- `pnpm/npm test` (vitest) for the web package green.
- Live preview on `/students`: open add + edit, switch tabs, toggle segmented &
  cards, see age pill update, submit create + «حفظ وإضافة آخر» + edit; no
  console errors; screenshot matches the mockup.
