---
name: clean-code-frontend
description: Engineering standards for the Oriachad web app (Next.js App Router, React, TypeScript) — rendering strategy, the service→context→UI data architecture, composition, SOLID, RTL/a11y, and the shared contract with the API. Use when writing, reviewing, or refactoring anything in apps/web, before creating a component/page/hook/service, and during code review.
---

# Oriachad Frontend Engineering Standards

Written for engineers who own features end to end. The backend half is
`clean-code-backend`; the two meet at `@oriachad/shared` (§2).

## Agent contract — exact rules, no interpretation

If you are an automated agent, the rules in this box are **literal**. Do not reinterpret,
scope down, or "apply the spirit of" them. Process rules (never leave the tree broken,
Definition of Done) are in [`AGENTS.md`](../../../AGENTS.md) and bind you as well.

1. **Transport.** `@/lib/api` (`apiFetch`) is imported **only** in `apps/web/src/services/**`
   and `apps/web/src/lib/**`. Pages, components, hooks, and contexts call a service. *ESLint
   enforces this.*
2. **Service files.** One domain per file: `apps/web/src/services/<domain>.service.ts`,
   exporting one object named `<domain>Service`. A service imports only from `@/lib/**`,
   other `@/services/**`, and `@oriachad/shared` — **never** `@/app/**` or `@/components/**`.
   Types a service needs are declared in the service file or imported from shared. *ESLint
   enforces the import rule.*
3. **Service signatures use the contract.** Inputs and outputs are `@oriachad/shared` types.
   `any`, `unknown`, and `Record<string, unknown>` are **forbidden** as input parameter types.
   If no shared type fits, add one to `@oriachad/shared` — don't loosen the signature.
   A loose signature hides real bugs: an agent-written follow-up modal sent `notes` where the
   schema expects `description`; it compiled only because the service took
   `Record<string, unknown>`, and the API would have silently dropped every description.
   *Request bodies:* `XInput` is `z.infer` (the **parsed** shape — fields with `.default()` are
   required there). When a schema has defaults, type the request body with the input shape and
   export it from shared as `XRequest = z.input<typeof xSchema>` (e.g. `FollowUpCreateRequest`).
4. **Normalize once, in the service.** Array defaulting (`Array.isArray(res) ? res : []`),
   fallbacks, and response shaping happen in the service. A component never repeats them.
   A lookup that degrades to `[]` on failure says so in a one-line comment.
5. **Errors.** Services let errors propagate (except the documented optional-lookup case
   above). Components turn them into a message with the existing
   `err instanceof Error ? err.message : '<Arabic fallback>'` pattern.
6. **Never redeclare a shared type.** Before writing `interface X` or `type X`, search
   `packages/shared/src/` for it. If it exists, import it.
7. **Reuse helpers.** Before writing a helper, search `apps/web/src/lib/`. `getInitials` lives
   in `@/lib/utils`; date/number formatters in `@/lib/dashboard-format`. One name, one
   implementation.
8. **Modals are self-contained (§5).** A host passes a modal only `open`, `onClose`, the
   target record or id, and `onSuccess`/`onError`. Form state, modal-only lookups (fetched
   when `open` becomes true), and in-flight flags live inside the modal.
9. **No `any`, no new suppressions.** `@typescript-eslint/no-explicit-any` is an error. Don't
   add `eslint-disable`, `@ts-ignore`, or `@ts-expect-error` to get green.
10. **Behavior-preserving.** A refactor changes structure, not behavior. List any intended
    behavior change explicitly in your report.

## How to read this

Rules are tagged by severity. Seniority is knowing which tier you're in.

- 🔴 **Blocking** — security, correctness, or the cross-stack contract. Never merge. No
  "I'll fix it in a follow-up".
- 🟡 **Should fix** — maintainability debt. Merge only with an agreed follow-up, and say so
  in the PR.
- 🟢 **Judgment** — defaults that a reasoned argument can override. Write the reason in the
  PR; "the rule says so" is not engineering, and neither is "I felt like it".

Thresholds in here are **review triggers, not laws**. A 300-line component that is one
cohesive thing is better than four incoherent 80-line ones. The real question is always
*how many reasons does this file have to change* — line counts are just the cheapest proxy
for it.

