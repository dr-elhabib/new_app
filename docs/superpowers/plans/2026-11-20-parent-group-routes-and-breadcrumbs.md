# Parent Group Routes and Breadcrumbs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish parent groups as the foundational structure for all subroutes and breadcrumbs across the web app, nesting "تسجيل بيانات" under `/data` (`/data/students`, `/data/classes`, `/data/professors`, `/data/grades`), "التخطيط والمتابعة" under `/planning` (`/planning/journal`), and "المتابعة والإرشاد" under `/casework` (`/casework/cards`), with parent-first concise breadcrumbs and seamless redirects for backward compatibility.

**Architecture:** 
1. Update `@oriachad/shared` `ROUTES` and `menu.ts` to map each group's items to their prefixed parent routes (`/data/...`, `/planning/...`, `/casework/...`).
2. Reorganize Next.js App Router directories to live under their parent folders (`/data/...`, `/planning/...`, `/casework/...`) and configure redirects in `next.config.js`.
3. Standardize breadcrumbs across all subroute pages to include the parent group as root (`تسجيل بيانات / ...`, `المتابعة والإرشاد / ...`, `التخطيط والمتابعة / ...`, `الإدارة / ...`).
4. Update internal links across components, headers, and test mocks.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Vitest, Testing Library.

**Spec:** User alignment decisions (2026-11-20): Prefix `/data` for "تسجيل بيانات", prefix `/planning` for journal, prefix `/casework` for cards, concise breadcrumb trail format (`[المجموعة الأم] / [الصفحة]`).

## Global Constraints

- Never break existing internal links or bookmarks: add redirects in `next.config.js` for `/students`, `/classes`, `/professors`, `/grades`, `/journal`, `/cards`.
- RTL-first Arabic layout and labels.
- Web Interface Guidelines compliance: focus rings, no `transition-all`, proper `<main id="main-content">`, and valid accessible aria attributes.
- All existing tests in `@oriachad/shared` and `@oriachad/web` must pass.

## Review Focus

1. Redirects: Direct navigation to `/students` or `/students/123` must seamlessly route to `/data/students` or `/data/students/123`.
2. Active state in Sidebar & SlimSidebar: Sidebar accordions for "تسجيل بيانات" must auto-expand when navigating anywhere under `/data/*`.
3. Breadcrumb navigation: Clicking the parent breadcrumb (e.g. `تسجيل بيانات`) or child breadcrumbs navigates to the proper index page.
4. Internal link consistency: Links in cards, dialogs, headers, and student profiles must point to the new prefixed routes without 404s.
5. Search & filter URL parameters: URL updates on subpages (e.g. `q`, `page`, `classId`, `term`) must preserve the prefixed pathname.

---

### Task 1: Update Route Definitions in `@oriachad/shared` and Shared Tests

**Files:**
- Modify: `packages/shared/src/menu.ts:123-149`
- Test: `packages/shared/src/menu.test.ts`

- [ ] **Step 1: Write failing test in `menu.test.ts`**
  Assert that:
  - `menuFor('ADVISER', ...)` routes for `students`, `classes`, `professors`, `grades` start with `/data/`.
  - Route for `journal` is `/planning/journal`.
  - Route for `cards` is `/casework/cards`.

- [ ] **Step 2: Run test to verify it fails**
  `pnpm --filter @oriachad/shared test src/menu.test.ts`

- [ ] **Step 3: Update `ROUTES` in `packages/shared/src/menu.ts`**
  Update `ROUTES[UserRole.ADVISER]` with `/data/students`, `/data/classes`, `/data/professors`, `/data/grades`, `/planning/journal`, `/casework/cards`.

- [ ] **Step 4: Re-run test and build shared package**
  `pnpm --filter @oriachad/shared test src/menu.test.ts`
  `pnpm --filter @oriachad/shared build`

---

### Task 2: Configure Redirects in `next.config.js` and Move Route Directories

**Files:**
- Modify: `apps/web/next.config.js`
- Move/Create:
  - `apps/web/src/app/(app)/data/students` (from `students`)
  - `apps/web/src/app/(app)/data/classes` (from `classes`)
  - `apps/web/src/app/(app)/data/professors` (from `professors`)
  - `apps/web/src/app/(app)/data/grades` (from `grades`)
  - `apps/web/src/app/(app)/planning/journal` (from `journal`)
  - `apps/web/src/app/(app)/casework/cards` (from `cards`)

- [ ] **Step 1: Add redirects in `apps/web/next.config.js`**
  Add `async redirects()` returning 307 redirects for legacy routes (`/students`, `/classes`, `/professors`, `/grades`, `/journal`, `/cards`).

- [ ] **Step 2: Move directories in git**
  `git mv apps/web/src/app/\(app\)/students apps/web/src/app/\(app\)/data/students`
  `git mv apps/web/src/app/\(app\)/classes apps/web/src/app/\(app\)/data/classes`
  `git mv apps/web/src/app/\(app\)/professors apps/web/src/app/\(app\)/data/professors`
  `git mv apps/web/src/app/\(app\)/grades apps/web/src/app/\(app\)/data/grades`
  `git mv apps/web/src/app/\(app\)/journal apps/web/src/app/\(app\)/planning/journal`
  `git mv apps/web/src/app/\(app\)/cards apps/web/src/app/\(app\)/casework/cards`

- [ ] **Step 3: Verify git status and folder structure**
  Check that directory moves are tracked properly.

---

### Task 3: Update Breadcrumbs and Internal Links in "تسجيل بيانات" Pages (`/data/*`)

