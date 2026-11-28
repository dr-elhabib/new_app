# Admin Announcements & Ads Popup System — Design Specification

**Date:** 2026-11-28  
**Status:** Approved  
**Scope:** `@oriachad/shared`, `apps/api`, `apps/web`

---

## 1. Intent & Why

Oriachad needs a direct channel for administrators to communicate with advisers inside the app without requiring code deployments or cluttering the automated system `notifications` feed. Specifically, admins should be able to publish:
- **App news & release updates:** new features (`FEATURE`), version releases (`VERSION`), and bug fixes (`BUGFIX`).
- **Promotions & ads:** internal service announcements, offers, or external/in-app links (`AD`).

When an adviser opens the app (`AppShell`), any unread active popup is presented automatically. Clicking **"قرأت هذا" (Read it)** permanently hides that popup for that user across sessions and devices.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Rich admin-authored popups:** support title (`titleAr`), Markdown body (`bodyMd`), category badge (`AD | FEATURE | VERSION | BUGFIX`), optional version tag (`versionTag`, e.g. `v2.4.0`), optional banner image URL (`imageUrl`), and optional CTA button (`ctaLabel`, `ctaHref`).
- **Multiple active popups:** admins can have multiple active announcements simultaneously, ordered by `priority DESC, createdAt DESC`. The user popup displays a `1 / N` counter and steps through unread items as each is marked read.
- **Scheduling & targeting:** optional `startsAt` / `endsAt` visibility window, `isActive` toggle, and `targetPlan` (`ALL | TRIAL | ANNUAL`).
- **Cross-device "Read it" persistence:** recorded in PostgreSQL (`announcement_reads`) per `(announcementId, userId)` so dismissing a popup hides it everywhere and gives admins an accurate `readCount`.
- **Idempotent read endpoint:** safe under offline/network retries from the client.
- **Full Admin CRUD:** `/admin/announcements` page with create/edit modal, live popup preview, status badges, and read counts.

### Non-Goals
- **Public/unauthenticated landing-page popups:** this system targets authenticated users inside `AppShell` (advisers).
- **Replacing `notifications`:** automated per-user system events (`RUN_SUCCEEDED`, `SUBSCRIPTION_EXPIRING`, etc.) remain in `apps/api/src/notifications`.
- **Per-adviser custom targeting:** targeting is by subscription plan (`ALL | TRIAL | ANNUAL`), not individual user IDs.
- **Built-in image upload pipeline:** admins provide an `imageUrl` (or reuse an existing uploaded file URL); building a dedicated media library is out of scope.

### Anti-Goals
- Showing an already-read popup again because `localStorage` was cleared or the user switched devices.
- Blocking navigation or throwing errors if the announcements fetch fails (popup loading must degrade gracefully so it never breaks `AppShell`).
- Mixing `NotificationKind` system strings with rich admin announcements.

---

## 3. Constraints

- **Shared Contract (`@oriachad/shared`):**
  - All Zod schemas, `*View` types, enums, and `ErrorCode` values live in `@oriachad/shared`.
  - `packages/shared` must be rebuilt (`pnpm --filter @oriachad/shared build`) before typechecking `api` or `web`.
- **Backend (`clean-code-backend`):**
  - Strict layering: `Controller → Service → Repository → Drizzle`.
  - Controllers never import `drizzle-orm` or `db`; they validate with `ZodValidationPipe` and delegate to one service method.
  - Repositories accept `executor: Database` (for Unit of Work `tx`) as first parameter and return mapped `*View` types.
  - Errors use `new AppError(ErrorCode.<CODE>)`.
  - Admin endpoints use `@Roles(UserRole.ADMIN)`; user endpoints use `@Roles(UserRole.ADVISER, UserRole.ADMIN)`.
  - No `any`, no new ESLint/TS suppressions.
- **Frontend (`clean-code-frontend`):**
  - `apiFetch` is called only in `apps/web/src/services/announcements.service.ts`.
  - Modals (`AnnouncementPopup`, `AnnouncementFormModal`) are self-contained: they own their own form/action/loading state.
  - Arabic-first RTL layout (`dir="rtl"`), reusing existing UI primitives (`Dialog`, `Button`, `Badge`, etc.).
  - Never redeclare shared types locally.

---

## 4. Approaches Considered

1. **Approach A (Selected): Dedicated `announcements` module + `announcement_reads` table**
   - Separate `announcements` and `announcement_reads` tables, dedicated `AnnouncementsModule` for user reads, and admin endpoints under `AdminModule` (`/admin/announcements`).
   - *Pros:* Clean domain separation from `notifications`, supports rich fields (Markdown, image, CTA, version tag, scheduling, plan targeting), scales without fan-out inserts, and gives accurate read counts.
   - *Cons:* Adds two tables and one new module.
