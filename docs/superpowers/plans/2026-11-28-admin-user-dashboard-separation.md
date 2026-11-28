# Separate Admin & User (Adviser) Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give `ADMIN` users a dedicated `/admin` workspace, `AdminShell`, and operator dashboard while keeping `ADVISER` users on `/` and `AppShell` with strict role isolation.

**Architecture:** Update `@oriachad/shared` so `ADMIN` home resolves to `/admin`. Extract shared shell primitives (`Brand`, `UserAccountMenu`, `ShellFrame`) from `AppShell` so `AdminShell` and `AppShell` share layout mechanics without duplicating code, while `AdminShell` omits adviser-only controls (`HeaderQuickActions`, `YearSelector`, `CommandPalette`, `NotificationBell`, `/establishment`). Move `/admin/*` routes into `(admin)/admin/*`, move `/help` and `/profile` into a shared `(authenticated)` route group wrapped by `RoleShell`, enforce role-based redirects in both shells and `login`, and build `/admin/page.tsx` from existing admin services.

**Tech Stack:** TypeScript, Next.js App Router, React, `@oriachad/shared`, Vitest + React Testing Library, Tailwind CSS, Lucide icons.

**Spec:** `docs/superpowers/specs/2026-11-28-admin-user-dashboard-separation-design.md`

## Global Constraints

- `packages/shared` must be rebuilt (`pnpm --filter @oriachad/shared build`) after editing `menu.ts` before typechecking/linting/testing `apps/web` or `apps/api`.
- Only `apps/web/src/services/**` and `apps/web/src/lib/**` may import `@/lib/api` (`apiFetch`) or call `fetch`; pages and components call services.
- Never redeclare shared types locally; import from `@oriachad/shared`.
- No `any`, no `// eslint-disable`, no `@ts-ignore` / `@ts-expect-error`.
- All UI copy is RTL Arabic (`dir="rtl"`), accessible, and uses existing UI primitives (`Card`, `Button`, `StatusBadge`, `Skeleton`).
- Test mocks must match exact `@oriachad/shared` response shapes.
- Do not commit unless the user asks.

## Review Focus

- `ADMIN` visiting `/` directly or logging in must redirect to `/admin` without rendering adviser `today()` requests or adviser UI.
- `ADVISER` visiting `/admin` or `/admin/members` directly must redirect to `/` without rendering admin UI.
- `ADMIN` visiting `/help` or `/profile` must render inside `AdminShell` (no `YearSelector`, `HeaderQuickActions`, or `/establishment` link) and must not be bounced back to `/admin`.
- `AdminShell` must not render `NotificationBell`, `YearSelector`, `HeaderQuickActions`, or student `CommandPalette`.
- `/admin/page.tsx` must handle partial/empty or failing service responses gracefully without crashing the dashboard.

---

### Task 1: Update `ROUTES[UserRole.ADMIN].home` in `@oriachad/shared`

**Files:**
- Modify: `packages/shared/src/menu.ts:142-153`
- Test: `packages/shared/src/menu.test.ts`

**Interfaces:**
- Produces: `menuFor(UserRole.ADMIN, null)` returning `{ key: 'home', href: '/admin', available: true, ... }` as its first item.

- [ ] **Step 1: Write the failing test in `packages/shared/src/menu.test.ts`**

Add assertion in the `menuFor` suite:
```ts
it('routes ADMIN home to /admin and ADVISER home to /', () => {
  expect(menuFor(UserRole.ADMIN, null).find((i) => i.key === 'home')?.href).toBe('/admin');
  expect(menuFor(UserRole.ADVISER, 'SECONDARY').find((i) => i.key === 'home')?.href).toBe('/');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test`
Expected: FAIL — `expected '/' to be '/admin'`.

- [ ] **Step 3: Update `ROUTES[UserRole.ADMIN].home` in `packages/shared/src/menu.ts`**

Change `home: '/'` to `home: '/admin'` inside `ROUTES[UserRole.ADMIN]`.