---

## 1. What we optimize for

In priority order, when they conflict:

1. **Correctness** — including the states we'd rather forget: loading, empty, error,
   offline, slow network, RTL text, long Arabic names.
2. **Cost of the next change** — can someone who didn't write this ship a change safely in
   a week? This is what "clean" means here. Nothing else.
3. **Reviewability** — a diff a reviewer can actually reason about.
4. **Performance** — real, measured performance, not folklore.

Elegance is not on the list. It's a frequent by-product, never the goal.

---

## 2. The contract: `@oriachad/shared` 🔴

Web and API are one system with a typed seam between them. That seam is the shared package,
and it is the single source of truth.

- Types, Zod schemas, `ErrorCode`, and pure domain helpers (`formatInterviewNumber`,
  `todayInAlgiers`) live in `@oriachad/shared` and are imported by **both** apps.
- 🔴 Never redeclare a server type locally. If you find yourself writing
  `interface GroupRow { … }` in a page because importing was slightly awkward, you've just
  forked the contract and the next API change will break silently at runtime instead of
  loudly at compile time. (This happened in `interviews/[id]/page.tsx` — local `GroupView`,
  `GroupRow`, `ClassRow` shadow real shared types.)
- 🔴 The same Zod schema that validates a request on the server types the form on the
  client. One definition, two consumers.
- A field the UI needs is added to the shared `*View` type — not scraped from an untyped
  response or re-derived client-side.
- 🟡 Changing a shared type is a cross-stack change: check both apps compile, and ship the
  additive server change before the client that depends on it.

**Why this is tier 1:** every other rule here is about one app's internals. This one is the
only place where a mistake breaks production without any local test failing.

---

## 3. Rendering strategy is a decision, not a default 🟡

We're on the App Router. `'use client'` at the top of a page is a deliberate trade-off, and
right now we almost always make it without noticing.

- Default to **Server Components**. Reach for `'use client'` only for the subtree that truly
  needs interactivity, state, or browser APIs — and push it as deep as you can.
- 🟡 Fetching initial page data in a client `useEffect` costs you a round trip after
  hydration and gives users a spinner where they could have had content. Prefer fetching on
  the server and hydrating interactive islands.
- 🔴 Never create a request waterfall: five sequential `useEffect` fetches that each wait on
  the last. Fetch in parallel (`Promise.all`) or on the server. The interviews detail page
  currently fires the interview, then diagnoses, then follow-up in sequence.
- 🟡 Debounce user-driven fetches (search already does, at 250ms — keep that), and cancel
  in-flight requests on unmount or on a newer keystroke so a slow response can't overwrite a
  fresh one.

If a page must be fully client-side (deep interactivity, offline support — both real here),
that's a fine answer. Say why in the PR so the next person doesn't assume it was inertia.

---

## 4. Data architecture: service → context → UI 🔴

Server data flows through three tiers, one direction.

```
API ─► service (plain TS)  ─► context + hook (React state) ─► components
       owns apiFetch           owns server state + actions     consume, don't fetch
```

### Tier 1 — service  `services/<domain>.service.ts`
Plain TypeScript. No React, no hooks, no JSX.

- 🔴 The **only** place `apiFetch` appears for a domain. A component importing `apiFetch`
  is a bug — it welds UI to transport and makes the component untestable without a network.
- One exported function per endpoint, named for the use case: `getInterview(id)`,
  `conductInterview(id, input)`. Not `post3()`.
- Returns shared types. Endpoints are constants here, not string literals sprinkled through
  JSX.
- Normalize at this boundary — default the arrays, coerce the dates, shape the option lists —
  so no component ever writes `Array.isArray(res) ? res : []` again. (Today that defensive
  check is repeated in both interview pages, which tells you the service layer is missing.)

```ts
// services/interviews.service.ts
import { apiFetch } from '@/lib/api';
import type { InterviewView, InterviewConductInput } from '@oriachad/shared';

export const interviewsService = {
  getById: (id: number) => apiFetch<InterviewView>(`/interviews/${id}`),
  start:   (id: number) => apiFetch<InterviewView>(`/interviews/${id}/start`, { method: 'POST' }),
  conduct: (id: number, input: InterviewConductInput) =>
    apiFetch<InterviewView>(`/interviews/${id}/conduct`, {
      method: 'POST', body: JSON.stringify(input),
    }),
};
```

