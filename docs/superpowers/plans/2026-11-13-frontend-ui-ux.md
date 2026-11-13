# Oriachad 2 — Frontend UI/UX Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the web app from a developer prototype into a shipped product: design tokens, typography, a real component layer, accessible navigation/shell/login, a priority-driven dashboard, consistent list pages, and toast/prompt dialogs replacing native `alert`/`prompt`.

**Architecture:** Phase A lays the foundation (test harness, tokens, typography, primitives). Phase B rebuilds the chrome (a11y baseline, sidebar, AppShell, auth pages). Phase C reworks the data pages (shared page components, dashboard, list pages, micro-interactions) and ends with an automated guidelines audit. All components are hand-written in shadcn/ui's copy-in style on top of Radix + CVA + tailwind-merge — no shadcn CLI, because the CLI is interactive, fetches from its own registry, and rewrites `tailwind.config.ts`/`globals.css` with a default palette that conflicts with the spec's ocean/sand tokens.

**Tech Stack:** Next.js 15.1.3 (App Router, React 19), Tailwind CSS 3.4.17, TypeScript 5.7.3 strict, Radix primitives, class-variance-authority, clsx, tailwind-merge, tailwindcss-animate, lucide-react, `next/font/google`. Tests: vitest 2.1.8 + jsdom + @testing-library/react (component/unit). Playwright e2e is deferred: browsers are not installed in this environment and the download was aborted.

**Spec:** `docs/planning/frontend-ui-ux-plan.md` (the design document: audit, palette, typography, roadmap, and the 21-item guideline checklist). Read it once; every task below traces back to a section of it.

## Global Constraints

- **RTL first.** The app is `dir="rtl"`. Use logical utilities only: `ps-`/`pe-`, `ms-`/`me-`, `start-`/`end-`, `border-s`/`border-e`, `text-start`/`text-end`. Never `left-*`/`right-*` for layout direction.
- **Do not touch the print system.** `src/components/print/*`, `src/components/print/print.css`, `app/(app)/print-demo`, `app/(app)/program/week/print`, `app/(app)/journal/print/[report]`, and the string-HTML print window in `casework/interviews/[id]/page.tsx` (lines ~180–260) stay as they are. Keep `border-radius`, `font-arabic`, and the `data-shell` attribute contract.
- **`data-shell` is load-bearing.** Print CSS hides `[data-shell]` under `@media print`. Every AppShell rewrite must keep `data-shell` on the desktop `<aside>`, the mobile drawer wrapper, and the header/banner wrapper.
- **No business-logic changes.** No changes to `apiFetch` calls, payloads, routes, or data flow. UI state (filters, search) may move into the URL; network behavior must not change except adding an abort signal to a read.
- **Existing Arabic copy is final.** Only add new copy for empty states, loading, and dialogs. Brand name `أوريٌاشاد` keeps its exact spelling and gets `translate="no"`.
- **Palette (exact values):** ocean `#0C4A6E`, ocean-light `#E0F2FE`, sky `#0EA5E9`, sand `#F5F0E8`, ink `#1C1917`, clay `#78716C`. Typography: IBM Plex Sans Arabic for body, Cairo for display/print. Type scale: 13px body (`text-sm`), 15px section heads (`text-lg`), 20px page titles (`text-xl`), 28px dashboard greeting (`text-2xl`); Arabic body line-height 1.7.
- **No `transition: all`.** Animate `transform`/`opacity` only, and everything animated must be inert under `prefers-reduced-motion: reduce`.
- **Every icon-only button has `aria-label`.** Every async loading/search state is inside `aria-live="polite"`.
- **Ellipsis is `…` (U+2026), never `...`.** Numbers in displays use `tabular-nums`; dates use `Intl.DateTimeFormat('ar-DZ')`.
- **Formatting gate.** Prettier: single quotes, semicolons, trailing commas, width 100, 2 spaces. CI runs `format:check`; run `pnpm prettier --write <files>` on every task's files before committing.
- **Commands** (run from the worktree root): web unit tests `pnpm --filter @oriachad/web test`; single file `pnpm --filter @oriachad/web exec vitest run <path>`; typecheck `pnpm --filter @oriachad/web typecheck`; lint `pnpm --filter @oriachad/web lint`; build `pnpm --filter @oriachad/web build`.

## Review Focus

These are the input classes and failure modes the spec implies but no single task test fully exercises. The owning task's tests pin each one:

1. **Print survives the shell rewrite.** `@media print` hides `[data-shell]`; a rewritten AppShell that drops the attribute prints the sidebar/header into the official report. (Task 8)
2. **Long Arabic labels and RTL overflow.** Sidebar items, toast titles, dialog titles, and table cells must wrap or truncate without pushing controls out of the viewport or flipping layout. (Tasks 7, 8, 10, 13)
3. **Focus return after overlays.** Drawer, ConfirmDialog, and PromptDialog must return focus to the element that opened them; closing one overlay while another is opening must not strand focus. (Tasks 5, 8, 13)
4. **Reduced motion.** Drawer slide, skeleton pulse, and toast entrance must be inert under `prefers-reduced-motion: reduce`, including when `tailwindcss-animate` classes are present. (Tasks 2, 5, 8)
5. **LTR data inside RTL text.** Emails, ISO dates, percentages, and Latin identifiers need `dir="ltr"` where the spec says so, and `tabular-nums` so changing values do not shift width. (Tasks 9, 11)

---

### Task 1: UI test harness and UI dependencies

**Files:**
- Modify: `apps/web/package.json` (dependencies)
- Modify: `apps/web/vitest.config.ts`
- Create: `apps/web/vitest.setup.ts`
- Create: `apps/web/src/test/harness.test.tsx`
- Modify: `pnpm-lock.yaml` (via pnpm only)

**Interfaces:**
- Consumes: nothing.
- Produces: `vitest` can render React components — include glob `src/**/*.test.{ts,tsx}`, `environment: 'jsdom'`, `setupFiles: ['./vitest.setup.ts']`, `@/` alias → `apps/web/src`. Installs the libraries later tasks import: `lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tailwindcss-animate`, `@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-label`, `@radix-ui/react-slot`, `@radix-ui/react-toast`, `@radix-ui/react-visually-hidden`, and dev deps `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `@vitejs/plugin-react`.

- [ ] **Step 1: Write the failing harness test** in `apps/web/src/test/harness.test.tsx`

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

function Probe() {
  return <button type="button">مرحبا</button>;
}

describe('UI test harness', () => {
  it('renders a React component into jsdom with jest-dom matchers', () => {
    render(<Probe />);
    expect(screen.getByRole('button', { name: 'مرحبا' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/test/harness.test.tsx`
Expected: FAIL — `No test files found` (the include glob is `src/**/*.test.ts`, which does not match `.tsx`), or a JSX parse error.

- [ ] **Step 3: Install dependencies**

Run:
```bash
pnpm --filter @oriachad/web add lucide-react class-variance-authority clsx tailwind-merge tailwindcss-animate @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-label @radix-ui/react-slot @radix-ui/react-toast @radix-ui/react-visually-hidden
pnpm --filter @oriachad/web add -D jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @vitejs/plugin-react
```
Expected: both commands end with `Done`.

- [ ] **Step 4: Replace `apps/web/vitest.config.ts`**

```ts
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
  },
});
```

- [ ] **Step 5: Create `apps/web/vitest.setup.ts`**

```ts
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => cleanup());

// jsdom lacks the layout APIs Radix primitives touch during focus/portal work.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};
```

- [ ] **Step 6: Run the harness test to verify it passes**

Run: `pnpm --filter @oriachad/web exec vitest run src/test/harness.test.tsx`
Expected: PASS, 1 test.

- [ ] **Step 7: Run the whole web suite (the 12 existing tests must still pass under jsdom)**

Run: `pnpm --filter @oriachad/web test`
Expected: PASS — 5 files, 13 tests, 0 failures.

- [ ] **Step 8: Commit**

```bash
git add apps/web/package.json apps/web/vitest.config.ts apps/web/vitest.setup.ts apps/web/src/test/harness.test.tsx pnpm-lock.yaml
git commit -m "test(web): component test harness (jsdom + testing library) and UI dependencies"
```

---

### Task 2: Design tokens and global base layer

**Files:**
- Modify: `apps/web/tailwind.config.ts`
- Modify: `apps/web/src/app/globals.css`
- Create: `apps/web/src/lib/design-tokens.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: Tailwind colors — `ocean` (DEFAULT/light), `sky`, `sand`, `ink`, `clay`, `brand` (DEFAULT/dark/light aliased to ocean), and the semantic tokens the codebase already references: `background`, `foreground`, `card.{DEFAULT,foreground}`, `muted.{DEFAULT,foreground}`, `primary.{DEFAULT,foreground}`, `secondary.{DEFAULT,foreground}`, `accent.{DEFAULT,foreground}`, `destructive.{DEFAULT,foreground}`, `success`, `warning`, `border`, `input`, `ring`. The `slate` scale is remapped to a warm neutral ramp (same shade numbers) so existing files adopt the palette with no per-file rewrite. CSS custom properties are HSL channel triplets declared in `:root`; Tailwind colors resolve as `hsl(var(--token) / <alpha-value>)`.

- [ ] **Step 1: Write the failing token test** in `apps/web/src/lib/design-tokens.test.ts`

```ts
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import config from '../../tailwind.config';

const srcRoot = fileURLToPath(new URL('..', import.meta.url));
const colors = (config as { theme: { extend: { colors: Record<string, unknown> } } }).theme.extend
  .colors;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx$/.test(entry)) out.push(full);
  }
  return out;
}