- [ ] **Step 4: Build and verify `@oriachad/shared`**

Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test`
Expected: PASS (exit 0).

---

### Task 2: Extract Shared Shell Primitives & Build `AdminShell` and `RoleShell`

**Files:**
- Create: `apps/web/src/components/shell/ShellPrimitives.tsx`
- Create: `apps/web/src/components/shell/AdminShell.tsx`
- Create: `apps/web/src/components/shell/RoleShell.tsx`
- Modify: `apps/web/src/components/shell/AppShell.tsx`
- Test: `apps/web/src/components/shell/admin-shell.test.tsx`
- Modify/Verify: `apps/web/src/components/shell/app-shell.test.tsx`

**Interfaces:**
- Consumes: `menuFor`, `SessionInfo`, `UserRole` from `@oriachad/shared`; `useSession`, `logout` from `@/lib/session`; `HelpButton`, `AboutDialog`, `Sidebar`, `SlimSidebar`.
- Produces:
  - `Brand({ href, subtitle }: { href: string; subtitle: string })` and `BrandMark()` in `ShellPrimitives.tsx`.
  - `UserAccountMenu({ session, showEstablishmentLink }: { session: SessionInfo; showEstablishmentLink: boolean })` in `ShellPrimitives.tsx`.
  - `ShellFrame({ items, brandHref, headerContent, banners, children }: ShellFrameProps)` in `ShellPrimitives.tsx` (handles responsive `SlimSidebar`, mobile `Dialog` drawer, and `<main id="main-content">`).
  - `AdminShell({ children }: { children: ReactNode })` — redirects `ADVISER` to `/`, renders `ShellFrame` with `ADMIN` menu and admin header (no `HeaderQuickActions`, `YearSelector`, `CommandPalette`, `NotificationBell`, or `/establishment`).
  - `RoleShell({ children }: { children: ReactNode })` — renders `AdminShell` when `session?.user.role === 'ADMIN'`, otherwise `AppShell`.

- [ ] **Step 1: Write failing tests in `apps/web/src/components/shell/admin-shell.test.tsx`**

Write tests verifying:
1. When `session.user.role === 'ADMIN'`, `AdminShell` renders children, brand link to `/admin`, `HelpButton`, `AboutDialog`, and user menu without `/establishment`, and does **not** render `YearSelector`, `HeaderQuickActions`, `NotificationBell`, or student search input (`البحث السريع…`).
2. When `session.user.role === 'ADVISER'`, `AdminShell` calls `router.replace('/')` and does not render admin children.
3. In `app-shell.test.tsx` (add case), when `session.user.role === 'ADMIN'`, `AppShell` calls `router.replace('/admin')` and does not render adviser children.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @oriachad/web test -- admin-shell app-shell`
Expected: FAIL — `AdminShell` module not found / `AppShell` does not redirect `ADMIN`.

- [ ] **Step 3: Implement `ShellPrimitives.tsx`, `AdminShell.tsx`, `RoleShell.tsx`, and refactor `AppShell.tsx`**