### Tier 2 — context + hook  `context/<domain>-context.tsx`
Owns the loaded entity, `loading`, `error`, and the actions that mutate server state.

- Exposed through one typed hook. 🔴 The hook **throws** outside its provider — fail loud,
  never return `undefined` and let a leaf crash later.
- `loading` and `error` are part of the returned contract, so consumers can't forget them (§9).
- 🔴 **Context holds server state only.** Open modals, search text, active tab, hover,
  unsaved drafts stay local. The moment transient UI state enters a provider, every unrelated
  consumer re-renders on every keystroke, and you've built a global variable with extra steps.
- Scope one provider per screen or feature (`InterviewDetailProvider`), never one god-context
  for the app. 🟡 A provider exposing ~30 values is doing too much: split it, or move derived
  values into selectors.
- 🔴 Never duplicate server state. One source of truth for the loaded entity; don't copy it
  into sibling `useState` you then hand-sync. That class of bug is unfixable by inspection.

```ts
export function useInterviewDetail() {
  const ctx = useContext(InterviewDetailContext);
  if (!ctx) throw new Error('useInterviewDetail must be used within <InterviewDetailProvider>');
  return ctx;
}
```

### Tier 3 — UI
Reads from the hook, or takes data and callbacks from a thin container that does. Leaves stay
dumb (§5).

### 🟢 Trade-off worth naming
Context is **state distribution, not state management** — it has no caching, deduping,
retries, or revalidation. We've chosen to hand-roll those in the provider. That's acceptable
at this size; it stops being acceptable around the point you're writing your third manual
refetch-after-mutation. If you hit that, raise adopting a server-state library instead of
growing the provider — and raise it in a PR, not silently.

---

## 5. Composition

- 🔴 **Props are an interface, so segregate them.** Past ~8–12 props a component has stopped
  being one thing. `InterviewSupportsTab` takes **28** because four resource categories are
  drilled in parallel. The fix isn't tidier naming — it's `categories={[...]}` or pulling
  shared state from context.
- 🔴 **Modals, dialogs, and sheets are self-contained (Encapsulate dialog state & lifecycles).**
  A modal or dialog component must own its own internal form state, field validation, lookup queries,
  and submission lifecycle. The parent page or host component must **only** pass coordination
  props: `open`, `onClose`, the target record/ID, and completion callbacks (`onSuccess`, `onError`).
  - **Never hoist modal form state into the host page:** Declaring 15+ `useState` hooks
    (`editStudentId`, `editDate`, `editNotes`, `saving`) in a page just to pass them into a modal
    as controlled props is an anti-pattern. It triggers full-page re-renders on every keystroke,
    pollutes page orchestration with form details, and creates brittle 25+ prop footprints.
    (This happened in `interviews/[id]/page.tsx`, where `InterviewDetailPage` held 16 `edit*` states
    for `InterviewEditModal`.)
  - **Lazy lookup fetching:** Data required solely by the modal (e.g., student search results, class/group
    pickers, catalog lookups) must be fetched lazily inside the modal only when `open === true`, not
    eagerly during the parent page's initial load.
- 🟡 Extract, don't inline. A modal or dropdown with its own state is its own component. The
  interviews list carries a ~550-line inline create modal that is near-identical to the
  already-extracted `InterviewEditModal`. Two copies of one dialog is how they drift.
- 🔴 Reuse the design system. We have `SearchSelection`, `OdooMany2One`, `OdooInput`,
  `OdooConfirmDialog`. Hand-rolling a searchable dropdown — in a file that already imports
  `SearchSelection` — ships a second set of a11y and keyboard bugs for free.
- Prefer composition (`children`, slots, compound components) over a boolean flag per variant.
  Three booleans is eight states, most of them nonsense and none of them tested.
- 🟡 Presentational leaves don't fetch, don't navigate, don't know about routing. They raise
  callbacks or read the context hook.
- Co-locate `ComponentName.tsx` with `ComponentName.test.tsx`.

---

## 6. State

- **Classify first:** server state (context, §4), URL state (`useUrlParam` — filters, tabs,
  anything a user should be able to share or reload into), or local UI state. Most state bugs
  are a misclassification.