describe('design tokens', () => {
  it('declares every semantic token the app references in Tailwind', () => {
    const tokenPattern =
      /\b(?:bg|text|border|ring|divide|placeholder|accent|caret|outline|fill|stroke)-(background|foreground|card|card-foreground|muted|muted-foreground|primary|primary-foreground|secondary|secondary-foreground|accent|accent-foreground|destructive|destructive-foreground|success|warning|border|input|ring)\b/g;

    const missing = new Set<string>();
    for (const file of walk(srcRoot)) {
      for (const match of readFileSync(file, 'utf8').matchAll(tokenPattern)) {
        const token = match[1]!;
        const [base, shade] = token.split('-');
        const value = (colors as Record<string, unknown>)[base!];
        const defined =
          typeof value === 'string'
            ? shade === undefined
            : value !== null &&
              typeof value === 'object' &&
              (value as Record<string, unknown>)[shade ?? 'DEFAULT'] !== undefined;
        if (!defined) missing.add(token);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('defines the palette from the spec and maps it to CSS variables', () => {
    const palette = colors as Record<string, string | { DEFAULT: string; light?: string }>;
    const ocean = palette.ocean as { DEFAULT: string; light: string };
    expect(ocean.DEFAULT).toContain('--ocean');
    expect(ocean.light).toContain('--ocean-light');
    expect(String(palette.sky)).toContain('--sky');
    expect(String(palette.sand)).toContain('--sand');
    expect(String(palette.ink)).toContain('--ink');
    expect(String(palette.clay)).toContain('--clay');
  });

  it('sets color-scheme, a base focus-visible ring, and reduced-motion in globals.css', () => {
    const css = readFileSync(path.join(srcRoot, 'app/globals.css'), 'utf8');
    expect(css).toContain('color-scheme: light');
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/lib/design-tokens.test.ts`
Expected: FAIL — missing tokens (`background`, `card`, `muted`, …) and `--ocean` undefined.

- [ ] **Step 3: Replace `apps/web/tailwind.config.ts`**

```ts
import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const token = (name: string) => `hsl(var(${name}) / <alpha-value>)`;

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-plex-arabic)', 'Tahoma', 'sans-serif'],
        display: ['var(--font-cairo)', 'Cairo', 'Tahoma', 'sans-serif'],
        arabic: ['Cairo', 'Tahoma', 'sans-serif'],
      },
      fontSize: {
        xs: ['12px', { lineHeight: '1.6' }],
        sm: ['13px', { lineHeight: '1.7' }],
        base: ['14px', { lineHeight: '1.7' }],
        lg: ['15px', { lineHeight: '1.6' }],
        xl: ['20px', { lineHeight: '1.5' }],
        '2xl': ['28px', { lineHeight: '1.35' }],
      },
      colors: {
        ocean: { DEFAULT: token('--ocean'), light: token('--ocean-light') },
        sky: token('--sky'),
        sand: token('--sand'),
        ink: token('--ink'),
        clay: token('--clay'),
        background: token('--background'),
        foreground: token('--foreground'),
        card: { DEFAULT: token('--card'), foreground: token('--card-foreground') },
        muted: { DEFAULT: token('--muted'), foreground: token('--muted-foreground') },
        primary: { DEFAULT: token('--primary'), foreground: token('--primary-foreground') },
        secondary: { DEFAULT: token('--secondary'), foreground: token('--secondary-foreground') },
        accent: { DEFAULT: token('--accent'), foreground: token('--accent-foreground') },
        destructive: {
          DEFAULT: token('--destructive'),
          foreground: token('--destructive-foreground'),
        },
        success: token('--success'),
        warning: token('--warning'),
        border: token('--border'),
        input: token('--input'),
        ring: token('--ring'),
        brand: {
          DEFAULT: token('--primary'),
          dark: '#082F49',
          light: token('--ocean-light'),
        },
        slate: {
          50: '#FAF7F2',
          100: '#F5F0E8',
          200: '#E7E0D4',
          300: '#D6CCBC',
          400: '#A8A29E',
          500: '#78716C',
          600: '#57534E',
          700: '#44403C',
          800: '#292524',
          900: '#1C1917',
          950: '#0C0A09',
        },
      },
    },
  },
  plugins: [animate],
} satisfies Config;
```

- [ ] **Step 4: Replace `apps/web/src/app/globals.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  color-scheme: light;

  /* Palette (spec): ocean, ocean-light, sky, sand, ink, clay. HSL channels for Tailwind alpha. */
  --ocean: 202 80% 24%;
  --ocean-light: 204 94% 94%;
  --sky: 199 89% 48%;
  --sand: 37 39% 94%;
  --ink: 24 10% 10%;
  --clay: 25 5% 45%;

  /* Semantic tokens — the codebase already references these names in 500+ places. */
  --background: 37 39% 94%;
  --foreground: 24 10% 10%;
  --card: 0 0% 100%;
  --card-foreground: 24 10% 10%;
  --muted: 38 33% 91%;
  --muted-foreground: 25 5% 45%;
  --primary: 202 80% 24%;
  --primary-foreground: 0 0% 100%;
  --secondary: 204 94% 94%;
  --secondary-foreground: 202 80% 24%;
  --accent: 204 94% 94%;
  --accent-foreground: 202 80% 24%;
  --destructive: 3 71% 41%;
  --destructive-foreground: 0 0% 100%;
  --success: 142 72% 29%;
  --warning: 26 90% 37%;
  --border: 38 28% 87%;
  --input: 38 28% 87%;
  --ring: 199 89% 48%;

  --font-arabic: 'Cairo', 'Tahoma', sans-serif;
}

html {
  direction: rtl;
}

body {
  @apply bg-background text-foreground antialiased;
}

@layer base {
  :focus-visible {
    outline: 2px solid hsl(var(--ring));
    outline-offset: 2px;
  }

  ::selection {
    background-color: hsl(var(--ocean-light));
    color: hsl(var(--ink));
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  ::before,
  ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

- [ ] **Step 5: Run the token test to verify it passes**

Run: `pnpm --filter @oriachad/web exec vitest run src/lib/design-tokens.test.ts`
Expected: PASS, 3 tests.

- [ ] **Step 6: Run typecheck and the full suite**

Run: `pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web test`
Expected: both PASS.

- [ ] **Step 7: Commit**

```bash
pnpm prettier --write apps/web/tailwind.config.ts apps/web/src/app/globals.css apps/web/src/lib/design-tokens.test.ts
git add apps/web/tailwind.config.ts apps/web/src/app/globals.css apps/web/src/lib/design-tokens.test.ts
git commit -m "feat(web): design tokens — ocean/sand palette, semantic tokens, focus and reduced-motion base layer"
```

---

### Task 3: Typography — IBM Plex Sans Arabic body, Cairo display

**Files:**
- Modify: `apps/web/src/app/layout.tsx`
- Create: `apps/web/src/lib/typography.test.ts`

**Interfaces:**
- Consumes: `fontFamily.sans|display|arabic` and `fontSize` from Task 2.
- Produces: `--font-plex-arabic` and `--font-cairo` CSS variables set on `<html>` by `next/font/google`, preloaded with zero FOUT. `font-arabic` stays Cairo so the print layout is unchanged.

- [ ] **Step 1: Write the failing typography test** in `apps/web/src/lib/typography.test.ts`

```ts
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import config from '../../tailwind.config';

const srcRoot = fileURLToPath(new URL('..', import.meta.url));
const theme = (config as { theme: { extend: Record<string, any> } }).theme.extend;

describe('typography', () => {
  it('maps body to IBM Plex Sans Arabic and display to Cairo', () => {
    expect(theme.fontFamily.sans[0]).toBe('var(--font-plex-arabic)');
    expect(theme.fontFamily.display[0]).toBe('var(--font-cairo)');
  });

  it('keeps the print face (font-arabic) on Cairo', () => {
    expect(theme.fontFamily.arabic).toContain('Cairo');
  });

  it('uses the spec type scale', () => {
    expect(theme.fontSize.sm[0]).toBe('13px');
    expect(theme.fontSize.lg[0]).toBe('15px');
    expect(theme.fontSize.xl[0]).toBe('20px');
    expect(theme.fontSize['2xl'][0]).toBe('28px');
  });

  it('loads both fonts with next/font/google variables in the root layout', () => {
    const layout = readFileSync(path.join(srcRoot, 'app/layout.tsx'), 'utf8');
    expect(layout).toContain('IBM_Plex_Sans_Arabic');
    expect(layout).toContain('Cairo');
    expect(layout).toContain('--font-plex-arabic');
    expect(layout).toContain('--font-cairo');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/lib/typography.test.ts`
Expected: FAIL on the layout assertions (font `display` and `fontSize` already exist from Task 2, the layout does not).

- [ ] **Step 3: Replace `apps/web/src/app/layout.tsx`**

```tsx
import { Cairo, IBM_Plex_Sans_Arabic } from 'next/font/google';
import type { Metadata } from 'next';
import './globals.css';

const bodyFont = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-arabic',
  display: 'swap',
});

const displayFont = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['600', '700'],
  variable: '--font-cairo',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'أوريٌاشاد 2',
  description: 'منصة مستشار التوجيه والإرشاد المدرسي',
};

/** Root layout: Arabic, right-to-left, for every page. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${bodyFont.variable} ${displayFont.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
```

- [ ] **Step 4: Run the typography test to verify it passes**

Run: `pnpm --filter @oriachad/web exec vitest run src/lib/typography.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 5: Verify the fonts download in a real build**

Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/web build`
Expected: build succeeds; output lists `/login` and `/` as pages. If the build fails fetching Google Fonts, stop and report — do not replace `next/font/google` with a `<link>` (the spec requires `next/font`).

- [ ] **Step 6: Commit**

```bash
pnpm prettier --write apps/web/src/app/layout.tsx apps/web/src/lib/typography.test.ts
git add apps/web/src/app/layout.tsx apps/web/src/lib/typography.test.ts
git commit -m "feat(web): IBM Plex Sans Arabic body and Cairo display via next/font"
```

---

### Task 4: UI primitives — button, input, label, card, badge, skeleton

**Files:**
- Create: `apps/web/src/lib/utils.ts`
- Create: `apps/web/src/components/ui/button.tsx`
- Create: `apps/web/src/components/ui/input.tsx`
- Create: `apps/web/src/components/ui/label.tsx`
- Create: `apps/web/src/components/ui/card.tsx`
- Create: `apps/web/src/components/ui/badge.tsx`
- Create: `apps/web/src/components/ui/skeleton.tsx`
- Create: `apps/web/src/components/ui/button.test.tsx`
- Create: `apps/web/src/components/ui/input.test.tsx`
- Create: `apps/web/src/components/ui/primitives.test.tsx`

**Interfaces:**
- Consumes: `cn` (below), tokens from Task 2, Radix packages from Task 1.
- Produces:
  - `cn(...inputs: ClassValue[]): string` in `@/lib/utils`
  - `Button` — `forwardRef<HTMLButtonElement>`, props `React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default'|'destructive'|'outline'|'secondary'|'ghost'|'link'; size?: 'default'|'sm'|'lg'|'icon'; asChild?: boolean }`
  - `Input` — `forwardRef<HTMLInputElement>`, `React.InputHTMLAttributes<HTMLInputElement>`
  - `Label` — Radix label, `React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>`
  - `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` — plain divs
  - `Badge` — `React.HTMLAttributes<HTMLSpanElement> & { variant?: 'default'|'secondary'|'destructive'|'success'|'warning'|'outline' }`
  - `Skeleton` — `React.HTMLAttributes<HTMLDivElement>`; `aria-hidden`, `motion-reduce:animate-none`

- [ ] **Step 1: Write the failing button test** in `apps/web/src/components/ui/button.test.tsx`

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  it('renders a real <button> with a visible focus ring and accessible name', () => {
    render(<Button>حفظ</Button>);
    const button = screen.getByRole('button', { name: 'حفظ' });
    expect(button).toBeInTheDocument();
    expect(button.className).toMatch(/focus-visible:ring-2/);
    expect(button.className).toMatch(/focus-visible:ring-ring/);
  });

  it('applies the destructive variant', () => {
    render(<Button variant="destructive">حذف</Button>);
    expect(screen.getByRole('button', { name: 'حذف' }).className).toMatch(/bg-destructive/);
  });

  it('is disabled and reports busy when asked', () => {
    render(
      <Button disabled aria-busy="true">
        جاري…
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'جاري…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('renders as a child element with asChild (navigation stays a real <a>)', () => {
    render(
      <Button asChild>
        <a href="/students">التلاميذ</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'التلاميذ' })).toHaveAttribute('href', '/students');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/ui/button.test.tsx`
Expected: FAIL — `Failed to resolve import "./button"`.

- [ ] **Step 3: Write `apps/web/src/lib/utils.ts`**

```ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

- [ ] **Step 4: Write `apps/web/src/components/ui/button.tsx`**

CVA variants: `default` (`bg-primary text-primary-foreground hover:bg-primary/90`), `destructive` (`bg-destructive text-destructive-foreground hover:bg-destructive/90`), `outline` (`border border-input bg-card hover:bg-muted`), `secondary` (`bg-secondary text-secondary-foreground hover:bg-secondary/80`), `ghost` (`hover:bg-muted`), `link` (`text-primary underline-offset-4 hover:underline`). Sizes: `default` `h-9 px-4 py-2`, `sm` `h-8 px-3 text-xs`, `lg` `h-10 px-6`, `icon` `h-9 w-9`. Base: `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50`. Support `asChild` via `Slot` from `@radix-ui/react-slot`.

- [ ] **Step 5: Write the remaining primitives**

- `input.tsx`: `h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`.
- `label.tsx`: Radix `Label.Root` with `text-sm font-medium leading-none` and `peer-disabled:*`.
- `card.tsx`: `Card` = `rounded-xl border border-border bg-card text-card-foreground shadow-sm`; header `flex flex-col space-y-1.5 p-4`; title `font-display text-lg font-semibold leading-none tracking-tight`; description `text-sm text-muted-foreground`; content `p-4 pt-0`; footer `flex items-center p-4 pt-0`.
- `badge.tsx`: base `inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium`; variants: `default` `border-transparent bg-primary text-primary-foreground`, `secondary` `border-transparent bg-secondary text-secondary-foreground`, `destructive` `border-transparent bg-destructive text-destructive-foreground`, `success` `border-transparent bg-success/15 text-success`, `warning` `border-transparent bg-warning/15 text-warning`, `outline` `text-foreground`.
- `skeleton.tsx`: `<div aria-hidden="true" className={cn('animate-pulse rounded-md bg-muted motion-reduce:animate-none', className)} />` plus `{...props}`.

- [ ] **Step 6: Write the input and card/badge/skeleton tests** in `apps/web/src/components/ui/input.test.tsx` and `apps/web/src/components/ui/primitives.test.tsx`

`input.test.tsx`: renders `<Input type="email" dir="ltr" autoComplete="email" spellCheck={false} />` and asserts `getByRole('textbox')` (type email is a textbox role) has `dir="ltr"`, `autocomplete="email"`, and class `focus-visible:ring-2`.

`primitives.test.tsx`: `Card` renders `rounded-xl` and `bg-card`; `Badge variant="destructive"` renders `bg-destructive`; `Skeleton` is `aria-hidden="true"` and has `motion-reduce:animate-none`; `Label htmlFor` associates with an input (`getByLabelText`).

- [ ] **Step 7: Run the three test files to verify they pass**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/ui`
Expected: PASS — 3 files.

- [ ] **Step 8: Run typecheck, then the full suite**

Run: `pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web test`
Expected: both PASS.

- [ ] **Step 9: Commit**

```bash
pnpm prettier --write apps/web/src/lib/utils.ts apps/web/src/components/ui
git add apps/web/src/lib/utils.ts apps/web/src/components/ui
git commit -m "feat(web): shadcn-style primitives — button, input, label, card, badge, skeleton"
```

---

### Task 5: Overlays — dialog, confirm dialog, dropdown menu, toast

**Files:**
- Create: `apps/web/src/components/ui/dialog.tsx`
- Create: `apps/web/src/components/ui/confirm-dialog.tsx`
- Create: `apps/web/src/components/ui/dropdown-menu.tsx`
- Create: `apps/web/src/components/ui/use-toast.ts`
- Create: `apps/web/src/components/ui/toaster.tsx`
- Create: `apps/web/src/components/ui/dialog.test.tsx`
- Create: `apps/web/src/components/ui/confirm-dialog.test.tsx`
- Create: `apps/web/src/components/ui/toast.test.tsx`

**Interfaces:**
- Consumes: `cn`, tokens, Radix dialog/dropdown/toast from Task 1.
- Produces:
  - `Dialog`, `DialogTrigger`, `DialogContent` (`{ className?, children, ...props }`, requires a `DialogTitle` inside), `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `DialogClose`. Content has `role="dialog"` (Radix), `overscroll-contain`, `touch-manipulation` on the overlay, and `motion-safe:` entrance animations.
  - `ConfirmDialog({ open, onOpenChange, title, description, confirmLabel?, cancelLabel?, destructive?, busy?, onConfirm })` — `role="alertdialog"`, initial focus on cancel, focus returned to the opener by Radix on close.
  - `DropdownMenu*` shadcn-compatible wrappers used by the header account menu.
  - `toast({ title, description?, variant?: 'default'|'destructive'|'success', action?: { label: string; onClick: () => void } }): string` (module-level, usable outside React), `useToasts(): ToastItem[]`, and `<Toaster />` (renders Radix toast viewport, `aria-live="polite"`, auto-dismiss after 6s, pause on hover).

- [ ] **Step 1: Write the failing dialog test** in `apps/web/src/components/ui/dialog.test.tsx`

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './dialog';

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>فتح</DialogTrigger>
      <DialogContent>
        <DialogTitle>عنوان النافذة</DialogTitle>
        <DialogDescription>وصف النافذة</DialogDescription>
        <button type="button">داخل النافذة</button>
      </DialogContent>
    </Dialog>
  );
}

describe('Dialog', () => {
  it('moves focus into the dialog, traps Tab, closes on Escape, and returns focus', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'فتح' });
    await user.click(opener);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog.className).toMatch(/overscroll-contain/);
    expect(dialog.className).toMatch(/motion-reduce:animate-none/);

    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/ui/dialog.test.tsx`
Expected: FAIL — cannot resolve `./dialog`.

- [ ] **Step 3: Write `dialog.tsx`** (shadcn structure on Radix)

Overlay: `fixed inset-0 z-50 bg-ink/40 touch-manipulation` + `data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none`. Content: `fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-card p-6 shadow-xl overscroll-contain max-h-[85vh] overflow-y-auto motion-reduce:animate-none` with `motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:zoom-in-95`. Wrap children in `DialogPrimitive.Content`; include `DialogPrimitive.Close` with `aria-label="إغلاق"` and `X` from lucide. Include a `VisuallyHidden` fallback is **not** used — tests and callers must pass a `DialogTitle`.

- [ ] **Step 4: Write `confirm-dialog.tsx`**

```tsx
export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
}
```
Render a `Dialog` whose content uses `role="alertdialog"` via `DialogContent` prop passthrough. Body: title (`DialogTitle`), description, footer with `Button variant="outline"` (autoFocus) and `Button variant={destructive ? 'destructive' : 'default'}` with `aria-busy={busy}` and `disabled={busy}`. Confirm calls `void onConfirm()`; the caller closes the dialog in its own handler.

- [ ] **Step 5: Write `dropdown-menu.tsx`** — shadcn-style re-exports (`DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent` aligned `end`, `DropdownMenuItem`, `DropdownMenuSeparator`, `DropdownMenuLabel`). Content: `absolute z-50 mt-2 min-w-[10rem] rounded-lg border border-border bg-card p-1 shadow-xl`.

- [ ] **Step 6: Write the confirm, dropdown-usage-safe toast store and tests**

`use-toast.ts`: module array + listener set; `toast()` pushes an item with an incrementing id, notifies, and schedules removal after 6000 ms; `useToasts()` subscribes via `useSyncExternalStore`. `toaster.tsx`: maps items to `ToastPrimitive.Root` inside `ToastPrimitive.Provider` + `Viewport` (`fixed bottom-4 end-4 z-[100] flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2`), each with `aria-live="polite"`, title, description, optional action button, and a close button `aria-label="إغلاق الإشعار"`.

`confirm-dialog.test.tsx`: cancel calls `onOpenChange(false)` only; confirm calls `onConfirm` once; destructive variant renders `bg-destructive`; has `role="alertdialog"`; initial focus is the cancel button.

`toast.test.tsx`: `render(<Toaster />)`; `act(() => toast({ title: 'تم الحفظ' }))`; assert `screen.getByText('تم الحفظ')`; click the action label and assert its `onClick` ran; assert the viewport has `aria-live="polite"`.

- [ ] **Step 7: Run the overlay tests to verify they pass**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/ui`
Expected: PASS — 6 files.

- [ ] **Step 8: Commit**

```bash
pnpm prettier --write apps/web/src/components/ui
git add apps/web/src/components/ui
git commit -m "feat(web): dialog, confirm dialog, dropdown menu and toast primitives"
```

---

### Task 6: Accessibility baseline — skip link and landmarks

**Files:**
- Create: `apps/web/src/components/a11y/skip-link.tsx`
- Create: `apps/web/src/components/a11y/skip-link.test.tsx`
- Modify: `apps/web/src/app/layout.tsx` (render the skip link)
- Modify: `apps/web/src/app/login/page.tsx`, `signup/page.tsx`, `pending/page.tsx` (main landmarks with `id="main-content"`)

**Interfaces:**
- Consumes: tokens from Task 2.
- Produces: `<SkipLink />` — an `<a href="#main-content">` that is `sr-only focus:not-sr-only` and becomes a visible primary button at `focus:`; it is the first focusable element in `<body>`. Every page's main region has `id="main-content"` and `tabIndex={-1}`.

- [ ] **Step 1: Write the failing test** in `apps/web/src/components/a11y/skip-link.test.tsx`

```tsx
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SkipLink } from './skip-link';

const appRoot = fileURLToPath(new URL('../../app', import.meta.url));

describe('SkipLink', () => {
  it('links to the main content and is hidden until focused', () => {
    render(<SkipLink />);
    const link = screen.getByRole('link', { name: 'تخطَّ إلى المحتوى' });
    expect(link).toHaveAttribute('href', '#main-content');
    expect(link.className).toMatch(/sr-only/);
    expect(link.className).toMatch(/focus:not-sr-only/);
  });

  it('is rendered first in the root layout and every auth page exposes the target', () => {
    const layout = readFileSync(path.join(appRoot, 'layout.tsx'), 'utf8');
    expect(layout).toContain('<SkipLink');
    for (const page of ['login/page.tsx', 'signup/page.tsx', 'pending/page.tsx']) {
      expect(readFileSync(path.join(appRoot, page), 'utf8')).toContain('id="main-content"');
    }
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/a11y/skip-link.test.tsx`
Expected: FAIL — cannot resolve `./skip-link`.

- [ ] **Step 3: Write `skip-link.tsx`**

```tsx
export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-[200] focus-visible:ring-2 focus-visible:ring-ring"
    >
      تخطَّ إلى المحتوى
    </a>
  );
}
```

- [ ] **Step 4: Render it in the root layout** — `<body className="font-sans"><SkipLink />{children}</body>`.

- [ ] **Step 5: Turn the auth pages' outer containers into landmarks**

- `login/page.tsx`: `<main id="main-content" tabIndex={-1} className="…">` (it is already `<main>`).
- `signup/page.tsx`: wrap the `mx-auto max-w-md px-4 py-12` container in `<main id="main-content" tabIndex={-1}>`.
- `pending/page.tsx`: same treatment on its outer container.

- [ ] **Step 6: Run the skip-link test, then typecheck and suite**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/a11y/skip-link.test.tsx && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web test`
Expected: all PASS.

- [ ] **Step 7: Commit**

```bash
pnpm prettier --write apps/web/src/components/a11y apps/web/src/app/layout.tsx apps/web/src/app/login/page.tsx apps/web/src/app/signup/page.tsx apps/web/src/app/pending/page.tsx
git add apps/web/src/components/a11y apps/web/src/app/layout.tsx apps/web/src/app/login/page.tsx apps/web/src/app/signup/page.tsx apps/web/src/app/pending/page.tsx
git commit -m "feat(a11y): skip-to-content link and main landmarks on every page"
```

---

### Task 7: Sidebar — grouped sections, icons, nested-route active state

**Files:**
- Modify: `packages/shared/src/menu.ts`
- Modify: `packages/shared/src/menu.test.ts`
- Create: `apps/web/src/components/shell/nav-icons.tsx`
- Create: `apps/web/src/components/shell/sidebar.tsx` (replace `Sidebar.tsx`; delete the old file)
- Create: `apps/web/src/components/shell/sidebar.test.tsx`

**Interfaces:**
- Consumes: `MenuItem` from `@oriachad/shared`.
- Produces:
  - `export type MenuGroup = 'main' | 'school' | 'planning' | 'casework' | 'admin' | 'support'`
  - `MenuItem` gains `group: MenuGroup`
  - `export const MENU_GROUP_LABELS: Record<MenuGroup, string>`
  - `export function groupMenu(items: MenuItem[]): { group: MenuGroup; labelAr: string; items: MenuItem[] }[]` — preserves item order, omits empty groups.
  - `navIcon(key: string): LucideIcon` in `@/components/shell/nav-icons`.
  - `Sidebar({ items, onNavigate? }: { items: MenuItem[]; onNavigate?: () => void })` — renders one `<nav aria-label="القائمة الرئيسية">` with a labelled `<ul aria-label={labelAr}>` per group; active when `item.available && (pathname === item.href || pathname.startsWith(item.href + '/'))` except `href === '/'` which requires exact match; active link is `bg-secondary text-secondary-foreground font-medium border-s-2 border-primary`; every link has `focus-visible:ring-2 focus-visible:ring-ring`; unavailable items keep the `قريبًا` badge.

- [ ] **Step 1: Write the failing shared-menu test** in `packages/shared/src/menu.test.ts` (append a new `describe` block)

```ts
import { groupMenu, MENU_GROUP_LABELS } from './menu';

describe('menu groups', () => {
  it('gives every item a group with an Arabic label', () => {
    for (const item of [...menuFor('ADMIN', null), ...menuFor('ADVISER', 'SECONDARY')]) {
      expect(Object.keys(MENU_GROUP_LABELS)).toContain(item.group);
    }
  });

  it('groups items in first-seen order and drops empty groups', () => {
    const groups = groupMenu(menuFor('ADVISER', 'MIDDLE'));
    expect(groups.length).toBeGreaterThan(1);
    expect(groups.flatMap((g) => g.items).map((i) => i.key)).toEqual(
      menuFor('ADVISER', 'MIDDLE').map((i) => i.key),
    );
    for (const group of groups) expect(group.items.length).toBeGreaterThan(0);
  });

  it('puts casework routes together for the secondary adviser', () => {
    const groups = groupMenu(menuFor('ADVISER', 'SECONDARY'));
    const casework = groups.find((g) => g.group === 'casework');
    expect(casework?.items.map((i) => i.key)).toEqual(
      expect.arrayContaining(['interviews', 'catalogue', 'orientation']),
    );
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/shared test`
Expected: FAIL — `groupMenu` is not exported.

- [ ] **Step 3: Implement groups in `packages/shared/src/menu.ts`**

Extend each `Entry` to `[key, labelAr, group]` (or add a `GROUP_OF: Record<string, MenuGroup>` map — choose the map so the existing entry arrays stay untouched). Assignments: `home → main`; `students`, `documents`, `term-analysis`, `guidance-pathway → school`; `program`, `journal → planning`; `interviews`, `catalogue`, `orientation`, `councils`, `university → casework`; `members`, `reference-cards`, `diagnoses`, `school-years`, `settings`, `statistics → admin`; `help → support`. Export `MENU_GROUP_LABELS = { main: 'الرئيسية', school: 'بيانات المدرسة', planning: 'التخطيط والمتابعة', casework: 'الحالات والإرشاد', admin: 'الإدارة', support: 'الدعم' }` and `groupMenu`.

- [ ] **Step 4: Rebuild `@oriachad/shared` and run its suite**

Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared test`
Expected: PASS — the existing menu tests plus 3 new ones.

- [ ] **Step 5: Write the failing sidebar test** in `apps/web/src/components/shell/sidebar.test.tsx`

```tsx
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pathname = vi.fn();
vi.mock('next/navigation', () => ({ usePathname: () => pathname() }));

const { Sidebar } = await import('./sidebar');

const items = [
  { key: 'home', labelAr: 'الرئيسية', href: '/', available: true, group: 'main' as const },
  { key: 'students', labelAr: 'التلاميذ', href: '/students', available: true, group: 'school' as const },
  { key: 'interviews', labelAr: 'المقابلات', href: '/casework/interviews', available: true, group: 'casework' as const },
  { key: 'documents', labelAr: 'الوثائق', href: '/soon', available: false, group: 'school' as const },
];

describe('Sidebar', () => {
  beforeEach(() => pathname.mockReturnValue('/'));

  it('renders a labelled section per group with an icon per item', () => {
    render(<Sidebar items={items} />);
    expect(screen.getByRole('navigation', { name: 'القائمة الرئيسية' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'بيانات المدرسة' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /التلاميذ/ });
    expect(link.querySelector('svg')).not.toBeNull();
    expect(link.querySelector('span')?.className).toMatch(/truncate/);
  });

  it('marks a parent route active for nested pages but keeps "/" exact', () => {
    pathname.mockReturnValue('/students/123');
    render(<Sidebar items={items} />);
    expect(screen.getByRole('link', { name: /التلاميذ/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /الرئيسية/ })).not.toHaveAttribute('aria-current');

    pathname.mockReturnValue('/');
    render(<Sidebar items={items} />);
    expect(screen.getAllByRole('link', { name: /الرئيسية/ })[1]).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('marks unavailable items as arriving soon and gives links a focus ring', () => {
    render(<Sidebar items={items} />);
    const soon = screen.getByRole('link', { name: /الوثائق/ });
    expect(soon).toHaveAttribute('href', '/soon');
    expect(soon.textContent).toContain('قريبًا');
    expect(soon.className).toMatch(/focus-visible:ring-2/);
  });
});
```

- [ ] **Step 6: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/shell/sidebar.test.tsx`
Expected: FAIL — cannot resolve `./sidebar`.

- [ ] **Step 7: Write `nav-icons.tsx` and `sidebar.tsx`**

`nav-icons.tsx`: a `Record<string, LucideIcon>` for every menu key (`home: Home`, `students: Users`, `program: CalendarRange`, `interviews: MessagesSquare`, `catalogue: BookOpen`, `journal: NotebookText`, `orientation: Compass`, `councils: Landmark`, `university: GraduationCap`, `documents: Files`, `help: CircleHelp`, `members: UserCog`, `reference-cards: IdCard`, `diagnoses: Stethoscope`, `school-years: CalendarClock`, `settings: Settings`, `statistics: ChartNoAxesColumn`) with a `Circle` fallback; `navIcon(key)` returns the icon component.

`sidebar.tsx`: map `groupMenu(items)` to sections; `const Icon = navIcon(item.key)`; `<Icon aria-hidden className="size-4 shrink-0" />`; label span `truncate`; active styling as specified; delete `Sidebar.tsx` and update the imports in `AppShell.tsx` (`./Sidebar` → `./sidebar`).

- [ ] **Step 8: Run the sidebar tests, shared tests, typecheck, and suite**

Run: `pnpm --filter @oriachad/shared test && pnpm --filter @oriachad/web exec vitest run src/components/shell && pnpm --filter @oriachad/web typecheck`
Expected: all PASS.

- [ ] **Step 9: Commit**

```bash
pnpm prettier --write packages/shared/src/menu.ts packages/shared/src/menu.test.ts apps/web/src/components/shell
git add packages/shared/src/menu.ts packages/shared/src/menu.test.ts apps/web/src/components/shell apps/web/src/components/shell/Sidebar.tsx
git commit -m "feat(nav): grouped sidebar with lucide icons and nested-route active state"
```

---

### Task 8: AppShell and header — logo, drawer with focus trap, loading regions

**Files:**
- Modify: `apps/web/src/components/shell/AppShell.tsx`
- Create: `apps/web/src/components/shell/app-shell.test.tsx`

**Interfaces:**
- Consumes: `Dialog` (Task 5), `Button` (Task 4), `Skeleton` (Task 4), `Sidebar` (Task 7), `navIcon` (Task 7).
- Produces: `AppShell({ children }: { children: ReactNode })` — unchanged export. Header uses the `مدرج`/`GraduationCap` logo mark + brand name `أوريٌاشاد` with `translate="no"`, hamburger `Button size="icon" variant="ghost"` with `aria-label="فتح القائمة"` and a lucide menu icon (no `☰`), account `DropdownMenu` with profile/logout, plus NotificationBell/HelpButton/YearSelector/AboutDialog. Drawer is a Radix `Dialog` (`lg:hidden`) with `overscroll-contain` and `touch-manipulation`, slide animation gated by `motion-safe:`, closes on navigation. Loading state is `<div aria-live="polite" aria-busy="true" className="p-8"><Skeleton …/></div>` (no literal `...`). `<main id="main-content" tabIndex={-1}>`. `data-shell` stays on the desktop aside, drawer content wrapper, and header/banner wrapper.

- [ ] **Step 1: Write the failing AppShell test** in `apps/web/src/components/shell/app-shell.test.tsx`

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

const sessionState: { session: unknown } = { session: null };
vi.mock('@/lib/session', () => ({
  useSession: () => ({ session: sessionState.session, reload: vi.fn() }),
  getSelectedYearId: () => null,
  logout: vi.fn(),
  setSelectedYearId: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn().mockResolvedValue(null),
  ApiClientError: class extends Error {},
}));

const { AppShell } = await import('./AppShell');

const activeSession = {
  user: { id: 1, fullName: 'أمين المستشار', role: 'ADVISER', schoolType: 'MIDDLE', status: 'ACTIVE' },
  currentYearId: 1,
  subscription: null,
};

describe('AppShell', () => {
  it('announces loading with aria-live and shows a skeleton, not "..."', () => {
    sessionState.session = null;
    const { container } = render(<AppShell>محتوى</AppShell>);
    const region = container.querySelector('[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(container.textContent).not.toContain('...');
  });

  it('renders a labelled hamburger with an SVG icon (no ☰ character)', () => {
    sessionState.session = activeSession;
    const { container } = render(<AppShell>محتوى</AppShell>);
    const burger = screen.getByRole('button', { name: 'فتح القائمة' });
    expect(burger.textContent).not.toContain('☰');
    expect(burger.querySelector('svg')).not.toBeNull();
    expect(container.textContent).not.toContain('☰');
  });

  it('keeps data-shell for print and exposes the skip target', () => {
    sessionState.session = activeSession;
    const { container } = render(<AppShell>محتوى</AppShell>);
    expect(container.querySelectorAll('[data-shell]').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('main#main-content')).not.toBeNull();
  });

  it('opens the drawer in a modal dialog, traps focus, and returns it on Escape', async () => {
    sessionState.session = activeSession;
    const user = userEvent.setup();
    render(<AppShell>محتوى</AppShell>);
    const burger = screen.getByRole('button', { name: 'فتح القائمة' });
    await user.click(burger);
    const drawer = await screen.findByRole('dialog');
    await waitFor(() => expect(drawer.contains(document.activeElement)).toBe(true));
    expect(drawer.className).toMatch(/overscroll-contain/);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(document.activeElement).toBe(burger));
  });

  it('brand name is not translated by machine translation', () => {
    sessionState.session = activeSession;
    render(<AppShell>محتوى</AppShell>);
    expect(screen.getByText('أوريٌاشاد')).toHaveAttribute('translate', 'no');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/shell/app-shell.test.tsx`
Expected: FAIL — `aria-live` missing, literal `☰` present, no dialog, no brand name.

- [ ] **Step 3: Rewrite `AppShell.tsx`**

Structure (keep the existing session/status/readOnly/subscription logic untouched):

```
<div className="min-h-screen bg-background lg:flex">
  <aside data-shell className="hidden w-64 shrink-0 border-e border-border bg-card p-4 lg:block">
    <Logo /> <Sidebar items={items} />
  </aside>
  <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
    <DialogContent side="start" className="lg:hidden inset-y-0 start-0 h-full w-72 max-w-[85vw] translate-x-0 translate-y-0 rounded-none border-e p-4 …">
      <DialogTitle className="sr-only">القائمة الرئيسية</DialogTitle>
      <Logo /> <Sidebar items={items} onNavigate={() => setDrawerOpen(false)} />
    </DialogContent>
  </Dialog>
  <div className="flex min-w-0 flex-1 flex-col">
    <div data-shell>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-card/95 px-4 py-2.5 shadow-sm backdrop-blur">
        … hamburger, Logo (compact), brand name, NotificationBell, HelpButton, YearSelector, AboutDialog, account DropdownMenu (profile + logout) …
      </header>
      … banners unchanged …
    </div>
    <main id="main-content" tabIndex={-1} className="flex-1 p-4 lg:p-6">{children}</main>
  </div>
</div>
```

`DialogContent` needs a `side` variant for the drawer: extend `dialog.tsx` with an optional `side?: 'center' | 'start'` prop — when `start`, use `inset-y-0 start-0 h-full w-72 max-w-[85vw] translate-x-0 translate-y-0 rounded-none border-e` and `motion-safe:data-[state=open]:slide-in-from-start`. Keep the overlay's `touch-manipulation` and add `overscroll-contain` to the content.

The hamburger must sit inside the header's `<div data-shell>` so print hides it. Logout moves into the account `DropdownMenu` (trigger: user initials circle `aria-label={session.user.fullName}`); the dropdown item calls `void logout()`. Keep a visible `تسجيل الخروج` item so the existing e2e selector still finds it by text.

- [ ] **Step 4: Run the AppShell test to verify it passes**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/shell/app-shell.test.tsx`
Expected: PASS, 5 tests.

- [ ] **Step 5: Run typecheck, lint, and the full suite**

Run: `pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
pnpm prettier --write apps/web/src/components/shell
git add apps/web/src/components/shell
git commit -m "feat(shell): branded header, Radix drawer with focus trap, designed loading state"
```

---

### Task 9: Login and signup — split branding layout

**Files:**
- Modify: `apps/web/src/app/login/page.tsx`
- Modify: `apps/web/src/app/signup/page.tsx`
- Create: `apps/web/src/components/auth/auth-shell.tsx`
- Create: `apps/web/src/app/login/login.test.tsx`
- Create: `apps/web/src/app/signup/signup.test.tsx`

**Interfaces:**
- Consumes: `Button`, `Input`, `Label`, `Card` (Task 4), tokens (Task 2).
- Produces: `AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode })` — two-column layout (`lg:grid lg:grid-cols-[minmax(0,1fr)_28rem]`): the ocean branding panel with logo, `أوريٌاشاد` (`translate="no"`), tagline `منصة مستشار التوجيه والإرشاد المدرسي`, and a decorative pattern; the form column is a `Card` with `id="main-content"` main landmark. On mobile only the form shows (branding collapses to a compact header).

- [ ] **Step 1: Write the failing login test** in `apps/web/src/app/login/login.test.tsx`

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams('expired=1'),
}));
vi.mock('@/lib/api', () => ({
  apiFetch: vi.fn().mockRejectedValue(new Error('boom')),
  ApiClientError: class extends Error {},
}));

const { default: LoginPage } = await import('./page');

describe('LoginPage', () => {
  it('shows branding and the form side by side', () => {
    render(<LoginPage />);
    expect(screen.getByText('أوريٌاشاد')).toHaveAttribute('translate', 'no');
    expect(screen.getByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
  });

  it('does not spell-check the email field and uses correct autocomplete', () => {
    render(<LoginPage />);
    const email = screen.getByLabelText('البريد الإلكتروني');
    expect(email).toHaveAttribute('spellcheck', 'false');
    expect(email).toHaveAttribute('autocomplete', 'email');
    expect(email).toHaveAttribute('dir', 'ltr');
    expect(screen.getByLabelText('كلمة السر')).toHaveAttribute('autocomplete', 'current-password');
  });

  it('moves focus to the error message when sign-in fails', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);
    await user.type(screen.getByLabelText('البريد الإلكتروني'), 'a@b.dz');
    await user.type(screen.getByLabelText('كلمة السر'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'دخول' }));
    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(document.activeElement).toBe(alert));
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/app/login/login.test.tsx`
Expected: FAIL — no branding, no `spellCheck`, no error focus.

- [ ] **Step 3: Write `auth-shell.tsx`** and rewrite the login page

Login form changes: wrap in `AuthShell`; keep `noValidate`, submit handler, and error copy; error `<p role="alert" tabIndex={-1} ref={errorRef}>` and `useEffect(() => { if (error) errorRef.current?.focus(); }, [error])`; email input gets `spellCheck={false}`, `className` from `Input`, label via `Label htmlFor`; submit `<Button className="w-full" disabled={busy} aria-busy={busy}>{busy ? 'دخول…' : 'دخول'}</Button>`; "forgot password" is not in scope.

- [ ] **Step 4: Rewrite the signup page** on the same `AuthShell` and primitives

Keep every request, `signupSchema.safeParse`, and payload identical. Changes only: layout, `Label htmlFor` + `id` on each select and input (fixes the unlinked labels), `Input`/`Button`/`Card`, `spellCheck={false}` on email, focus the error on submit failure, and `dir="ltr"` retained on phone/email/password.

- [ ] **Step 5: Write the failing signup test** in `apps/web/src/app/signup/signup.test.tsx`

Mock `@/lib/api` (`apiFetch` resolving `[]` for the three establishment calls) and assert: `getByLabelText('الولاية')`, `getByLabelText('البلدية')`, `getByLabelText('المؤسسة التعليمية')` all resolve (labels are genuinely associated); `أوريٌاشاد` has `translate="no"`; `getByRole('main')` has `id="main-content"`; submitting without an establishment shows the error and focuses it.

- [ ] **Step 6: Run both auth tests, typecheck, and suite**

Run: `pnpm --filter @oriachad/web exec vitest run src/app/login src/app/signup && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web test`
Expected: all PASS.

- [ ] **Step 7: Commit**

```bash
pnpm prettier --write apps/web/src/components/auth apps/web/src/app/login apps/web/src/app/signup
git add apps/web/src/components/auth apps/web/src/app/login apps/web/src/app/signup
git commit -m "feat(auth): split branding layout, focus management and labelled fields on login and signup"
```

---

### Task 10: Shared page components — PageHeader, EmptyState, StatusBadge, DataTable, Pagination, FilterBar

**Files:**
- Create: `apps/web/src/components/ui/page-header.tsx`
- Create: `apps/web/src/components/ui/empty-state.tsx`
- Create: `apps/web/src/components/ui/status-badge.tsx`
- Create: `apps/web/src/components/ui/data-table.tsx`
- Create: `apps/web/src/components/ui/pagination.tsx`
- Create: `apps/web/src/components/ui/filter-bar.tsx`
- Create: `apps/web/src/components/ui/page-components.test.tsx`

**Interfaces:**
- Consumes: `Button`, `Input`, `Card`, `Badge`, `cn`.
- Produces (all exported from their files):
  - `PageHeader({ title, description?, actions?, backHref? }: { title: string; description?: ReactNode; actions?: ReactNode; backHref?: string })`
  - `EmptyState({ icon?: ReactNode; title: string; description?: string; action?: { label: string; href: string } })`
  - `StatusBadge({ status: 'info'|'success'|'warning'|'danger'|'muted'; children: ReactNode })`
  - `DataTable<T>({ columns, rows, rowKey, empty }: { columns: { key: string; header: string; render: (row: T) => ReactNode; className?: string }[]; rows: T[]; rowKey: (row: T) => string | number; empty?: ReactNode })` — `<table>` with `<caption className="sr-only">` optional via `caption?`, `scope="col"` headers, `tabular-nums` on numeric cells via `className`, horizontal scroll container `overflow-x-auto rounded-xl border border-border bg-card`.
  - `Pagination({ page, pageCount, onPageChange, totalItems? }: { page: number; pageCount: number; onPageChange: (page: number) => void; totalItems?: number })` — «السابق»/«التالي» buttons with `aria-label`, `aria-current="page"`, disabled at bounds, and `صفحة {page} من {pageCount}` copy.
  - `FilterBar({ children, actions? }: { children: ReactNode; actions?: ReactNode })` — `flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-3`.

- [ ] **Step 1: Write the failing component test** in `apps/web/src/components/ui/page-components.test.tsx`

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from './empty-state';
import { PageHeader } from './page-header';
import { Pagination } from './pagination';
import { StatusBadge } from './status-badge';
import { DataTable } from './data-table';

describe('page components', () => {
  it('PageHeader renders a single h1 with an optional action', () => {
    render(<PageHeader title="التلاميذ" actions={<a href="/new">جديد</a>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'التلاميذ' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'جديد' })).toBeInTheDocument();
  });

  it('EmptyState invites the next action instead of just stating emptiness', () => {
    render(<EmptyState title="لا توجد مقابلات اليوم" description="ابدأ بجدولة مقابلة" action={{ label: 'جدولة مقابلة', href: '/casework/interviews' }} />);
    expect(screen.getByText('لا توجد مقابلات اليوم')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'جدولة مقابلة' })).toHaveAttribute('href', '/casework/interviews');
  });

  it('StatusBadge exposes its status through text and colour', () => {
    render(<StatusBadge status="danger">متأخر</StatusBadge>);
    const badge = screen.getByText('متأخر');
    expect(badge.className).toMatch(/bg-destructive/);
  });

  it('DataTable renders scoped headers and rows', () => {
    render(
      <DataTable
        columns={[
          { key: 'name', header: 'الاسم', render: (r: { id: number; name: string }) => r.name },
          { key: 'count', header: 'العدد', render: (r) => <span className="tabular-nums">{r.id}</span> },
        ]}
        rows={[{ id: 1, name: 'أمين' }]}
        rowKey={(r) => r.id}
      />,
    );
    expect(screen.getByRole('columnheader', { name: 'الاسم' })).toHaveAttribute('scope', 'col');
    expect(screen.getByRole('cell', { name: 'أمين' })).toBeInTheDocument();
  });

  it('Pagination disables at the bounds and reports the current page', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={1} pageCount={3} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'السابق' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'التالي' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
    expect(screen.getByText('صفحة 1 من 3')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/ui/page-components.test.tsx`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement the six components** per the interfaces above. Use `font-display text-xl font-semibold` for `PageHeader`'s `h1`; empty-state icon in a `rounded-full bg-secondary p-3 text-secondary-foreground` circle.

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/ui/page-components.test.tsx`
Expected: PASS, 5 tests.

- [ ] **Step 5: Commit**

```bash
pnpm prettier --write apps/web/src/components/ui
git add apps/web/src/components/ui
git commit -m "feat(web): shared page header, empty state, status badge, table, pagination and filter bar"
```

---

### Task 11: Dashboard — priority, skeletons, URL search, abortable fetch

**Files:**
- Create: `apps/web/src/lib/dashboard-format.ts`
- Create: `apps/web/src/lib/use-url-param.ts`
- Create: `apps/web/src/lib/dashboard-format.test.ts`
- Create: `apps/web/src/lib/use-url-param.test.tsx`
- Modify: `apps/web/src/app/(app)/page.tsx`
- Create: `apps/web/src/app/(app)/page.test.tsx`
- Modify: `apps/web/src/components/home/SetupWizard.tsx`

**Interfaces:**
- Consumes: `Card`, `EmptyState`, `Skeleton`, `PageHeader`, `StatusBadge`, `useSearchParams` from `next/navigation`.
- Produces:
  - `formatDayAr(isoDate: string): string` — `Intl.DateTimeFormat('ar-DZ', { dateStyle: 'full' }).format(new Date(isoDate + 'T00:00:00'))`.
  - `formatDateRangeAr(startIso: string, endIso: string): string` — `Intl.DateTimeFormat('ar-DZ', { dateStyle: 'medium' }).formatRange(...)`; falls back to `formatDayAr(start)` when equal.
  - `formatPercentAr(value: number): string` — `new Intl.NumberFormat('ar-DZ', { maximumFractionDigits: 0 }).format(value) + '%'`.
  - `useUrlParam(key: string, fallback?: string): [string, (value: string) => void]` — reads `useSearchParams()`, writes with `router.replace(`${pathname}?${params}`, { scroll: false })`, deletes the key when the value equals the fallback.

- [ ] **Step 1: Write the failing format test** in `apps/web/src/lib/dashboard-format.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { formatDateRangeAr, formatDayAr, formatPercentAr } from './dashboard-format';

describe('dashboard formatting', () => {
  it('formats a day in Arabic (Algeria)', () => {
    expect(formatDayAr('2026-11-13')).toMatch(/2026/);
    expect(formatDayAr('2026-11-13')).not.toMatch(/undefined|Invalid/);
  });

  it('formats a range with both endpoints', () => {
    const text = formatDateRangeAr('2026-11-09', '2026-11-15');
    expect(text).toMatch(/9/);
    expect(text).toMatch(/15/);
  });

  it('formats percentages with a percent sign and Latin digits', () => {
    expect(formatPercentAr(40)).toBe('40%');
    expect(formatPercentAr(100)).toBe('100%');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/lib/dashboard-format.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `dashboard-format.ts`** (exact signatures above).

- [ ] **Step 4: Write the failing URL-param test** in `apps/web/src/lib/use-url-param.test.tsx`

Mock `next/navigation` (`useSearchParams` returns `new URLSearchParams('q=أمين')`, `usePathname` `/`, `useRouter` returns `{ replace }`); render a probe component using `useUrlParam('q')`; assert the initial value is `أمين`, typing `سارة` calls `replace` with an argument whose path is `/` and whose `q` param decodes to `سارة`, and clearing the field calls `replace` with `/` (the parameter is deleted).

- [ ] **Step 5: Implement `use-url-param.ts`, then run both tests**

Run: `pnpm --filter @oriachad/web exec vitest run src/lib/dashboard-format.test.ts src/lib/use-url-param.test.tsx`
Expected: PASS.

- [ ] **Step 6: Write the failing dashboard test** in `apps/web/src/app/(app)/page.test.tsx`

Mock `next/navigation` (`useSearchParams` → `new URLSearchParams('')`, `useRouter` → `{ replace }`, `usePathname` → `/`) and `@/lib/api`. The `apiFetch` mock returns a `TodayView` fixture with: one interview today, one overdue task, no stale follow-ups, `gradeProgress: { term: 'T1', percent: 40, locked: false }`, `setup` all true.

Assertions:
- While loading, there is an `[aria-live="polite"]` region and no literal `...` in the container.
- The overdue card has `bg-destructive/10` (priority is visual) and links to the task.
- The grade progress has `role="progressbar"` **and** `aria-label="اكتمال النقاط"`, and the percent text sits in `tabular-nums`.
- The stale follow-ups card shows the `EmptyState` with a CTA link (empty states invite).
- Typing in the search box calls `router.replace` with `/?q=…` (URL is truth) and the request URL does not double-prefix `/api`.
- `formatDayAr` output is rendered for `data.today` (no raw `YYYY-MM-DD` visible).

- [ ] **Step 7: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run "src/app/(app)/page.test.tsx"`
Expected: FAIL on the new assertions (loading text, priority classes, progress label, URL).

- [ ] **Step 8: Rewrite the dashboard page**

- Wrap the page in `<Suspense>` (Next 15 requires it around `useSearchParams`) with the content in an inner component.
- Fetch with `AbortController`: `useEffect(() => { const c = new AbortController(); apiFetch<TodayView>('/dashboard/today', { signal: c.signal })…; return () => c.abort(); }, [])` — extend `apiFetch` to accept and forward `signal` (type-only change; no behavior change).
- Search: `const [q, setQ] = useUrlParam('q')`; keep the 250 ms debounce; input `autoComplete="off"` with `aria-live="polite"` on the results region.
- Grid: `grid gap-4 lg:grid-cols-3`; overdue + today's interviews in the `lg:col-span-2` column (use a nested `grid gap-4 sm:grid-cols-2`), stale follow-ups and tasks in the remaining column; overdue card `bg-destructive/10 border-destructive/20` with `AlertTriangle` icon and `StatusBadge status="danger"`; today's interviews card `border-primary/30 bg-primary/5`.
- Empty states via `EmptyState` with CTAs (`/casework/interviews`, `/program/week`, `/casework/follow-ups`).
- Progress card: `role="progressbar"` with `aria-label="اكتمال النقاط"`, `aria-valuenow/min/max`, `tabular-nums`; term label from `TERM_AR`.
- Date range: replace the `→` string with `formatDateRangeAr` (task rows) and `formatDayAr` for `data.today`.
- Loading skeleton: a `[aria-live="polite"]` region with 4 `Skeleton` cards; error box uses `role="alert"`.

- [ ] **Step 9: Update `SetupWizard.tsx`** to use `Card`/`Badge`/`Button` primitives (behavior unchanged; keep `aria-label="معالج الانطلاق"`).

- [ ] **Step 10: Run the dashboard test, typecheck, lint, and suite**

Run: `pnpm --filter @oriachad/web exec vitest run "src/app/(app)/page.test.tsx" && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test`
Expected: all PASS.

- [ ] **Step 11: Commit**

```bash
pnpm prettier --write "apps/web/src/app/(app)/page.tsx" "apps/web/src/app/(app)/page.test.tsx" apps/web/src/lib/dashboard-format.ts apps/web/src/lib/dashboard-format.test.ts apps/web/src/lib/use-url-param.ts apps/web/src/lib/use-url-param.test.tsx apps/web/src/components/home/SetupWizard.tsx
git add "apps/web/src/app/(app)/page.tsx" "apps/web/src/app/(app)/page.test.tsx" apps/web/src/lib/dashboard-format.ts apps/web/src/lib/dashboard-format.test.ts apps/web/src/lib/use-url-param.ts apps/web/src/lib/use-url-param.test.tsx apps/web/src/components/home/SetupWizard.tsx
git commit -m "feat(dashboard): priority-driven layout, skeletons, URL search, abortable fetch, Intl dates"
```

---

### Task 12: List pages — consistent filter bars and URL-persisted state

**Files:**
- Modify: `apps/web/src/app/(app)/students/page.tsx`
- Modify: `apps/web/src/app/(app)/professors/page.tsx`
- Modify: `apps/web/src/app/(app)/classes/page.tsx`
- Modify: `apps/web/src/app/(app)/cards/page.tsx`
- Create: `apps/web/src/app/(app)/students/students.test.tsx`
- Create: `apps/web/src/app/(app)/classes/classes.test.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `EmptyState`, `DataTable`, `StatusBadge`, `Pagination`, `FilterBar`, `useUrlParam`, `Input`, `Button`. Mutation feedback keeps the existing inline `msg` banners in this task; Task 13 moves the `alert()` sites to toasts.
- Produces: students (`q`, `classId`, `status`, `page`), professors (`subject`, `active`), cards (`q`), classes (`q`) all read from and write to the URL via `useUrlParam`; every list page uses `PageHeader` + `FilterBar` + the shared table/list styling and shows `EmptyState` when the page is empty. Lists stay server-paginated (25/page) — no virtualization: the API already caps result pages below the plan's 50-row threshold.

- [ ] **Step 1: Write the failing students test** in `apps/web/src/app/(app)/students/students.test.tsx`

Mock `next/navigation` (`useSearchParams` reads mutable params, `useRouter().replace` captured) and `@/lib/api` (`/classes` → `[]`; `/students?...` → `{ items: [], total: 0 }`).

Assertions: typing in the search input writes `q` to the URL via `replace`; the empty result renders the `EmptyState` CTA; the pagination copy appears when `total > 25` (second mock response); the page renders a `PageHeader` `h1` with the existing copy `قائمة التلاميذ`; the students request still goes to `/students?...` (no `/api` prefix).

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run "src/app/(app)/students"`
Expected: FAIL — no URL state, no empty state, no shared header.

- [ ] **Step 3: Migrate the four pages**

For each page: wrap in `Suspense` (client component + `useSearchParams`), replace local filter state with `useUrlParam`, keep the existing `apiFetch` calls and payloads byte-identical (including `page`/`limit`), use `PageHeader`/`FilterBar`/`DataTable`/`EmptyState`/`Pagination`, and give every filter control an associated `Label`. `students`: keep the import flow untouched. `professors`: keep slot/assignment modals untouched. `classes`: keep the archive modal. `cards`: keep clone/create logic (its `prompt()` moves to `PromptDialog` in Task 13).

- [ ] **Step 4: Write the failing classes test** in `apps/web/src/app/(app)/classes/classes.test.tsx`

Mock `@/lib/api` (`/classes` → one row). Assert: `PageHeader` h1 with the existing copy `الأقسام التربوية`, the row renders through the shared table, the search box filters via the URL, and an empty response renders `EmptyState`. The other two pages reuse the same pattern with their existing headings (`الأساتذة والمواد`, `البطاقات التقنية`).

- [ ] **Step 5: Run both list tests, typecheck, lint, and suite**

Run: `pnpm --filter @oriachad/web exec vitest run "src/app/(app)/students" "src/app/(app)/classes" && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
pnpm prettier --write "apps/web/src/app/(app)/students" "apps/web/src/app/(app)/professors" "apps/web/src/app/(app)/classes" "apps/web/src/app/(app)/cards"
git add "apps/web/src/app/(app)/students" "apps/web/src/app/(app)/professors" "apps/web/src/app/(app)/classes" "apps/web/src/app/(app)/cards"
git commit -m "feat(lists): shared filter bar, table and pagination with URL-persisted filters"
```

---

### Task 13: Micro-interactions — PromptDialog and toasts replace alert()/prompt()

**Files:**
- Create: `apps/web/src/components/ui/prompt-dialog.tsx`
- Create: `apps/web/src/components/ui/prompt-dialog.test.tsx`
- Modify: `apps/web/src/app/(app)/cards/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/interviews/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/program/week/page.tsx`
- Modify: `apps/web/src/app/(app)/program/year/page.tsx`
- Modify: `apps/web/src/app/(app)/admin/cards/page.tsx`
- Modify: `apps/web/src/app/(app)/admin/school-years/page.tsx`
- Modify: `apps/web/src/app/(app)/admin/diagnoses/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/catalogue/page.tsx`
- Modify: `apps/web/src/app/(app)/profile/page.tsx`
- Create: `apps/web/src/lib/no-native-dialogs.test.ts`

**Interfaces:**
- Consumes: `Dialog` (Task 5), `Button`, `Input`, `Label`, `toast` (Task 5).
- Produces:
  - `PromptDialog({ open, onOpenChange, title, description?, fields, submitLabel?, onSubmit }): JSX` where `fields: { name: string; label: string; placeholder?: string; required?: boolean; multiline?: boolean }[]` and `onSubmit(values: Record<string, string>) => void | Promise<void>`; the first field is focused on open; required fields block submit with an inline `role="alert"` message; submit shows `aria-busy`.
  - `toast` usage replacing every `alert()`; preserved Arabic messages verbatim.

- [ ] **Step 1: Write the failing PromptDialog test** in `apps/web/src/components/ui/prompt-dialog.test.tsx`

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PromptDialog } from './prompt-dialog';

describe('PromptDialog', () => {
  it('focuses the first field, blocks empty required fields, and returns values', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <PromptDialog
        open
        onOpenChange={() => {}}
        title="عنوان البطاقة الجديدة"
        fields={[{ name: 'titleAr', label: 'العنوان', required: true }]}
        onSubmit={onSubmit}
      />,
    );
    const input = screen.getByLabelText('العنوان');
    await waitFor(() => expect(document.activeElement).toBe(input));
    await user.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('هذا الحقل مطلوب');
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(input, 'بطاقة');
    await user.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(onSubmit).toHaveBeenCalledWith({ titleAr: 'بطاقة' });
  });

  it('supports two fields and a multiline note', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <PromptDialog
        open
        onOpenChange={() => {}}
        title="نشاط جديد"
        fields={[
          { name: 'titleAr', label: 'العنوان', required: true },
          { name: 'note', label: 'ملاحظة', multiline: true },
        ]}
        onSubmit={onSubmit}
      />,
    );
    await user.type(screen.getByLabelText('العنوان'), 'زيارة');
    await user.type(screen.getByLabelText('ملاحظة'), 'تفاصيل');
    await user.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(onSubmit).toHaveBeenCalledWith({ titleAr: 'زيارة', note: 'تفاصيل' });
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/ui/prompt-dialog.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `prompt-dialog.tsx`** per the interface (Radix Dialog + `Label htmlFor` + `aria-invalid` + inline `role="alert"`; reset values when `open` transitions to true).

- [ ] **Step 4: Replace the five `prompt()` call sites**

- `cards/page.tsx:28` → `PromptDialog` field `titleAr`, `required`, title `عنوان البطاقة الجديدة`.
- `casework/interviews/[id]/page.tsx:292` → field `titleAr` (label `عنوان المتابعة`), `required`.
- `program/week/page.tsx:75,77` → two fields: `titleAr` (`عنوان النشاط`, required) and `note` (`ملاحظة (اختياري)`, multiline).
- `program/year/page.tsx:144` → field `reason` (`السبب (إلزامي)`, required).
Each keeps the exact follow-up request and error copy.

- [ ] **Step 5: Replace the 13 `alert()` call sites with `toast()`**

`admin/cards` (line 99), `admin/school-years` (202), `admin/diagnoses` (133, 146, 156, 167), `casework/catalogue` (72, 84), `profile` (115, 209, 219, 222). Success copy uses `variant: 'success'`; failures use `variant: 'destructive'` and the same `err.message` fallback strings. Mount `<Toaster />` once in `apps/web/src/app/(app)/layout.tsx` next to `AppShell`'s children (inside the client tree) and in the root layout body for auth pages.

- [ ] **Step 6: Write the guideline guard test** in `apps/web/src/lib/no-native-dialogs.test.ts`

```ts
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const srcRoot = fileURLToPath(new URL('..', import.meta.url));

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.tsx$/.test(entry) && !/\.test\.tsx$/.test(entry)) out.push(full);
  }
  return out;
}

describe('no native browser dialogs', () => {
  it('uses PromptDialog and toasts instead of alert()/prompt()', () => {
    const offenders = walk(srcRoot).filter((file) => {
      const text = readFileSync(file, 'utf8');
      return /\balert\(/.test(text) || /\bprompt\(/.test(text);
    });
    expect(offenders).toEqual([]);
  });
});
```

- [ ] **Step 7: Run the new tests, typecheck, lint, and suite**

Run: `pnpm --filter @oriachad/web exec vitest run src/components/ui/prompt-dialog.test.tsx src/lib/no-native-dialogs.test.ts && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test`
Expected: all PASS.

- [ ] **Step 8: Commit**

```bash
pnpm prettier --write apps/web/src/components/ui/prompt-dialog.tsx apps/web/src/components/ui/prompt-dialog.test.tsx apps/web/src/lib/no-native-dialogs.test.ts "apps/web/src/app/(app)"
git add apps/web/src/components/ui/prompt-dialog.tsx apps/web/src/components/ui/prompt-dialog.test.tsx apps/web/src/lib/no-native-dialogs.test.ts "apps/web/src/app/(app)" apps/web/src/app/layout.tsx
git commit -m "feat(ux): prompt dialog and toasts replace native alert/prompt across the app"
```

---

### Task 14: Guidelines audit, full gates, and cleanup

**Files:**
- Create: `apps/web/src/lib/web-interface-guidelines.test.ts`
- Modify: any file the audit flags.

**Interfaces:**
- Consumes: everything.
- Produces: an automated audit that encodes the spec's checklist, plus a green final gate.

- [ ] **Step 1: Write the failing audit test** in `apps/web/src/lib/web-interface-guidelines.test.ts`

Cover, over `src/**/*.tsx` (excluding `*.test.tsx`) and `src/app/globals.css`:
- no literal `☰` and no `...` inside user-visible loading copy (assert `…` is used where loading text exists — check `جاري التحميل` occurrences, if any remain, use `…`);
- no `transition-all` class;
- no `toLocaleDateString()` / `toLocaleString()` without an explicit locale argument;
- `translate="no"` appears next to `أوريٌاشاد` in the shell and auth layout files;
- `globals.css` declares `color-scheme: light`, a `:focus-visible` rule, and `prefers-reduced-motion: reduce`;
- no `outline-none` in a class string that lacks a visible ring — every occurrence must sit beside `ring-2` (a bare `outline-none` removes the only focus indicator);
- every `<main` in `src/app` carries `id="main-content"`;
- `aria-live="polite"` appears in the shell loading region and the dashboard loading region (file-content assertions on `AppShell.tsx` and `(app)/page.tsx`).

- [ ] **Step 2: Run it, fix what it flags (TDD: each fix verified by the audit going green)**

Run: `pnpm --filter @oriachad/web exec vitest run src/lib/web-interface-guidelines.test.ts`
Expected: initially FAIL on whatever remains; fix each item in its owning file, then PASS.

- [ ] **Step 3: Run every gate**

```bash
pnpm --filter @oriachad/web test
pnpm --filter @oriachad/web typecheck
pnpm --filter @oriachad/web lint
pnpm prettier --check "apps/web/**/*.{ts,tsx,css}" apps/web/tailwind.config.ts
pnpm --filter @oriachad/web build
pnpm test
```
Expected: all PASS (root `pnpm test` includes the API and shared suites; it requires the API build, which turbo handles).

- [ ] **Step 4: Commit**

```bash
pnpm prettier --write apps/web/src/lib/web-interface-guidelines.test.ts
git add apps/web/src/lib/web-interface-guidelines.test.ts
git commit -m "test(web): encode the web interface guidelines checklist as an automated audit"
```

---

## Execution notes

- **Playwright e2e is deferred.** Browsers are not installed in this environment (`playwright install` was aborted); the existing e2e specs must be re-run in CI before merge. Two selectors are load-bearing for those specs and are preserved deliberately: the logout control still renders the text `تسجيل الخروج`, and the mobile drawer still opens from a button labelled `فتح القائمة`.
- **`data-shell` contract:** `e2e/print.spec.ts` asserts `[data-shell]` is hidden in print media. Task 8 keeps the attribute on three wrappers.
- **No API changes.** The only API-adjacent edit is adding an optional `signal` passthrough to `apiFetch` (Task 11), which changes no request payloads.
- **Plan rulings made while writing this plan (carry them; do not silently re-litigate):**
  - *shadcn/ui without the CLI.* The spec says "install shadcn/ui"; the CLI is interactive, fetches from its own registry, and overwrites `tailwind.config.ts`/`globals.css` with a default palette that conflicts with the ocean/sand tokens. Components are hand-written in shadcn's copy-in style instead (Tasks 4–5, 10). Cost if wrong: an upgrade path that expects CLI-generated `components.json` needs a one-time manual `components.json`.
  - *`slate` remapped rather than rewritten.* The spec says "replace the slate palette"; remapping the `slate` shade numbers to a warm neutral ramp gives every existing file the new palette without a 26-file rewrite. Cost if wrong: `slate-*` no longer matches Tailwind's documentation hue, which can confuse future contributors (the cost of the alternative is a mass edit with no test coverage).
  - *Pagination instead of virtualization.* The spec's step 10 asks for virtualization "for lists > 50 items"; the students endpoint already paginates at 25 per page, so the >50 case cannot occur in one render. Shared pagination is implemented instead (Task 10, Task 12). Cost if wrong: a future unpaginated endpoint renders a long list more slowly.
  - *`window.confirm` stays for existing destructive actions.* The spec asks for a `ConfirmDialog` with an "undo pattern". An undo would need a restore endpoint (business logic, which the spec forbids). `ConfirmDialog` ships as the shared primitive (Task 5) and is used by new flows; the 13 existing `window.confirm` calls keep their current guard semantics. Cost if wrong: native confirm boxes remain in a few admin flows, less polished than the rest of the app.
