# Admin Announcements & Ads Popup System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an admin-managed popup announcement & ads system where admins publish rich updates/ads from `/admin/announcements` and advisers see unread popups in `AppShell` until they click "قرأت هذا" (or a CTA).

**Architecture:** Dedicated `announcements` + `announcement_reads` PostgreSQL tables with a `@oriachad/shared` Zod/TypeScript contract, a NestJS `AnnouncementsModule` for user unread/read endpoints plus admin CRUD in `AdminModule`, and a Next.js `announcementsService` + self-contained `AnnouncementPopup` in `AppShell` + `/admin/announcements` management UI.

**Tech Stack:** TypeScript, Zod, NestJS 10, Drizzle ORM (PostgreSQL), Next.js App Router, React, Vitest / Jest, pnpm workspaces.

**Spec:** [2026-11-28-announcements-popup-design.md](file:///home/dr-elhabib/projects/abk-apps/newversion/docs/superpowers/specs/2026-11-28-announcements-popup-design.md)

## Global Constraints

- `@oriachad/shared` is the single source of truth for Zod schemas, `*View` types, and `ErrorCode`; rebuild with `pnpm --filter @oriachad/shared build` before checking `api` or `web`.
- Backend controllers (`*.controller.ts`) never import `drizzle-orm` or `../db/...`; they validate with `ZodValidationPipe` / `ParseIntPipe` and delegate to one service method.
- Backend errors throw `new AppError(ErrorCode.<CODE>)`; repositories take `executor: Database` as their first parameter and return mapped `*View` types.
- Frontend `apiFetch` is imported **only** in `apps/web/src/services/announcements.service.ts`; components never call `apiFetch` or redeclare shared types.
- Modals (`AnnouncementPopup`, `AnnouncementFormModal`) are self-contained and own their own form/action/loading state.
- Zero `any`, zero `eslint-disable`, `@ts-ignore`, or `@ts-expect-error`.

## Review Focus

- **Partial CTA fields:** Submitting `ctaLabel` without `ctaHref` (or vice versa) must be rejected by `announcementCreateSchema` / `announcementUpdateSchema` at the Zod edge.
- **Invalid date window:** Submitting `endsAt <= startsAt` must be rejected by Zod validation; open-ended windows (`startsAt = null` or `endsAt = null`) must be treated as unbounded.
- **Expired & missing subscriptions:** Advisers whose latest subscription is `EXPIRED` still match `targetPlan` matching their latest `plan` (`TRIAL` / `ANNUAL`); advisers with no subscription row only see `targetPlan = 'ALL'`.
- **Offline/double-click retry on "Read it":** Calling `POST /announcements/:id/read` twice for the same user must return `204` idempotently without throwing a unique constraint error.
- **Non-blocking `AppShell` degradation:** If `GET /announcements/unread` fails or returns an error, `announcementsService.listUnread()` must return `[]` so `AppShell` never crashes or blocks navigation.

---

### Task 1: Shared Contract & Admin Menu (`@oriachad/shared`)

**Files:**
- Create: `packages/shared/src/schemas/announcements.ts`
- Modify: `packages/shared/src/menu.ts`
- Modify: `packages/shared/src/index.ts`
- Test: `packages/shared/src/schemas/announcements.test.ts`

**Interfaces:**
- Produces:
  - `AnnouncementKind`, `AnnouncementTargetPlan`
  - `announcementCreateSchema`, `announcementUpdateSchema`
  - `AnnouncementCreateRequest`, `AnnouncementCreateInput`, `AnnouncementUpdateRequest`, `AnnouncementUpdateInput`
  - `AnnouncementView`, `AdminAnnouncementView`
  - Admin menu entry `'announcements'` in `packages/shared/src/menu.ts`

- [ ] **Step 1: Write the failing test in `packages/shared/src/schemas/announcements.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { announcementCreateSchema, announcementUpdateSchema } from './announcements';
import { menuFor, UserRole } from '../menu';

describe('announcementCreateSchema', () => {
  it('accepts valid full announcement payload and applies defaults', () => {
    const parsed = announcementCreateSchema.parse({
      titleAr: 'تحديث جديد',
      bodyMd: '- ميزة جديدة',
      kind: 'FEATURE',
      versionTag: 'v2.4.0',
      ctaLabel: 'جرّب الآن',
      ctaHref: '/casework/interviews',
    });
    expect(parsed.targetPlan).toBe('ALL');
    expect(parsed.priority).toBe(0);
    expect(parsed.isActive).toBe(true);
  });

  it('rejects partial CTA (ctaLabel without ctaHref and vice versa)', () => {
    expect(() =>
      announcementCreateSchema.parse({
        titleAr: 'إعلان',
        bodyMd: 'نص',
        kind: 'AD',
        ctaLabel: 'اضغط هنا',
      }),
    ).toThrow();
    expect(() =>
      announcementCreateSchema.parse({
        titleAr: 'إعلان',
        bodyMd: 'نص',
        kind: 'AD',
        ctaHref: '/subscription',
      }),
    ).toThrow();
  });

  it('rejects endsAt <= startsAt', () => {
    expect(() =>
     announcements announcementCreateSchema.parse({
        titleAr: 'إعلان',
        bodyMd: 'نص',
        kind: 'VERSION',
        startsAt: '2026-12-01T10:00:00.000Z',
        endsAt: '2026-12-01T09:00:00.000Z',
      }),
    ).toThrow();
  });
});

describe('announcementUpdateSchema', () => {
  it('allows partial updates without requiring all fields', () => {
    const parsed = announcementUpdateSchema.parse({ isActive: false });
    expect(parsed.isActive).toBe(false);
  });
});

describe('admin menu', () => {
  it('includes announcements item for ADMIN role', () => {
    const items = menuFor(UserRole.ADMIN, null);
    expect(items.some((i) => i.key === 'announcements' && i.href === '/admin/announcements' && i.available)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test`
Expected: FAIL with module `./announcements` not found.

- [ ] **Step 3: Implement `packages/shared/src/schemas/announcements.ts`, update `menu.ts` and `index.ts`**

Create `packages/shared/src/schemas/announcements.ts` with `AnnouncementKind`, `AnnouncementTargetPlan`, `announcementCreateSchema`, `announcementUpdateSchema`, `AnnouncementView`, and `AdminAnnouncementView`. Ensure `imageUrl` allows `https?://...` or `/...` relative paths, and `ctaHref` allows `https?://...` or `/...`. Add `['announcements', 'الإعلانات والتحديثات']` to `ADMIN` menu and `GROUP_OF` in `packages/shared/src/menu.ts`, and export `./schemas/announcements` from `packages/shared/src/index.ts`.

- [ ] **Step 4: Run tests and build `@oriachad/shared`**

Run: `pnpm --filter @oriachad/shared test && pnpm --filter @oriachad/shared build`
Expected: PASS and clean build (`dist/` updated).

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/schemas/announcements.ts packages/shared/src/schemas/announcements.test.ts packages/shared/src/menu.ts packages/shared/src/index.ts
git commit -m "feat(shared): add announcements schemas, views, and admin menu entry"
```

---

### Task 2: Database Schema & Drizzle Migration (`apps/api`)

**Files:**
- Create: `apps/api/src/db/schema/announcements.ts`
- Modify: `apps/api/src/db/schema/index.ts`
- Create: `apps/api/src/db/migrations/<generated>.sql`

**Interfaces:**
- Produces: `announcements` and `announcementReads` Drizzle tables exported from `apps/api/src/db/schema/index.ts`.

- [ ] **Step 1: Create `apps/api/src/db/schema/announcements.ts`**

Define:
- `announcements` table (`id`, `titleAr`, `bodyMd`, `kind`, `versionTag`, `imageUrl`, `ctaLabel`, `ctaHref`, `targetPlan`, `priority`, `isActive`, `startsAt`, `endsAt`, `createdByUserId` FK -> `users.id` onDelete `'set null'`, `...timestamps`) with index `announcements_active_window_idx` on `(isActive, startsAt, endsAt)`.
- `announcementReads` table (`id`, `announcementId` FK -> `announcements.id` onDelete `'cascade'`, `userId` FK -> `users.id` onDelete `'cascade'`, `readAt`) with `uniqueIndex('announcement_reads_unique_idx').on(t.announcementId, t.userId)` and `index('announcement_reads_user_idx').on(t.userId)`.

- [ ] **Step 2: Export from `apps/api/src/db/schema/index.ts`**

Add `export * from './announcements';`.

- [ ] **Step 3: Generate Drizzle migration and verify SQL**

Run: `pnpm --filter @oriachad/api db:generate` (or check `package.json` for exact script name, e.g. `drizzle-kit generate`)
Expected: New migration file created in `apps/api/src/db/migrations/` creating `announcements` and `announcement_reads`.

- [ ] **Step 4: Verify API typecheck**

Run: `pnpm --filter @oriachad/api typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/db/schema/announcements.ts apps/api/src/db/schema/index.ts apps/api/src/db/migrations/
git commit -m "feat(api): add announcements and announcement_reads schema"
```

---

### Task 3: User-Facing `AnnouncementsModule` (`apps/api`)

**Files:**
- Create: `apps/api/src/announcements/announcements.repository.ts`
- Create: `apps/api/src/announcements/announcements.service.ts`
- Create: `apps/api/src/announcements/announcements.controller.ts`
- Create: `apps/api/src/announcements/announcements.module.ts`
- Modify: `apps/api/src/app.module.ts`
- Test: `apps/api/src/announcements/announcements.service.spec.ts`

**Interfaces:**
- Consumes: `@oriachad/shared` (`AnnouncementView`, `AuthPrincipal`, `UserRole`, `ErrorCode`), `announcements`, `announcementReads`, `subscriptions`.
- Produces: `GET /announcements/unread`, `POST /announcements/:id/read`.

- [ ] **Step 1: Write the failing test in `apps/api/src/announcements/announcements.service.spec.ts`**

Test:
1. `listUnread(principal)` passes the user's latest subscription `plan` (even if `EXPIRED`, or `null` if none) to `repo.findUnreadForUser(db, principal.userId, plan, now)` and returns `AnnouncementView[]`.
2. `markRead(principal, id)` throws `AppError(ErrorCode.NOT_FOUND)` when announcement `id` does not exist.
3. `markRead(principal, id)` calls `repo.markRead(db, principal.userId, id)` idempotently when announcement exists.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test -- announcements.service.spec`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement repository, service, controller, module, and register in `app.module.ts`**

- `AnnouncementsRepository`:
  - `toAnnouncementView(row): AnnouncementView` mapper.
  - `findLatestPlanForUser(executor, userId): Promise<string | null>` querying `subscriptions` ordered by `endsOn DESC, id DESC` limit 1.
  - `findUnreadForUser(executor, userId, userPlan, now): Promise<AnnouncementView[]>` filtering `isActive = true`, `startsAt IS NULL OR startsAt <= now`, `endsAt IS NULL OR endsAt >= now`, `targetPlan = 'ALL'` (or `IN ('ALL', userPlan)` when `userPlan` is non-null), and `NOT EXISTS` in `announcement_reads` for `(announcementId, userId)`, ordered by `priority DESC, createdAt DESC`.
  - `existsById(executor, id): Promise<boolean>`
  - `markRead(executor, userId, announcementId): Promise<void>` using `onConflictDoNothing()`.
- `AnnouncementsService`: coordinates `findLatestPlanForUser` + `findUnreadForUser`, and `existsById` + `markRead`.
- `AnnouncementsController`: `@Roles(UserRole.ADVISER, UserRole.ADMIN)`, `@Controller('announcements')`.

- [ ] **Step 4: Run tests and typecheck**

Run: `pnpm --filter @oriachad/api test -- announcements.service.spec && pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/announcements/ apps/api/src/app.module.ts
git commit -m "feat(api): add user-facing announcements module"
```

---

### Task 4: Admin Announcements CRUD (`apps/api/src/admin`)

**Files:**
- Create: `apps/api/src/admin/announcements.repository.ts`
- Create: `apps/api/src/admin/announcements.service.ts`
- Create: `apps/api/src/admin/announcements.controller.ts`
- Modify: `apps/api/src/admin/admin.module.ts`
- Test: `apps/api/src/admin/announcements.service.spec.ts`

**Interfaces:**
- Consumes: `@oriachad/shared` (`announcementCreateSchema`, `announcementUpdateSchema`, `AnnouncementCreateInput`, `AnnouncementUpdateInput`, `AdminAnnouncementView`, `UserRole`, `ErrorCode`).
- Produces: `GET /admin/announcements`, `POST /admin/announcements`, `PUT /admin/announcements/:id`, `DELETE /admin/announcements/:id`.

- [ ] **Step 1: Write the failing test in `apps/api/src/admin/announcements.service.spec.ts`**

Test:
1. `listAll()` returns `AdminAnnouncementView[]` with `readCount`.
2. `create(actorUserId, input)` creates an announcement field-by-field (no mass assignment) and returns `AdminAnnouncementView` with `readCount: 0`.
3. `update(id, input)` throws `AppError(ErrorCode.NOT_FOUND)` when `id` doesn't exist, and updates + returns `AdminAnnouncementView` when it does.
4. `remove(id)` throws `AppError(ErrorCode.NOT_FOUND)` when `id` doesn't exist, and deletes when it does.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/api test -- admin/announcements.service.spec`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement admin repository, service, controller, and register in `AdminModule`**

- `AnnouncementsAdminController`: `@Roles(UserRole.ADMIN)`, `@Controller('admin/announcements')`, `ZodValidationPipe(announcementCreateSchema)` / `ZodValidationPipe(announcementUpdateSchema)`, `ParseIntPipe` on `:id`.
- `AnnouncementsAdminRepository`: `listWithReadCounts(executor)`, `findWithReadCountById(executor, id)`, `create(executor, actorUserId, input)`, `update(executor, id, input)`, `deleteById(executor, id)`.

- [ ] **Step 4: Run tests, typecheck, and lint**

Run: `pnpm --filter @oriachad/api test -- admin/announcements.service.spec && pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/admin/announcements.* apps/api/src/admin/admin.module.ts
git commit -m "feat(api): add admin announcements CRUD endpoints"
```

---

### Task 5: Frontend Service & `AnnouncementPopup` in `AppShell` (`apps/web`)

**Files:**
- Create: `apps/web/src/services/announcements.service.ts`
- Create: `apps/web/src/components/announcements/AnnouncementPopup.tsx`
- Modify: `apps/web/src/components/shell/AppShell.tsx`
- Test: `apps/web/src/components/announcements/AnnouncementPopup.test.tsx`

**Interfaces:**
- Consumes: `@oriachad/shared` (`AnnouncementView`, `AdminAnnouncementView`, `AnnouncementCreateRequest`, `AnnouncementUpdateRequest`), `apiFetch` (in service only), `Markdown` from `@/components/help/Markdown`.
- Produces: `announcementsService`, `<AnnouncementPopup />`.

- [ ] **Step 1: Write the failing test in `apps/web/src/components/announcements/AnnouncementPopup.test.tsx`**

Mock `announcementsService` (returning valid `AnnouncementView[]` shapes) and test:
1. Renders nothing when `listUnread()` resolves to `[]`.
2. Renders the first unread announcement with category badge, `versionTag`, `titleAr`, Markdown body, and `1 / 2` counter when 2 unread items exist.
3. Clicking **"قرأت هذا"** calls `announcementsService.markRead(first.id)` and advances to the second announcement; clicking **"قرأت هذا"** on the second closes the modal.
4. Clicking the CTA button calls `announcementsService.markRead(first.id)` and closes/advances.
5. Clicking the `X` close button hides the popup without calling `markRead`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- AnnouncementPopup`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `announcementsService`, `AnnouncementPopup`, and mount in `AppShellView`**

- `announcementsService.listUnread()` catches errors and returns `[]` (with one-line comment: `// Degrade gracefully so announcement fetch failures never block AppShell`).
- `AnnouncementPopup` is self-contained, fetches `listUnread()` once on mount, uses `Markdown` from `@/components/help/Markdown`, handles `isSubmitting` state on `markRead`, and supports internal Next `Link` vs external `<a target="_blank" rel="noopener noreferrer">` for `ctaHref`.
- Mount `<AnnouncementPopup />` inside `AppShellView` in `apps/web/src/components/shell/AppShell.tsx` (only when `session.user.role === UserRole.ADVISER` or for all `AppShellView` users — mount for all `AppShellView` users so admins testing in `AppShell` or advisers both work).

- [ ] **Step 4: Run tests, typecheck, and lint**

Run: `pnpm --filter @oriachad/web test -- AnnouncementPopup && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/services/announcements.service.ts apps/web/src/components/announcements/ apps/web/src/components/shell/AppShell.tsx
git commit -m "feat(web): add announcementsService and AnnouncementPopup in AppShell"
```

---

### Task 6: Admin Announcements Management Page & Final Verification (`apps/web`)

**Files:**
- Create: `apps/web/src/app/(admin)/admin/announcements/AnnouncementFormModal.tsx`
- Create: `apps/web/src/app/(admin)/admin/announcements/page.tsx`
- Test: `apps/web/src/app/(admin)/admin/announcements/page.test.tsx`

**Interfaces:**
- Consumes: `announcementsService` (`adminList`, `adminCreate`, `adminUpdate`, `adminDelete`), `AdminAnnouncementView`, `AnnouncementCreateRequest`, `Markdown`, `OdooConfirmDialog`.

- [ ] **Step 1: Write the failing test in `apps/web/src/app/(admin)/admin/announcements/page.test.tsx`**

Test:
1. Renders list of announcements with kind badge, status, `targetPlan`, and `readCount`.
2. Opening "إعلان جديد" modal, filling `titleAr` + `bodyMd` + `kind`, and submitting calls `announcementsService.adminCreate` and refreshes the list.
3. Clicking delete opens `OdooConfirmDialog` and confirming calls `announcementsService.adminDelete`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- admin/announcements/page.test`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `AnnouncementFormModal.tsx` (with live preview tab) and `page.tsx`**

- `AnnouncementFormModal` is self-contained (`open`, `onClose`, `announcement` optional for edit mode, `onSuccess`, `onError`), owns all form state, validates CTA pair & date window client-side with `announcementCreateSchema`, and includes a Live Preview tab using `Markdown`.

- [ ] **Step 4: Run full workspace verification (`AGENTS.md` Definition of Done)**

Run:
```bash
pnpm --filter @oriachad/shared build && \
pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test && \
pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test && \
pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test
```
Expected: All commands exit 0.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/\(admin\)/admin/announcements/
git commit -m "feat(web): add admin announcements management page with live preview"
```
