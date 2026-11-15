# Technical Card Frontend Origin-Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement full frontend UI parity for technical cards and reference cards across both Admin and User (Adviser) roles, matching the backend model and origin parity with Odoo-style components.

**Architecture:** 
1. Allow advisers to query active lookups so picker components can load options.
2. Build an Admin Card Lookups management page at `/admin/card-lookups` using `OdooNotebook` with 5 tabs (matching `/admin/diagnosis-resources`).
3. Upgrade Reference Card Editor (`/admin/cards/[id]`) and creation modal with `timeType`, `categoryId`, free-text/media fields, and 5 multi-select relations.
4. Upgrade Adviser Technical Cards list (`/cards`) and detail/editor (`/cards/[id]`) with `timeType` badges, lookup view for reference cards, and lookup editing for own/cloned cards.

**Tech Stack:** Next.js 14 App Router, React 18, Tailwind CSS, Odoo component primitives, Vitest + React Testing Library.

**Spec:** Approved layout proposal following the origin database parity model and Odoo design system.

## Global Constraints

- All UI components adhere to Odoo design primitives (`ControlPanel`, `OdooNotebook`, `OdooListView`, `OdooGroup`, `OdooInput`, `OdooSelect`, `OdooTextarea`, `OdooBadgeSelect`, `OdooMany2ManyCheckboxes`, `OdooConfirmDialog`).
- Arabic copy is used consistently across labels, placeholders, badges, and validation error messages.
- TypeScript strictness (`tsc --noEmit` must pass cleanly with 0 errors).
- Every task includes component tests verifying user interactions and API calls.

## Review Focus

1. **Adviser lookup access**: Advisers can read active lookups without encountering 403 Forbidden.
2. **Archived lookups on cards**: If a card has an archived lookup attached, the card form must still display the badge/item, but new cards cannot pick it.
3. **Reference card read-only lookups on adviser side**: For `REFERENCE` cards, advisers can view attached lookups and metadata, but lookups cannot be mutated by advisers (maintaining reference integrity).
4. **TimeType selection**: `timeType` selector properly switches between `PERMANENT`, `TEMPORARY`, and `ON_ORDER` and sends the correct payload to the API.
5. **Multi-select join updates**: Saving a card with selected IDs updates the join tables properly without wiping other fields or unselected lookups.

---

### Task 1: Adviser Read Access to Card Lookups (API adjustment)

**Files:**
- Modify: `apps/api/src/admin/card-lookups.controller.ts`
- Modify: `apps/api/test/card-lookups.e2e.test.ts`

**Interfaces:**
- Produces: `GET /api/admin/tc-categories`, `/api/admin/audiences`, `/api/admin/general-objectives`, `/api/admin/human-tools`, `/api/admin/official-text-categories`, `/api/admin/official-texts` accessible by both `ADMIN` and `ADVISER` roles, returning active lookups. Mutations remain restricted to `ADMIN`.