2. **Approach B: Extend `notifications` table/module**
   - Add broadcast/rich fields to `notifications` and fan-out insert per user.
   - *Rejected:* `notifications` is designed for short 1-line `NotificationKind` templates; fan-out inserts per user don't handle new signups cleanly and pollute the bell feed.
3. **Approach C: `announcements` table + `localStorage`-only dismissal**
   - Store dismissed IDs in browser storage.
   - *Rejected:* Fails cross-device persistence and provides no admin read analytics.

---

## 5. Architecture & Design

### 5.1 `@oriachad/shared` Contract

1. **Enums & Types (`packages/shared/src/announcements.ts` or `domain/enums.ts` + `schemas/announcements.ts`):**
   - `AnnouncementKind`: `'AD' | 'FEATURE' | 'VERSION' | 'BUGFIX'`
   - `AnnouncementTargetPlan`: `'ALL' | 'TRIAL' | 'ANNUAL'`
   - `announcementCreateSchema` / `announcementUpdateSchema` (Zod):
     - `titleAr`: `z.string().trim().min(1).max(200)`
     - `bodyMd`: `z.string().trim().min(1).max(10000)`
     - `kind`: `z.enum(['AD', 'FEATURE', 'VERSION', 'BUGFIX'])`
     - `versionTag`: `z.string().trim().max(40).nullable().optional()`
     - `imageUrl`: `z.string().trim().url().max(500).nullable().optional()` (also allow relative `/...` paths if needed, or validate `https?://` / `/`)
     - `ctaLabel`: `z.string().trim().max(80).nullable().optional()`
     - `ctaHref`: `z.string().trim().max(500).nullable().optional()`
     - `targetPlan`: `z.enum(['ALL', 'TRIAL', 'ANNUAL']).default('ALL')`
     - `priority`: `z.number().int().min(0).max(1000).default(0)`
     - `isActive`: `z.boolean().default(true)`
     - `startsAt`: `z.string().datetime().nullable().optional()`
     - `endsAt`: `z.string().datetime().nullable().optional()`
     - Refinement: if `ctaLabel` is provided, `ctaHref` must be provided (and vice versa); if both `startsAt` and `endsAt` are provided, `endsAt > startsAt`.
   - Export `AnnouncementCreateRequest = z.input<typeof announcementCreateSchema>` and `AnnouncementCreateInput = z.infer<typeof announcementCreateSchema>` (and update equivalents).
   - `AnnouncementView`: `{ id, titleAr, bodyMd, kind, versionTag, imageUrl, ctaLabel, ctaHref, targetPlan, priority, isActive, startsAt, endsAt, createdAt, updatedAt }`
   - `AdminAnnouncementView`: extends `AnnouncementView` with `{ readCount: number }`
   - Add `announcements` menu item to `ADMIN` menu in `packages/shared/src/menu.ts` (`['announcements', 'الإعلانات والتحديثات']`, `href: '/admin/announcements'`, `available: true`, `group: 'admin'`).
   - Add `ErrorCode.ANNOUNCEMENT_NOT_FOUND` (if not using generic `NOT_FOUND`).

### 5.2 Database Schema (`apps/api/src/db/schema/announcements.ts`)

1. **`announcements` table:**
   - `id`: `serial('id').primaryKey()`
   - `titleAr`: `varchar('title_ar', { length: 200 }).notNull()`
   - `bodyMd`: `text('body_md').notNull()`
   - `kind`: `varchar('kind', { length: 20 }).notNull()` (`AD | FEATURE | VERSION | BUGFIX`)
   - `versionTag`: `varchar('version_tag', { length: 40 })`
   - `imageUrl`: `varchar('image_url', { length: 500 })`
   - `ctaLabel`: `varchar('cta_label', { length: 80 })`
   - `ctaHref`: `varchar('cta_href', { length: 500 })`
   - `targetPlan`: `varchar('target_plan', { length: 20 }).notNull().default('ALL')`
   - `priority`: `integer('priority').notNull().default(0)`
   - `isActive`: `boolean('is_active').notNull().default(true)`
   - `startsAt`: `timestamp('starts_at', { withTimezone: true })`
   - `endsAt`: `timestamp('ends_at', { withTimezone: true })`
   - `createdByUserId`: `integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' })`
   - `...timestamps`
   - Index on `(isActive, startsAt, endsAt)`.

2. **`announcement_reads` table:**
   - `id`: `serial('id').primaryKey()`
   - `announcementId`: `integer('announcement_id').notNull().references(() => announcements.id, { onDelete: 'cascade' })`
   - `userId`: `integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' })`
   - `readAt`: `timestamp('read_at', { withTimezone: true }).notNull().defaultNow()`
   - Unique index on `(announcementId, userId)` for idempotent inserts (`onConflictDoNothing()`).
   - Index on `(userId)` for fast unread lookups.

3. Export from `apps/api/src/db/schema/index.ts` and generate Drizzle migration.

### 5.3 Backend API (`apps/api`)

