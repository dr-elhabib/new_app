# Oriachad 2 — Frontend UI/UX Upgrade Plan

## What it is

Oriachad 2 is a **school guidance counselor platform** for Algeria — Arabic RTL, used by advisers (مستشار التوجيه) to manage students, grades, interviews, technical cards, and annual programs. The audience is education professionals, mostly on tablets/laptops, who interact with Ministry data and generate official Arabic reports.

## Current state

The UI is functional but reads as a **developer prototype**, not a shipped product:

- **No component library** — no shadcn, no Radix, no icons library. Every element is raw Tailwind classes.
- **No icon system** — the hamburger is a literal `☰` character. No visual cues for navigation items, empty states, or actions.
- **Flat visual hierarchy** — every section is the same: `rounded-xl border bg-card p-4`. Cards don't communicate priority. The dashboard treats "overdue tasks" (urgent) and "stale follow-ups" (informational) identically.
- **Minimal color palette** — one brand teal (`#0f766e`) plus Tailwind slate. No semantic depth, no accent for destructive/warning/success beyond scattered hard-coded classes.
- **Cairo-only typography** — functional for Arabic but monotone. No type scale, no weight variation beyond `font-semibold` and `font-bold`.
- **No empty-state or loading design** — loading is `جاري التحميل...` in plain text, empty lists show a grey sentence.
- **No transitions or feedback** — buttons go from idle to disabled with no indication. No toast system, no skeleton loaders.
- **Login page** is a white box on grey — no branding, no identity.

---

## Web Interface Guidelines Audit

Findings from auditing the codebase against [Vercel Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines). Grouped by file, most impactful first.

### Accessibility

| File | Line | Finding |
|------|------|---------|
| `AppShell.tsx` | 23 | Hamburger button uses `☰` text character — replace with an SVG icon and keep the `aria-label`. Screen readers announce the raw character. |
| `AppShell.tsx` | 59 | Loading state is `...` with no `aria-live` region — async state changes should announce via `aria-live="polite"`. |
| `AppShell.tsx` | 74–85 | Drawer has no focus trap — when the drawer opens, focus should move into it and return on close. `aria-modal="true"` is present but has no effect without focus management. |
| `Sidebar.tsx` | 20 | No visible focus ring on nav links — `focus-visible:ring-2` is missing. Keyboard users cannot see where they are. |
| `page.tsx` (dashboard) | 94 | Loading state `جاري التحميل...` is plain text — wrap in an `aria-live="polite"` region so screen readers announce it. |
| `page.tsx` (dashboard) | 252–258 | Progress bar has `role="progressbar"` with `aria-valuenow` — good. But missing `aria-label` describing what is being measured (e.g. "اكتمال النقاط"). |
| `login/page.tsx` | 39–43 | Error message has `role="alert"` — good. But on error, focus does not move to the error message. Should `focus()` the error or the first invalid field. |
| `globals.css` | — | No skip-to-content link. Every page should have one as the first focusable element. |
| `globals.css` | — | No `prefers-reduced-motion` media query. Animations (when added) must respect this. |

### Focus states

| File | Line | Finding |
|------|------|---------|
| `login/page.tsx` | 47–64 | Inputs have no visible focus style beyond browser default — add `focus-visible:ring-2 focus-visible:ring-sky-500` (or the new accent token). |
| `login/page.tsx` | 72–77 | Submit button has no focus ring. |
| `Sidebar.tsx` | 20 | Nav links: no `focus-visible` class. Active state uses `bg-brand text-white` but focused-but-not-active is invisible. |
| `AppShell.tsx` | 36–40 | Logout button: no focus ring — `underline` alone is not a visible focus indicator. |

### Forms

| File | Line | Finding |
|------|------|---------|
| `login/page.tsx` | 47–53 | Email input: `autoComplete="email"` — good. |
| `login/page.tsx` | 56–64 | Password input: `autoComplete="current-password"` — good. |
| `login/page.tsx` | 47 | Email input: should add `spellCheck={false}` — email addresses should not show red squiggles. |
| `page.tsx` (dashboard) | 117–122 | Search input: missing `autoComplete="off"` to prevent browser autofill on a search box. |

### Animation and motion