1. Create `ShellPrimitives.tsx` with `BrandMark`, `Brand`, `UserAccountMenu` (using `showEstablishmentLink` prop), and `ShellFrame` (shared header slot + `SlimSidebar` + mobile drawer + `<main>`).
2. Refactor `AppShell.tsx` to use `ShellPrimitives` and add `if (session.user.role === 'ADMIN') router.replace('/admin')` guard (rendering the loading skeleton until redirected).
3. Create `AdminShell.tsx` with `if (session.user.role !== 'ADMIN') router.replace('/')` guard, `menuFor('ADMIN', null)`, and header containing only `Brand(href="/admin", subtitle="لوحة الإدارة")`, `HelpButton`, `AboutDialog`, and `UserAccountMenu(showEstablishmentLink={false})`.
4. Create `RoleShell.tsx` using `useSession()` to pick `AdminShell` vs `AppShell` (showing loading skeleton while session loads).

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @oriachad/web test -- admin-shell app-shell`
Expected: PASS.

---

### Task 3: Separate Route Groups & Update Post-Login Redirect

**Files:**
- Create: `apps/web/src/app/(admin)/layout.tsx`
- Move: `apps/web/src/app/(app)/admin/*` -> `apps/web/src/app/(admin)/admin/*`
- Create: `apps/web/src/app/(authenticated)/layout.tsx`
- Move: `apps/web/src/app/(app)/help/*` -> `apps/web/src/app/(authenticated)/help/*`
- Move: `apps/web/src/app/(app)/profile/*` -> `apps/web/src/app/(authenticated)/profile/*`
- Modify: `apps/web/src/app/login/page.tsx:39`
- Test: `apps/web/src/app/login/login.test.tsx` (or check existing login tests)

**Interfaces:**
- Consumes: `AdminShell`, `RoleShell`.
- Produces:
  - `(admin)/layout.tsx` wrapping children in `<AdminShell>`.
  - `(authenticated)/layout.tsx` wrapping `/help` and `/profile` in `<RoleShell>`.
  - `login/page.tsx` redirecting `ACTIVE` `ADMIN` to `/admin` and `ACTIVE` `ADVISER` to `/`.

- [ ] **Step 1: Write/check failing test for login redirect by role**

Check if `apps/web/src/app/login/` has a test file; add or create `login.test.tsx` asserting that after `authService.login` resolves with `{ user: { status: 'ACTIVE', role: 'ADMIN' } }`, `window.location.assign` is called with `'/admin'`, and for `ADVISER` with `'/'`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- login`
Expected: FAIL — `expected '/' to be '/admin'`.

- [ ] **Step 3: Move route groups, add layouts, and update `login/page.tsx`**

1. Create `apps/web/src/app/(admin)/layout.tsx` rendering `<AdminShell>{children}</AdminShell>`.
2. Move `apps/web/src/app/(app)/admin/` to `apps/web/src/app/(admin)/admin/`.
3. Create `apps/web/src/app/(authenticated)/layout.tsx` rendering `<RoleShell>{children}</RoleShell>`.
4. Move `apps/web/src/app/(app)/help/` and `apps/web/src/app/(app)/profile/` into `apps/web/src/app/(authenticated)/`.
5. Update `apps/web/src/app/login/page.tsx` line 39:
   `const target = session.user.status !== 'ACTIVE' ? '/pending' : session.user.role === 'ADMIN' ? '/admin' : '/';`
   `window.location.assign(target);`

- [ ] **Step 4: Run tests and typecheck**

Run: `pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web test -- login`
Expected: PASS.

---

### Task 4: Build Admin Home Dashboard (`/admin/page.tsx`)

**Files:**
- Create: `apps/web/src/app/(admin)/admin/page.tsx`
- Create: `apps/web/src/app/(admin)/admin/page.test.tsx`

**Interfaces:**
- Consumes: `adminMembersService` (`apps/web/src/services/admin-members.service.ts`), `adminAuditService` (`apps/web/src/services/admin-audit.service.ts`), `adminSchoolYearsService` (`apps/web/src/services/admin-school-years.service.ts`), `useSession` (`@/lib/session`).
- Produces: `/admin` landing page displaying:
  1. Welcome header (`لوحة تحكم الإدارة` + admin name).
  2. KPI summary row: Pending Members count, Active Members count, Active School Year label.
  3. **Pending Member Approvals** card: lists up to 5 pending members (name, email/school) with a link to `/admin/members` (or empty state `"لا توجد طلبات انضمام معلقة"`).
  4. **Recent Audit Activity** card: lists latest audit log entries with a link to `/admin/audit-log` (or empty state).
  5. **Quick Management Links** grid: links to `/admin/members`, `/admin/cards`, `/admin/card-lookups`, `/admin/diagnoses`, `/admin/diagnosis-resources`, `/admin/school-years`.

- [ ] **Step 1: Write failing tests in `apps/web/src/app/(admin)/admin/page.test.tsx`**

Mock `adminMembersService`, `adminAuditService`, and `adminSchoolYearsService` using exact `@oriachad/shared` shapes. Assert:
1. Renders loading skeleton initially, then displays pending members count, active school year, pending member rows with link to `/admin/members`, recent audit entries, and quick links to admin modules.
2. When pending list is empty, renders `"لا توجد طلبات انضمام معلقة"`.
3. When one service rejects, renders an inline error alert without crashing the remaining sections.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- "(admin)/admin/page"`
Expected: FAIL — `page.tsx` does not exist.

- [ ] **Step 3: Implement `apps/web/src/app/(admin)/admin/page.tsx`**

Fetch `adminMembersService`, `adminAuditService`, and `adminSchoolYearsService` in parallel via `Promise.allSettled` inside `useEffect` (with `AbortController` / mounted guard) so partial failures degrade gracefully, and render the RTL Arabic operator dashboard using `Card`, `StatusBadge`, `Button`, and `Skeleton`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @oriachad/web test -- "(admin)/admin/page"`
Expected: PASS.

---

### Task 5: Full Verification Across `@oriachad/shared` and `@oriachad/web`

- [ ] **Step 1: Run full Definition of Done checks**

Run:
```bash
pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test
```
Expected: All commands exit 0 with zero errors or skipped tests.