- 🔴 Derived values are computed (`useMemo`), never mirrored into their own `useState` kept in
  sync by an effect. Two sources of truth is a bug that gets written, not found.
- 🟡 State that always changes together is one object or one reducer. Four parallel `useState`
  arrays per resource category is four chances to update three of them.
- 🔴 Never hoist transient dialog/drawer state into the parent page (§5). If state is only used
  while a modal, drawer, or dropdown is open (form fields, modal search text, modal-only lookups,
  submission in-flight flags), it belongs inside that modal component — never in the host page.
  The host page holds only whether the dialog is open (`const [editOpen, setEditOpen] = useState(false);`).
- 🟡 Over ~12 `useState` in a component, stop and extract a hook. The interviews detail page
  has **75**, which is why nobody can safely change it.
- 🟢 `useEffect` is for synchronizing with something outside React. If you're using it to
  compute state from props, you want a derived value; if to respond to a click, you want an
  event handler.

---

## 7. SOLID, practically

Not an exam — these are the four failure modes we actually hit.

- **S** — A page orchestrates: it composes a data hook, selectors, and children. It does not
  also fetch, hold domain rules, and render 500 lines of markup.
- **O** — Repeated-per-type blocks become a config array, not an `if/else` chain. The four
  resource categories were copy-pasted ~10 times (four dialog openers, four `allAvailable*`
  memos, four toggle/remove pairs); a fifth category meant ten edits.
  ```ts
  const RESOURCE_CATEGORIES = [
    { key: 'student',   endpoint: '/admin/support-students',    snapshotField: 'supportStudents' },
    { key: 'counselor', endpoint: '/admin/support-counselors',  snapshotField: 'supportCounselors' },
    { key: 'procedure', endpoint: '/admin/required-procedures', snapshotField: 'requiredProcedures' },
    { key: 'direction', endpoint: '/admin/direction-sheds',     snapshotField: 'directionSheds' },
  ] as const; // a new category is one row
  ```
- **L** — 🔴 One name, one contract. `getInitials` exists twice with different signatures and
  different output; a developer moving between the two files gets silently different results.
  Shared helpers live in `lib/`, once.
- **D** — Components depend on hooks and props, never on `apiFetch`, `localStorage`,
  `window.print`, or a date library directly. That indirection is exactly what makes them
  testable.

---

## 8. Duplication and the timing of abstraction 🟢

Both directions are expensive; seniority is picking the cheaper mistake.

- Helpers used in 2+ files move to `lib/`; cross-app helpers go to `@oriachad/shared`.
- **Rule of three is a ceiling, not a target.** One duplicate is fine. The third copy gets
  extracted in the same PR that creates it.
- 🟢 But don't abstract on first sight of similarity. Two things that *look* alike and change
  for *different reasons* must stay apart — a premature abstraction is harder to remove than a
  duplicate, because it has callers. Wrong abstraction > duplication in cost.
- Four blocks differing only by a string constant are not "similar". That's one thing, typed
  four times.

---

## 9. Domain rules don't live in the UI 🔴

- 🔴 `isParentInterview()` decides an interview's *type* by substring-matching Arabic keywords
  inside a free-text `notes` field. A user editing their notes changes the record's
  classification. That's a domain rule hidden in a React file, and it's wrong in a way no test
  will catch.
- Domain facts come from explicit fields on the model. Classification, state transitions, and
  validation belong to the server or the shared domain module — the client reflects them.
- If the UI genuinely must derive something, it's a named, tested, pure function.
- 🟡 Don't reconstruct structured data out of display strings. Parsing `[HH:MM] text` back out
  of a notes blob to rebuild an activity log (as `syncResourceStates` does) means the write
  model was wrong.

---

## 10. Correctness, RTL, and accessibility 🔴

The states we skip are the ones users hit.

- 🔴 Every data surface handles **loading / empty / error** explicitly. The hook hands you
  `loading` and `error`; rendering into `undefined` is not a style issue.
- 🔴 This product is **Arabic and RTL first**. Use logical properties (`ps`/`pe`, `text-start`,
  `ms`/`me`), never hardcoded `left`/`right` for layout. Test with long Arabic names — our
  truncation and avatar initials break there first.