| File | Line | Finding |
|------|------|---------|
| `globals.css` | — | No `@media (prefers-reduced-motion: reduce)` rule. When transitions are added (drawer slide, skeleton pulse), they must be wrapped in this. |
| `AppShell.tsx` | 74–85 | Drawer appears/disappears instantly (no transition) — when adding a slide animation, use `transform` only (not `left`/`right`), and gate it behind `prefers-reduced-motion`. |

### Typography and content

| File | Line | Finding |
|------|------|---------|
| `page.tsx` (dashboard) | 37 | Date range uses `→` (arrow) — use `←` for RTL context, or better: use `Intl.DateTimeFormat` with range formatting. |
| `page.tsx` (dashboard) | 264 | Percentage `{pct}%` — use tabular numerals (`font-variant-numeric: tabular-nums`) so numbers don't shift layout when values change. |
| `page.tsx` (dashboard) | 94 | Loading text `جاري التحميل...` — use the actual ellipsis character `…` (U+2026), not three dots. |
| `AppShell.tsx` | 97 | Subscription days `{session.subscription.daysLeft} يوم` — use `Intl.NumberFormat` for locale-aware number display. |

### Navigation and state

| File | Line | Finding |
|------|------|---------|
| `page.tsx` (dashboard) | 51 | Student search query `q` is in local state only — search state should reflect in the URL (`?q=...`) so it survives refresh and is shareable. |
| `Sidebar.tsx` | 13 | Active detection uses `pathname === item.href` (exact match) — nested routes like `/students/123` won't highlight the "التلاميذ" parent. Use `pathname.startsWith(item.href)` (with care for `/` root). |

### Touch and interaction

| File | Line | Finding |
|------|------|---------|
| `AppShell.tsx` | 74–85 | Drawer overlay: should add `touch-action: manipulation` on the overlay to prevent accidental double-tap zoom on mobile. |
| `AppShell.tsx` | 82 | Drawer: should add `overscroll-behavior: contain` to prevent scroll chaining to the body while the drawer is open. |

### Performance

| File | Line | Finding |
|------|------|---------|
| `page.tsx` (dashboard) | 55–61 | Data fetching in `useEffect` — no abort controller. Should abort on unmount to prevent state updates on unmounted components. |
| `page.tsx` (dashboard) | 129 | Student search results list — if results can be large, consider virtualizing. Currently uncapped. |
| `layout.tsx` | — | No font preload `<link rel="preload">` for Cairo — the font should be loaded via `next/font/google` for optimal performance. |
| `globals.css` | — | No `preconnect` hint for Google Fonts (if loading externally). |

### Dark mode and theming

| File | Line | Finding |
|------|------|---------|
| `globals.css` | — | No `color-scheme` declaration. Add `color-scheme: light;` (or `light dark` when dark mode is added) so native form controls match. |
| `globals.css` | 14–15 | Body uses `@apply bg-slate-50 text-slate-900` — no CSS custom properties. Theme switching (if ever needed) requires a token system. |

### Locale and i18n

| File | Line | Finding |
|------|------|---------|
| `layout.tsx` | 11 | `lang="ar"` and `dir="rtl"` — good. |
| `page.tsx` (dashboard) | 103 | Date `{data.today}` — verify this uses `Intl.DateTimeFormat('ar-DZ')` on the server, not `toLocaleDateString()` which varies by runtime. |
| `login/page.tsx` | 48–53 | Email input has `dir="ltr"` — correct for email fields in RTL. |

---

## Design Plan

### Color — 6 named tokens

| Token | Hex | Role |
|-------|-----|------|
| `ocean` | `#0C4A6E` | Primary brand — deep blue, authority and trust (education/government) |
| `ocean-light` | `#E0F2FE` | Primary tint for backgrounds, selected states |
| `sky` | `#0EA5E9` | Interactive accent — links, active nav, focus rings |
| `sand` | `#F5F0E8` | Page background — warm neutral, not clinical grey |
| `ink` | `#1C1917` | Text — true warm black |
| `clay` | `#78716C` | Secondary text — warm grey, not cold slate |

**Rationale:** The current teal (`#0f766e`) is generic. This palette moves toward deep ocean blue — authoritative for an education/government tool, and distinct from the default AI-generated teal-and-slate. The warm sand background differentiates from every SaaS that uses `slate-50`.

### Typography