- [ ] **Step 1: Write failing test in `card-lookups.e2e.test.ts`**
  - Verify adviser can GET `/api/admin/tc-categories`, `/api/admin/audiences`, `/api/admin/general-objectives`, `/api/admin/human-tools`, `/api/admin/official-text-categories`, `/api/admin/official-texts`.
  - Verify adviser still receives 403 on POST/PUT/archive endpoints.

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd apps/api && npx vitest run test/card-lookups.e2e.test.ts`
  - Expected: FAIL (403 on GET for adviser).

- [ ] **Step 3: Update `CardLookupsController`**
  - Replace class-level `@Roles(UserRole.ADMIN)` with method-level guards, or allow `@Roles(UserRole.ADMIN, UserRole.ADVISER)` on all 6 `GET` list methods while keeping `@Roles(UserRole.ADMIN)` on `POST`, `PUT`, and archive routes.

- [ ] **Step 4: Run test to verify it passes**
  - Run: `cd apps/api && npx vitest run test/card-lookups.e2e.test.ts`
  - Expected: PASS (all 8 tests pass).

- [ ] **Step 5: Commit**
  ```bash
  git add apps/api/src/admin/card-lookups.controller.ts apps/api/test/card-lookups.e2e.test.ts
  git commit -m "feat(api): allow advisers read-only access to card lookup tables"
  ```

---

### Task 2: Admin Card Lookups Management UI (`/admin/card-lookups`)

**Files:**
- Modify: `packages/shared/src/menu.ts` (add `card-lookups` to Admin menu)
- Modify: `apps/web/src/components/shell/nav-icons.tsx` (add icon for `card-lookups`)
- Create: `apps/web/src/app/(app)/admin/card-lookups/page.tsx`
- Create: `apps/web/src/app/(app)/admin/card-lookups/card-lookups.test.tsx`

**Interfaces:**
- Produces: `/admin/card-lookups` page with 5 tabs via `OdooNotebook`:
  1. `tcCategories` (تصنيفات البطاقات)
  2. `audiences` (الفئات المستهدفة)
  3. `generalObjectives` (الأهداف العامة)
  4. `humanTools` (الوسائل البشرية)
  5. `officialTexts` (النصوص الرسمية + التصنيفات)
- Includes search, table listing, create modal, edit modal, and soft-archive confirmation.

- [ ] **Step 1: Write component test `card-lookups.test.tsx`**
  - Test initial render of breadcrumbs and tabs.
  - Test switching tabs loads the respective lookups.
  - Test creating a category via modal and archiving an audience via confirm dialog.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `cd apps/web && npx vitest run src/app/(app)/admin/card-lookups/card-lookups.test.tsx`
  - Expected: FAIL (page does not exist yet).

- [ ] **Step 3: Update navigation menu**
  - Add `['card-lookups', 'معطيات البطاقات']` to `ADMIN_MENU` in `packages/shared/src/menu.ts`.
  - Add icon mapping in `apps/web/src/components/shell/nav-icons.tsx`.

- [ ] **Step 4: Implement `/admin/card-lookups/page.tsx`**
  - Follow the structure of `apps/web/src/app/(app)/admin/diagnosis-resources/page.tsx`.
  - Manage state for all 5 resources with `apiFetch`.
  - Add create/edit modal and archive dialogs for each tab.

- [ ] **Step 5: Run component test to verify it passes**
  - Run: `cd apps/web && npx vitest run src/app/(app)/admin/card-lookups/card-lookups.test.tsx`
  - Expected: PASS.

- [ ] **Step 6: Commit**
  ```bash
  git add packages/shared/src/menu.ts apps/web/src/components/shell/nav-icons.tsx apps/web/src/app/(app)/admin/card-lookups/
  git commit -m "feat(web): add admin card lookups management page"
  ```

---

### Task 3: Admin Reference Cards Editor Parity (`/admin/cards` & `/admin/cards/[id]`)

**Files:**
- Modify: `apps/web/src/app/(app)/admin/cards/page.tsx`
- Modify: `apps/web/src/app/(app)/admin/cards/[id]/page.tsx`
- Create: `apps/web/src/app/(app)/admin/cards/[id]/admin-card-edit.test.tsx`

**Interfaces:**
- Produces: Updated creation modal in `/admin/cards` with `timeType`, `categoryId`, and fields.
- Updated `/admin/cards/[id]` with `timeType` badge select, `categoryId` dropdown, and 3 tabs:
  1. الخطوات والمراحل (Steps)
  2. المعطيات والأهداف (Lookups: Audiences, Objectives, Human Tools, Diagnoses, Official Texts)
  3. الوسائل والملاحظات (Material tools, Feedback, Image URL)

- [ ] **Step 1: Write test `admin-card-edit.test.tsx`**
  - Test rendering reference card with `timeType`, `categoryLookup`, and linked lookups.
  - Test updating `timeType`, `materielToots`, and adding an audience sends correct payload on save.

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd apps/web && npx vitest run src/app/(app)/admin/cards/[id]/admin-card-edit.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Update creation modal in `/admin/cards/page.tsx`**
  - Load active categories.
  - Add inputs for `timeType` (`PERMANENT` / `TEMPORARY` / `ON_ORDER`), `categoryId`, `materielToots`, `feedback`, `image`.

- [ ] **Step 4: Update `/admin/cards/[id]/page.tsx`**
  - Fetch active lookups (`categories`, `audiences`, `objectives`, `humanTools`, `diagnoses`, `officialTexts`) on mount.
  - Reorganize editor into `OdooNotebook` tabs:
    - Tab 1: الخطوات (`steps`)
    - Tab 2: المعطيات والأهداف (multi-select checkboxes or badges for all 5 relations)
    - Tab 3: الوسائل والملاحظات (`materielToots`, `feedback`, `image`)
  - Header controls: `timeType` select, `categoryId` dropdown, `titleAr`, `audience` (طور التعليم).
  - Submit updated payload to `PUT /api/admin/cards/:id`.

- [ ] **Step 5: Run test to verify it passes**
  - Run: `cd apps/web && npx vitest run src/app/(app)/admin/cards/[id]/admin-card-edit.test.tsx`
  - Expected: PASS.

- [ ] **Step 6: Commit**
  ```bash
  git add apps/web/src/app/(app)/admin/cards/
  git commit -m "feat(web): update admin reference card editor with origin parity fields and lookups"
  ```

---

### Task 4: User (Adviser) Technical Cards List and Detail Parity (`/cards` & `/cards/[id]`)

**Files:**
- Modify: `apps/web/src/app/(app)/cards/page.tsx`
- Modify: `apps/web/src/app/(app)/cards/[id]/page.tsx`
- Create: `apps/web/src/app/(app)/cards/[id]/technical-card-detail.test.tsx`

**Interfaces:**
- Produces: Updated technical cards list displaying `timeType` badges and category/audience tags.
- Updated technical card detail:
  - For `REFERENCE` cards: clean view of attached lookups and details.
  - For `OWN` and `CLONE` cards: editable `timeType`, `categoryId`, `materielToots`, `feedback`, `image`, and lookup pickers.

- [ ] **Step 1: Write test `technical-card-detail.test.tsx`**
  - Test viewing a `REFERENCE` card displays attached audiences, objectives, and `timeType`.
  - Test editing an `OWN` card allows modifying `timeType`, `materielToots`, and lookups.

- [ ] **Step 2: Run test to verify failure**
  - Run: `cd apps/web && npx vitest run src/app/(app)/cards/[id]/technical-card-detail.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Update `/cards/page.tsx`**
  - Display `timeType` badges (دائمة / مؤقتة / حسب الطلب) in the card table and grid.
  - In creation modal for `OWN` cards, add `timeType`, `categoryId`, `materielToots`, `feedback`, `image`, and lookup pickers.