- 🔴 Interactive elements are real interactive elements. A `<div onClick>` — used for the KPI
  filter cards, the interview-kind selectors, and the dropdown rows — is invisible to keyboard
  and screen-reader users. Use `<button>`, or accept `role` + `tabIndex` + Enter/Space
  handling as the full cost.
- 🔴 Keys are identity, not position: a stable `item.id`. (`InterviewSupportsTab` currently
  warns on missing keys in tests — that's a real reconciliation bug waiting for a reorder.)
- 🔴 Never inject unescaped user or DB content into HTML. The print path using `escapeHtml` is
  correct — keep it, and keep it at every boundary.
- 🟡 Label every input, associate errors with their field, and don't rely on color alone to
  carry status.
- 🟡 Dates and numbers go through shared formatters (`lib/dashboard-format.ts`), not an inline
  Arabic month array copied into a page.

---

## 11. Performance, measured 🟢

- Fix the architecture before reaching for memoization: the biggest win is usually not
  re-rendering a 1200-line subtree at all.
- 🟡 Don't put fast-changing values (a per-second timer, a search box) in a context that wraps
  expensive children — that's a re-render of everything, every tick. Split the provider or keep
  it local.
- 🟢 `useMemo`/`useCallback` are for referential stability across a memo boundary or genuinely
  expensive work. Wrapping everything adds cost and noise. Measure with the profiler, then
  decide.
- 🟡 Filter and paginate server-side for anything that can grow. Fetching `limit=100` and then
  filtering in the browser (as the list page does) is a correctness bug at 101 rows, not just a
  slow one — the user sees the wrong count.
- Watch what you ship: avoid pulling a whole icon or date library in for one symbol.

---

## 12. Testing 🟡

Test what breaks, not what's easy to assert.

- Pure helpers, selectors, and service functions get unit tests — they're cheap and they're
  where the logic lives after a proper extraction.
- Components get behavior tests (user interaction → outcome), not snapshots of markup.
- 🔴 Refactors run the suite before and after; behavior must not change. "It compiles" is not a
  verification, and neither is "I checked the happy path".
- A reported bug earns a failing test first, then the fix. Otherwise it comes back.
- Don't claim done without the passing output in hand.

---

## 13. Complexity signals

Review triggers, not laws (see "How to read this"). Crossing one means *justify or split*.

| Signal | Look | Hard look |
|---|---|---|
| Component file | 250 lines | 400 lines |
| Function | 40 lines | 60 lines |
| `useState` in one component | 8 | 12 |
| Props on one component | 8 | 12 |
| JSX nesting depth | 4 | 5 |
| Effects in one component | 3 | 5 |

For calibration: the interviews pages hit **1508** and **1759** lines, **75** `useState`, and
**28** props. None of that happened in one commit — which is the actual lesson. Drift is the
default; these numbers are how we notice it early.

---

## 14. Review protocol

Reviewing is a senior responsibility, not a rubber stamp. Cite the rule, say the tier, and
propose the fix.

**🔴 Blocks the merge**
- [ ] `apiFetch` or transport outside the service layer.
- [ ] Server type redeclared locally instead of imported from `@oriachad/shared`.
- [ ] Server state duplicated, or transient UI state pushed into a context.
- [ ] Modal/dialog internal form state or modal-only lookups hoisted into the host page (prop drilling > 8 modal props instead of an encapsulated modal component with `open`/`onClose`/`onSuccess`, §5).
- [ ] A domain rule derived from display text.
- [ ] Loading / empty / error unhandled.
- [ ] Unescaped user content injected into HTML.
- [ ] Keyboard-inaccessible interactive element, or missing/unstable keys.
- [ ] Hardcoded `left`/`right` where logical properties are required.
- [ ] Request waterfall introduced.
- [ ] Two helpers, one name, different contracts.

**🟡 Needs a follow-up on record**
- [ ] Over a complexity signal (§13) without justification.
- [ ] Props/`useState` budget exceeded.
- [ ] Per-type logic copy-pasted where a config array belongs.
- [ ] Design-system component re-implemented.
- [ ] Client-side fetch/filter where the server should do it.
- [ ] New logic untested.

**🟢 Discuss**
- [ ] Abstraction introduced on first duplication.
- [ ] Memoization without a measurement.
- [ ] Rendering strategy (`'use client'` scope) worth revisiting.

---

## 15. Guardrails against over-engineering 🟢

Everything above can be taken too far, and juniors over-apply rules while seniors over-build
frameworks. Both cost the same.

- A 60-line component that does one thing needs no context, no service, no three tiers. Apply
  §4 when a screen talks to the API, not to render a badge.
- Don't build the generic version for one caller. Build the specific thing; generalize on the
  second real use case, with both in hand.
- Don't add a layer you can't name the purpose of in one sentence.
- Deleting code is a legitimate and often best contribution.

---

## 16. Analyses UI/UX Standard (Term Analysis Reference) 🟡

All analysis & orientation workspaces (`term-analysis`, `past-schooling`, `orientation/pre`, `orientation/progressive`, and future analyses) MUST follow the Term Analysis UI/UX pattern:

1. **Page shell & header:** Use `ListPage` + `ListPage.Header` with breadcrumbs, Arabic title/subtitle, and `h-9 gap-1.5 rounded-xl text-xs` header actions with standardized labels: `طباعة التقرير الرسمي` (`border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`) and primary `حفظ النتيجة` / `اعتماد النتيجة` (`bg-[#1E293B] text-white hover:bg-[#0F172A]`).
2. **Control toolbar:** A `rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs` bar with a segmented switch (`bg-slate-100 p-1 rounded-xl border border-slate-200/60`, active `bg-[#1E293B] text-white shadow-xs`), optional level/class filters (`المستوى:`, `القسم:`), and the execute/re-run CTA on the end side labeled `تنفيذ التحليل` / `إعادة التحليل` (`جاري التحليل…` while running, `بدء التحليل` in the empty-ready card).
3. **Alerts, skeletons, and readiness:**
   - Use `ListPage.Alert` with `onDismiss`.
   - Loading state uses `aria-busy="true" className="space-y-3"` with `sr-only` text and three `h-16 rounded-xl bg-slate-100 animate-pulse` placeholders.
   - Readiness uses the collapsible `TermReadinessBanner` (`جاهزية البيانات` + count pills + `عرض التفاصيل`).
   - When ready with no result yet, render a centered `ListPage.Card className="p-8 text-center"` with `text-base font-bold text-slate-900` title, `text-sm text-slate-600` description, and primary action button.
4. **KPIs & Visual Distribution Card:**
   - Top metrics use `ListPageKpiRow` (`columns={4}`) and `ListPageKpiCard` with Lucide `size-4` icons and semantic tones (`sky`, `emerald`, `amber`, `rose`, `violet`).
   - Visual breakdown / chart card uses `rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs` with a `grid gap-6 lg:grid-cols-12` layout: horizontal progress bars (`h-2.5 w-full overflow-hidden rounded-full bg-slate-100`) on `lg:col-span-7` and summary/coverage subcards (`rounded-xl border border-slate-200/80 bg-slate-50/50 p-4`) on `lg:col-span-5`.
5. **Tabbed workspace:** Main detail views sit inside `ListPage.Card` with `role="tablist"` (`border-b border-slate-100 px-3 pt-2`), underline active indicator (`border-b-2 border-[#1E293B] text-slate-900`), Lucide `size-3.5` icons, and `rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-600` count pills.
6. **Typography & Arabic naming:**
   - Section titles `text-sm font-bold text-slate-900`; subtitles `text-xs text-slate-500`; table headers `border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600`; body/controls `text-xs`; all numeric values use `tabular-nums`.
   - 🔴 Always display full Arabic class names via `formatClassCodeAr` from `@oriachad/shared` — never raw `classCode` abbreviations.

---

## Applying this

1. **Before writing** — name the tier your change belongs to: service, context, selector, or
   component. If it spans tiers, it's more than one change, and probably more than one PR.
2. **While writing** — watch §13 as you go. Nobody refactors a 1500-line file later; that is
   the whole reason this document exists.
3. **Before opening the PR** — run §14 against your own diff. Self-review catches most of it.
4. **In review** — cite the rule and its tier. Distinguish "this is wrong" from "I'd have done
   it differently"; only one of those blocks a merge.