1. **User-facing `AnnouncementsModule` (`apps/api/src/announcements/`):**
   - `AnnouncementsController` (`@Roles(UserRole.ADVISER, UserRole.ADMIN)`, `@Controller('announcements')`):
     - `GET /announcements/unread`: returns `AnnouncementView[]` — active (`isActive = true`), within window (`startsAt IS NULL OR startsAt <= now()` and `endsAt IS NULL OR endsAt >= now()`), matching user's latest subscription plan (`targetPlan = 'ALL'` or `targetPlan = latestUserPlan`, even if that subscription is `EXPIRED`; users with no subscription row only see `ALL`), and not present in `announcement_reads` for `principal.userId`. Ordered by `priority DESC, createdAt DESC`.
     - `POST /announcements/:id/read` (`@HttpCode(204)`): verifies announcement exists (throws `AppError(ErrorCode.NOT_FOUND)` if not), inserts into `announcement_reads` with `onConflictDoNothing()` so retries are idempotent.
   - `AnnouncementsService` & `AnnouncementsRepository`: follows `executor` parameter and mapper pattern.

2. **Admin-facing endpoints (`apps/api/src/admin/`):**
   - `AnnouncementsAdminController` (`@Roles(UserRole.ADMIN)`, `@Controller('admin/announcements')`):
     - `GET /admin/announcements`: lists all announcements with `readCount` (aggregated via `COUNT(announcement_reads.id)`), ordered by `createdAt DESC`.
     - `POST /admin/announcements`: validates with `ZodValidationPipe(announcementCreateSchema)`, creates announcement, returns `AdminAnnouncementView`.
     - `PUT /admin/announcements/:id`: validates with `ZodValidationPipe(announcementUpdateSchema)`, updates announcement, returns `AdminAnnouncementView` (or `NOT_FOUND`).
     - `DELETE /admin/announcements/:id` (`@HttpCode(204)`): deletes announcement (cascades `announcement_reads`).

### 5.4 Frontend (`apps/web`)

1. **Service (`apps/web/src/services/announcements.service.ts`):**
   - `announcementsService`:
     - `listUnread(): Promise<AnnouncementView[]>` (degrades to `[]` on error with one-line comment so `AppShell` never breaks).
     - `markRead(id: number): Promise<void>`
     - `adminList(): Promise<AdminAnnouncementView[]>`
     - `adminCreate(input: AnnouncementCreateRequest): Promise<AdminAnnouncementView>`
     - `adminUpdate(id: number, input: AnnouncementUpdateRequest): Promise<AdminAnnouncementView>`
     - `adminDelete(id: number): Promise<void>`

2. **User Popup (`apps/web/src/components/announcements/AnnouncementPopup.tsx`):**
   - Mounted inside `AppShellView` in `apps/web/src/components/shell/AppShell.tsx` (for authenticated advisers).
   - Self-contained: fetches `announcementsService.listUnread()` once on mount; maintains local queue state of unread items.
   - Renders the top unread item in a modal dialog (`dir="rtl"`):
     - Category badge (`إعلان` / `ميزة جديدة` / `تحديث` / `إصلاح أخطاء`) + optional `versionTag` + `1 / N` indicator when `queue.length > 1`.
     - Optional banner image (`imageUrl`).
     - `titleAr` and rendered `bodyMd`.
     - Optional CTA button (`ctaLabel` linking to `ctaHref` — internal routes via Next `Link` or external URLs in a new tab with `rel="noopener noreferrer"`). Clicking the CTA button also marks the announcement as read (`POST /announcements/:id/read`) and advances/closes the popup so it does not linger over the destination page.
     - Primary dismiss button: **"قرأت هذا"** — calls `announcementsService.markRead(current.id)` and advances to the next unread item (or closes if none left).
     - Clicking the `X` close button (or pressing Escape) hides the popup for the current session without marking it read, so the user can still see it next time unless they explicitly click "قرأت هذا" or the CTA.

3. **Admin Page (`apps/web/src/app/(admin)/admin/announcements/page.tsx`):**
   - Lists announcements in a table/cards showing title, kind badge, `versionTag`, `targetPlan`, active/scheduled/expired status, `readCount`, and edit/delete actions.
   - `AnnouncementFormModal` (self-contained): form fields for all `AnnouncementCreateRequest` properties + a **Live Preview** tab/panel rendering how the popup will look to advisers.
   - Uses `OdooConfirmDialog` for delete confirmation.

---

## 6. What's Left to the Builder

- Exact Tailwind styling and badge color tokens matching the existing `(admin)` and `AppShell` design system.
- Reusing the existing Markdown rendering utility used by help articles (if one exists in `apps/web/src/components/help/`) or a lightweight safe Markdown component.
- Exact `imageUrl` validation rule (whether relative `/...` paths are allowed alongside `https://` URLs).
- Unit/integration tests for `AnnouncementsService`, `AnnouncementsAdminController` (including role guard), `AnnouncementPopup`, and the admin page.