- [ ] **Step 4: Update `/cards/[id]/page.tsx`**
  - Display header badges (`origin`, `timeType`, category).
  - Add `OdooNotebook` tabs:
    - Tab 1: خطوات التنفيذ والمواعيد (Steps & dates)
    - Tab 2: المعطيات والأهداف (Audiences, Objectives, Human Tools, Diagnoses, Official Texts)
    - Tab 3: الوسائل والملاحظات (Materials, Feedback, Image)
  - If card origin is `OWN` or `CLONE`, render editable inputs; if `REFERENCE`, render read-only tags/badges.

- [ ] **Step 5: Run test to verify it passes**
  - Run: `cd apps/web && npx vitest run src/app/(app)/cards/[id]/technical-card-detail.test.tsx`
  - Expected: PASS.

- [ ] **Step 6: Commit**
  ```bash
  git add apps/web/src/app/(app)/cards/
  git commit -m "feat(web): update adviser technical cards list and detail with origin parity"
  ```

---

### Task 5: Monorepo Build and Full Suite Verification

**Files:**
- Entire repository

- [ ] **Step 1: Build shared package**
  - Run: `pnpm --filter @oriachad/shared build`
  - Expected: exit code 0.

- [ ] **Step 2: Typecheck entire monorepo**
  - Run: `pnpm --filter @oriachad/web exec tsc --noEmit && pnpm --filter @oriachad/api exec tsc --noEmit`
  - Expected: exit code 0.

- [ ] **Step 3: Run full test suite**
  - Run: `pnpm test`
  - Expected: all packages pass with 0 failures.

- [ ] **Step 4: Commit**
  ```bash
  git commit --allow-empty -m "chore: verify full monorepo build and test suite for frontend parity"
  ```