**Files:**
- Modify: `apps/web/src/app/(app)/data/students/page.tsx`
- Modify: `apps/web/src/app/(app)/data/students/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/data/classes/page.tsx`
- Modify: `apps/web/src/app/(app)/data/classes/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/data/professors/page.tsx`
- Modify: `apps/web/src/app/(app)/data/grades/page.tsx`
- Modify: `apps/web/src/app/(app)/data/grades/grid/page.tsx`
- Modify: `apps/web/src/app/(app)/data/grades/import/page.tsx`

- [ ] **Step 1: Update Students breadcrumbs and internal links**
  - List page: `breadcrumbs={[{ label: 'تسجيل بيانات', href: '/data/students' }, { label: 'التلاميذ' }]}`
  - Detail page: `breadcrumbs={[{ label: 'تسجيل بيانات', href: '/data/students' }, { label: 'التلاميذ', href: '/data/students' }, { label: student.fullName }]}`
  - Update internal links (`/students/...` -> `/data/students/...`, `/grades` -> `/data/grades`).

- [ ] **Step 2: Update Classes breadcrumbs and internal links**
  - List page: `breadcrumbs={[{ label: 'تسجيل بيانات', href: '/data/classes' }, { label: 'الأقسام' }]}`
  - Detail page: `breadcrumbs={[{ label: 'تسجيل بيانات', href: '/data/classes' }, { label: 'الأقسام', href: '/data/classes' }, { label: formatClassCodeAr(cls.code) }]}`
  - Update internal links (`/classes/...` -> `/data/classes/...`).

- [ ] **Step 3: Update Professors breadcrumbs**
  - List page: `breadcrumbs={[{ label: 'تسجيل بيانات', href: '/data/professors' }, { label: 'الأساتذة والمواد' }]}`

- [ ] **Step 4: Update Grades breadcrumbs and internal links**
  - Completeness: `breadcrumbs={[{ label: 'تسجيل بيانات', href: '/data/grades' }, { label: 'لوحة اكتمال النقاط' }]}`
  - Grid: `breadcrumbs={[{ label: 'تسجيل بيانات', href: '/data/grades' }, { label: 'جدول النقاط العام' }]}`
  - Import: `breadcrumbs={[{ label: 'تسجيل بيانات', href: '/data/grades' }, { label: 'استيراد كشف النقاط' }]}`
  - Internal links to `/data/grades/grid`, `/data/grades/import`, `/data/grades`.

- [ ] **Step 5: Verify types and tests for data pages**
  `pnpm --filter @oriachad/web test src/app/\(app\)/data`

---

### Task 4: Update Breadcrumbs and Internal Links in "التخطيط والمتابعة" & "المتابعة والإرشاد" Pages

**Files:**
- Modify: `apps/web/src/app/(app)/planning/journal/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/cards/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/cards/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/interviews/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/follow-ups/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/groups/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/catalogue/page.tsx`

- [ ] **Step 1: Update Journal breadcrumbs and routes**
  - Journal page: `breadcrumbs={[{ label: 'التخطيط والمتابعة' }, { label: 'سجل النشاطات' }]}`
  - Fix any router pushes or links to `/planning/journal`.

- [ ] **Step 2: Update Technical Cards breadcrumbs and routes**
  - Cards page: `breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'البطاقات التقنية' }]}`
  - Detail page: `breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'البطاقات التقنية', href: '/casework/cards' }, { label: card.titleAr }]}`
  - Internal links (`/cards/...` -> `/casework/cards/...`).

- [ ] **Step 3: Harmonize casework breadcrumbs**
  - Interviews: `breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'المقابلات' }]}`
  - Follow-ups: `breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'المتابعات' }]}`
  - Groups: `breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'الأفواج' }]}`
  - Catalogue: `breadcrumbs={[{ label: 'المتابعة والإرشاد' }, { label: 'دليل التشخيصات' }]}`

- [ ] **Step 4: Verify casework and planning tests**
  `pnpm --filter @oriachad/web test src/app/\(app\)/casework src/app/\(app\)/planning`

---

### Task 5: Update Shell Components, Header Quick Actions, and Tests

**Files:**
- Modify: `apps/web/src/components/shell/HeaderQuickActions.tsx`
- Modify: `apps/web/src/components/shell/AppShell.tsx`
- Modify: `apps/web/src/app/(app)/page.tsx` (Dashboard shortcuts)
- Test: `apps/web/src/components/shell/sidebar.test.tsx`
- Test: `apps/web/src/components/shell/slim-sidebar.test.tsx`

- [ ] **Step 1: Update Quick Actions & Dashboard links**
  Update links for students, classes, professors, grades, journal, cards to their new paths.

- [ ] **Step 2: Update tests in `sidebar.test.tsx` and `slim-sidebar.test.tsx`**
  Ensure test fixtures and route mocks use updated URLs and assert active state behavior.

- [ ] **Step 3: Run full web test suite and typecheck**
  `pnpm --filter @oriachad/web typecheck`
  `pnpm --filter @oriachad/web test`

---

### Task 6: Comprehensive Verification & Guidelines Audit

**Files:**
- Entire repository

- [ ] **Step 1: Run all unit and e2e tests**
  `pnpm --filter @oriachad/shared test`
  `pnpm --filter @oriachad/api test`
  `pnpm --filter @oriachad/web test`

- [ ] **Step 2: Run Web Interface Guidelines audit**
  `pnpm --filter @oriachad/web test src/lib/web-interface-guidelines.test.ts`

- [ ] **Step 3: Verify git status and clean tree**