- **IBM Plex Sans Arabic** for body — geometric, technical, excellent Arabic rendering, free on Google Fonts. Better weight range than Cairo (100–700).
- **Cairo** kept as display/headline face only — its softness works for headers, not for dense data tables.
- Type scale: 13px body / 15px section heads / 20px page titles / 28px dashboard greeting. Line-height 1.7 for Arabic body text (Arabic needs more than Latin).
- Load both via `next/font/google` for zero-FOUT and automatic preload.
- Use `font-variant-numeric: tabular-nums` on all numeric displays (percentages, counts, dates).

### Layout concept

```
┌─────────────────────────────────────────────────┐
│  ┌──────┐                          🔔  📅  👤  │  ← Compact top bar
│  │ Logo │  أوريٌاشاد                   [الخروج] │     with branding
├──┼──────┼───────────────────────────────────────┤
│  │ ■ الـ │                                      │
│  │ ■ الت │   ┌──────────────────────────────┐   │
│  │ ■ الأ │   │  Dashboard content area      │   │
│  │ ■ الم │   │  Cards with variable heights  │   │
│  │   ... │   │  and visual priority          │   │
│  │       │   └──────────────────────────────┘   │
│  │       │                                      │
│  │ ───── │  ← Sidebar has grouped sections      │
│  │ ■ الإ │     with subtle dividers             │
│  │ ■ الإ │                                      │
│  └───────┘                                      │
└─────────────────────────────────────────────────┘
```

- Content right-aligned (RTL) — no center alignment for data-heavy pages.
- Max content width stays at 6xl but cards get asymmetric grid weights (2:1 for urgent vs informational).
- Sidebar: grouped by domain (school data / planning / casework / admin) with section labels, not a flat list.
- Sidebar active detection: use `startsWith` instead of exact match so nested pages highlight their parent.

### Principles

1. **Priority is visual.** Overdue tasks get a warm destructive background and an icon. Today's interviews get prominence. Grade progress gets a richer bar with segment colors per class. Not every widget is equal.
2. **The sidebar is a map.** Group items into labeled sections. Add icons — they are not decoration, they are wayfinding for an app with 20+ routes.
3. **Empty states invite.** An empty interview list doesn't just say "لا توجد" — it shows direction: "لا توجد مقابلات اليوم" with a button to schedule one.
4. **Loading is designed.** Skeleton screens for cards, not text. The app should feel fast and structured even before data arrives.
5. **The login is the front door.** A split layout: branding panel on one side, form on the other. The product has identity before the user types.
6. **Accessibility is not optional.** Visible focus rings on every interactive element. Skip-to-content link. Proper focus management on drawers/modals. `aria-live` for async updates. Reduced-motion respect.
7. **URL is truth.** Search queries, filters, and tab selections persist in the URL. A refreshed page shows the same state.

---

## Review against generic-output traps

- **Warm sand background** — intentional for a warm, calming education tool. Distinct from `#F4F1EA` (common AI-generated cream) — `#F5F0E8` leans slightly more golden.
- **Deep blue primary** — breaks from the current teal and avoids the generic acid-green/vermilion dark mode cliché. Blue has specific meaning here: trust, government, education.
- **No numbered markers** — the sidebar groups use named sections, not 01/02/03, because navigation is not a sequence.
- **No ALL-CAPS labels** — Arabic rarely uses uppercase transformations; the plan uses sentence-case section headers.
- **Motion: one moment** — the only animation is the sidebar collapse/expand and skeleton loading pulse. No fade-and-slide on every card.

---

## Implementation roadmap (ordered by impact)

### Phase A — Foundation (steps 1–3, one branch)

| # | Change | Files | Effort |
|---|--------|-------|--------|
| **1** | **Install shadcn/ui + Radix + Lucide icons** — gives Button, Input, Card, Dialog, Dropdown, Toast, Skeleton, Badge for free. Every page benefits immediately. | `package.json`, `components/ui/*` | Medium |
| **2** | **Design tokens overhaul** — replace slate palette with the ocean/sand/ink/clay system in `tailwind.config.ts` and `globals.css`. Add CSS custom properties for semantic colors. Add `color-scheme: light`. | `tailwind.config.ts`, `globals.css` | Small |
| **3** | **Typography upgrade** — add IBM Plex Sans Arabic via `next/font/google`, set as body. Keep Cairo for headings. Define the type scale. Add `tabular-nums` utility. Load fonts with zero FOUT. | `layout.tsx`, `tailwind.config.ts` | Small |

