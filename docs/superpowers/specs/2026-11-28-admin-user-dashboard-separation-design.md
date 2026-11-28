# Design Spec: Separate Admin & User (Adviser) Dashboard Experience

**Date:** 2026-11-28  
**Status:** Draft (pending builder check & approval)  
**Author:** Senior PM / Architecture Brainstorming  

---

## 1. Intent & Why

Today, Oriachad serves two fundamentally different personas—**Advisers** (`ADVISER`, school-level guidance counselors) and **Admins** (`ADMIN`, system operators)—through a single shared shell (`AppShell`) and a single home route (`/`).

As a result, when an `ADMIN` logs in:
1. They land on [`apps/web/src/app/(app)/page.tsx`](../../../apps/web/src/app/(app)/page.tsx), which calls `dashboardService.today()` and renders adviser-only daily casework widgets (today's interviews, overdue tasks, student quick-search, term grade progress, and school setup).
2. They see adviser-only chrome in [`AppShell.tsx`](../../../apps/web/src/components/shell/AppShell.tsx): `HeaderQuickActions` (new interview / student), `YearSelector` (school-year context switcher), and a student-oriented `CommandPalette` (`Ctrl+K`).

Separating the two experiences gives Admins a focused, operator-first workspace at `/admin` with zero adviser-UI leakage, while keeping Advisers on their daily casework workspace at `/`.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Dedicated Admin Home (`/admin`):** `ADMIN` users land on `/admin` upon login and whenever navigating to home (`ROUTES[UserRole.ADMIN].home = '/admin'` in [`packages/shared/src/menu.ts`](../../../packages/shared/src/menu.ts)).
- **Role-Isolated Layouts & Shells:** Move admin routes under a dedicated `(admin)` Next.js route group (or equivalent layout boundary) with its own `AdminShell`, keeping `(app)` strictly for `ADVISER` users.
- **Clean Chrome per Persona:**
  - `AdminShell` omits adviser-specific controls (`HeaderQuickActions`, `YearSelector`, `/establishment` dropdown link, student quick-search, and `NotificationBell`—since all current `NotificationKind` values are adviser-only).
  - `AdminShell` retains platform-appropriate shared controls: brand link (pointing to `/admin`), `HelpButton` (opening the `/help` reader), `AboutDialog`, user account menu (`/profile`, `/help`, about, logout), and an admin-scoped navigation sidebar (`ADMIN_MENU`).
- **Route Protection & Redirects:**
  - `ADMIN` visiting `/` (or adviser-only routes) is redirected to `/admin`.
  - `ADVISER` visiting `/admin` or `/admin/*` is redirected to `/` (and backend `@Roles(UserRole.ADMIN)` guards remain enforced).
- **Actionable Admin Landing Dashboard (`/admin`):** Replace the accidental adviser "Today" view with an operator-oriented overview surfacing actionable admin work (e.g., pending member approvals, active school years / platform status, recent audit-log activity, and quick links to `/admin/members`, `/admin/cards`, `/admin/diagnoses`, `/admin/school-years`).

### Non-Goals
- **Adviser Workspace Impersonation / Switching:** Admins are strictly system operators in this phase. Viewing or switching into an adviser's school workspace is out of scope (see Approaches).
- **New Admin Sub-Modules:** Building out `/soon` items (`statistics`, `settings`) is not part of this separation, though the new `/admin` home should link cleanly to existing admin modules.
- **Visual Redesign of Existing Adviser Pages:** `(app)` adviser pages and `AppShell` behavior for `ADVISER` remain unchanged.

### Anti-Goals
- **Role-Flag Spaghetti in `AppShell`:** Do not leave `ADMIN` and `ADVISER` tangled inside a single `AppShell` with scattered `if (role === 'ADMIN')` conditionals.
- **Duplicating Non-Trivial UI Primitives:** Do not copy-paste `NotificationBell`, `AboutDialog`, `Sidebar` primitives, or user-menu logic; extract shared shell primitives where appropriate.

---

## 3. Constraints

- **Monorepo & Shared Contract:** `packages/shared` is the single source of truth for `menuFor`, `ROUTES`, `UserRole`, and API DTOs. Any change to `packages/shared` requires `pnpm --filter @oriachad/shared build` before checking `web` or `api`.
- **Frontend Architecture (`clean-code-frontend`):**
  - Only `apps/web/src/services/**` and `apps/web/src/lib/**` may call `apiFetch` / `fetch`.
  - Pages and components call services; no `any` types.
  - RTL Arabic-first UI (`dir="rtl"`), accessible landmarks, keyboard navigation, and existing design tokens.
- **Backend Architecture (`clean-code-backend`):**
  - Controllers validate, scope by role/tenant, and delegate to services; no `drizzle-orm` in controllers.
  - All admin endpoints enforce `UserRole.ADMIN` authorization.

---

## 4. Approaches Considered

1. **Option 1 — Dedicated `/admin` Workspace & `AdminShell` *(Selected)***
   - Separate `(admin)` route group + `AdminShell` + `/admin` home page, with role-based redirects between `(app)` and `(admin)`.
   - *Trade-off:* Cleanest code and UX boundary with zero adviser-tool leakage; requires extracting a few shared header/sidebar primitives so `AppShell` and `AdminShell` don't duplicate them.

2. **Option 2 — Role-Branched `AppShell` + `/admin` Home**
   - Keep one `AppShell` and conditionally hide/swap `HeaderQuickActions`, `YearSelector`, and `CommandPalette` for `ADMIN`.
   - *Trade-off:* Faster short-term, but couples both personas in one component and accumulates conditional branches as admin features grow.

3. **Option 3 — Separate `/admin` Workspace + "View School Workspace" Switcher**
   - Same as Option 1, plus an explicit school-impersonation mode for support.
   - *Trade-off:* Unneeded complexity because Admins are strictly system operators and do not enter adviser school workspaces.

---

## 5. Architecture & Key Decisions

### 5.1 Shared Contract (`packages/shared`)
- Update `ROUTES[UserRole.ADMIN].home` from `'/'` to `'/admin'` in [`packages/shared/src/menu.ts`](../../../packages/shared/src/menu.ts).
- Update [`packages/shared/src/menu.test.ts`](../../../packages/shared/src/menu.test.ts) to assert `ADMIN` home resolves to `'/admin'` while `ADVISER` home remains `'/'`.

### 5.2 Route Structure & Role Guards (`apps/web`)
- **Route Groups:**
  - `(app)/` remains the Adviser workspace (`/` and all adviser routes: `/data/*`, `/program/*`, `/planning/*`, `/casework/*`, `/analyses`, `/documents`, `/establishment`).
  - `(admin)/admin/` becomes the Admin workspace (`/admin` landing dashboard + existing `/admin/members`, `/admin/cards`, `/admin/card-lookups`, `/admin/diagnoses`, `/admin/diagnosis-resources`, `/admin/school-years`, `/admin/audit-log`, `/admin/help` CMS).
  - **Shared Authenticated Routes (`/profile`, `/help`):** Both roles need to read Help Center articles (`/help`) and edit their own profile (`/profile`). Render these inside a role-aware shell wrapper (selecting `AdminShell` for `ADMIN` and `AppShell` for `ADVISER`) so neither role loses access or sees the other role's chrome.
- **Layout-Level Role Enforcement:**
  - `(app)/layout.tsx` checks `session.user.role`: if `ADMIN`, `router.replace('/admin')` (and renders loading skeleton while redirecting, never flashing adviser UI).
  - `(admin)/layout.tsx` checks `session.user.role`: if `ADVISER`, `router.replace('/')`.
- **Login / Post-Auth Redirect:**
  - Update login/auth redirect logic so `ADMIN` navigates directly to `/admin` and `ADVISER` navigates to `/`.

### 5.3 `AdminShell` vs `AppShell`
- Extract reusable shell building blocks (e.g., `UserAccountMenu`, `Brand`, `Sidebar` / `SlimSidebar` wrapper) into `apps/web/src/components/shell/` so `AppShell` and `AdminShell` compose them cleanly without duplicating logic.
- **`AdminShell` Header:**
  - Brand (`أورياشاد` + subtitle `لوحة الإدارة` or `منصة التوجيه المدرسي`) linking to `/admin`.
  - No `HeaderQuickActions`, no `YearSelector`, no student `CommandPalette`, and no `NotificationBell` (omitted until admin-specific notification kinds are introduced).
  - Keeps `HelpButton` (linking to `/help`, the Help Center reader), `AboutDialog`, and `UserAccountMenu` (with `/profile`, `/help`, about, logout; no `/establishment`).
- **`AdminShell` Sidebar:**
  - Driven by `menuFor('ADMIN', null)` from `@oriachad/shared` (where `/admin/help` remains the Help Articles CMS).

### 5.4 Admin Home Dashboard (`/admin/page.tsx`)
- Replace the adviser `today()` call for admins with an admin overview showing:
  1. **Pending Member Approvals** (summary card: pending count + top pending users, linking directly to `/admin/members` for approve/reject actions rather than duplicating the rejection-reason modal).
  2. **System / School Years Status** (active school year, total active members/advisers).
  3. **Recent Audit Activity** (latest entries from `/admin/audit-log`).
  4. **Quick Management Links** (cards/shortcuts to Reference Cards, Card Lookups, Diagnoses, Diagnosis Resources, School Years).

---

## 6. What Is Left to the Builder

- **Data Fetching for `/admin` Home:** Decide whether `/admin/page.tsx` composes existing admin services (`membersService`, `auditLogService`, `schoolYearsService`) in parallel or introduces a lightweight `GET /admin/dashboard` summary endpoint in `apps/api/src/admin/`.
- **Visual Layout & Component Breakdown:** Exact grid/card layout of `/admin/page.tsx` using existing UI primitives (`Card`, `ListPage` / `StatusBadge`, `Skeleton`), plus unit/component tests for `AdminShell`, role redirects, and `/admin/page.tsx`.