### Phase B — Accessibility and polish (steps 4–7)

| # | Change | Files | Effort |
|---|--------|-------|--------|
| **4** | **Global accessibility baseline** — skip-to-content link in `layout.tsx`, `focus-visible:ring-2` on all interactive elements via a base layer in `globals.css`, `prefers-reduced-motion` media query, `aria-live` regions for loading/search states. | `layout.tsx`, `globals.css`, all pages | Medium |
| **5** | **Sidebar redesign** — grouped sections with Lucide icons, `startsWith` active detection for nested routes, `focus-visible` rings, right border accent (RTL) for active state. | `Sidebar.tsx`, shared menu types | Medium |
| **6** | **AppShell and header polish** — logo, compact header with subtle shadow, proper drawer with focus trap (`@radix-ui/react-dialog`), `overscroll-behavior: contain`, `touch-action: manipulation` on overlay, animated slide-in gated behind `prefers-reduced-motion`. | `AppShell.tsx` | Medium |
| **7** | **Login/signup split layout** — branding panel + form, `spellCheck={false}` on email, focus on first error, visible focus rings on all inputs and the submit button. | `login/page.tsx`, `signup/page.tsx` | Medium |

### Phase C — Dashboard and data pages (steps 8–11)

| # | Change | Files | Effort |
|---|--------|-------|--------|
| **8** | **Dashboard priority redesign** — asymmetric grid, skeleton loading with `aria-live`, progress bar with `aria-label`, empty states with CTAs, date range with `Intl.DateTimeFormat`, search query in URL, abort controller on fetch, ellipsis character fix. | `(app)/page.tsx`, `SetupWizard.tsx` | Medium |
| **9** | **Shared components** — extract PageHeader, EmptyState, DataTable, StatusBadge, ConfirmDialog. All with built-in focus management and keyboard support. ConfirmDialog uses undo pattern for destructive actions. | `components/ui/*` | Medium |
| **10** | **List pages consistency** — students, professors, classes, cards get the same filter bar pattern, consistent table/list styling, pagination component, virtualization for lists > 50 items, URL-persisted filters. | Multiple page files | Large |
| **11** | **Micro-interactions** — toast notifications (replacing `alert()`/`prompt()`), skeleton loaders, `focus-visible` rings, button loading spinners with `aria-busy`. All motion gated behind `prefers-reduced-motion`. | Global | Medium |

---

## Web Interface Guidelines checklist (to verify at the end)

- [ ] Every icon-only button has an `aria-label`
- [ ] Every form input has a visible label and correct `autoComplete`/`type`/`inputMode`
- [ ] Visible `focus-visible` ring on every interactive element (no bare `outline: none`)
- [ ] Skip-to-content link as first focusable element
- [ ] `aria-live="polite"` on all async loading/search states
- [ ] Focus moves to first error on form submission failure
- [ ] Focus trapped inside modals/drawers, returned on close
- [ ] `prefers-reduced-motion: reduce` disables all animations
- [ ] URL reflects search/filter state on every data page
- [ ] Real `<a>` tags for all navigation (no `onClick` with `router.push` for primary nav)
- [ ] `touch-action: manipulation` on tap targets to prevent double-tap zoom
- [ ] `overscroll-behavior: contain` on modals/drawers
- [ ] Tabular numerals on all numeric displays
- [ ] Ellipsis character `…` not `...`
- [ ] Dates formatted with `Intl.DateTimeFormat('ar-DZ')`
- [ ] Numbers formatted with `Intl.NumberFormat('ar-DZ')` where locale matters
- [ ] `color-scheme: light` on `:root`
- [ ] `translate="no"` on brand name "أوريٌاشاد"
- [ ] Confirmation or undo for all destructive actions
- [ ] No `transition: all` — animate only `transform` and `opacity`
- [ ] Fonts loaded via `next/font/google` with preload

---

## What not to touch

- **Print layout** — already has its own RTL A4 system. Don't change print styles.
- **Business logic** — zero changes to API calls, data flow, or routing.
- **Arabic copy** — the existing labels are well-written. Only add empty-state and loading copy.

---

## Starting point

Phase A (steps 1–3: shadcn/ui + design tokens + typography) forms the foundation everything else builds on. Implement as a single branch, then Phase B for accessibility and shell polish.
