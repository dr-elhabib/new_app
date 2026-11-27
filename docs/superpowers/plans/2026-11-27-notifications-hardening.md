# Notification System Hardening & Standards Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align the existing polling-based notification system across `@oriachad/shared`, `apps/api`, and `apps/web` with the repository's shared contract, backend/frontend clean-code standards, accessibility, and test coverage.

**Architecture:** Strengthen the shared contract in `@oriachad/shared` (`NotificationKind`, `StoredNotification`, `notificationListQuerySchema`, `notificationTargetHref`), enforce Zod query validation and typed `NotificationKind` + view mapping on the NestJS backend, and refactor the web bell UI into `notificationsService` → `useNotifications` hook → accessible `NotificationBell` component with RTL `<button>` items, error states, date+time formatting, and click-through navigation.

**Tech Stack:** TypeScript, Zod, NestJS 10 + Drizzle ORM, Next.js App Router + React 19, Vitest + React Testing Library.

**Spec:** [2026-11-27-notifications-hardening-design.md](file:///home/dr-elhabib/projects/abk-apps/newversion/docs/superpowers/specs/2026-11-27-notifications-hardening-design.md)

## Global Constraints

- Always rebuild `@oriachad/shared` (`pnpm --filter @oriachad/shared build`) before typechecking, linting, or testing `apps/api` or `apps/web`.
- Zero `any`, `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, or `.skip`/`.only` in tests.
- All user-facing strings are Arabic (`ar-DZ`), and all layout classes use RTL logical properties (`ps`, `pe`, `text-start`, `end-0`).
- `apps/api` controllers must never import `drizzle-orm` or `db`; validate `@Query()` with `new ZodValidationPipe(...)` and throw only `AppError(ErrorCode.*)`.
- `apps/web` transport (`apiFetch`) stays exclusively inside `apps/web/src/services/notifications.service.ts`; interactive items must be `<button type="button">` (no `<div onClick>`).
- Keep existing `NotificationBell` 30s visibility-aware polling model and owner-isolation (`userId` scoping, `404 NOT_FOUND` on cross-user access).

## Review Focus

- `notificationListQuerySchema` with invalid `limit` (`0`, `101`, `'abc'`) or `unread` (`'yes'`) → controller returns `400` via `ZodValidationPipe`.
- `notificationTargetHref` with missing or non-numeric `followUpId` (`undefined`, `'abc'`, `null`) → falls back safely to `/casework/follow-ups` instead of `/casework/follow-ups/undefined`.
- `notificationTextAr[kind]` when `payload` is omitted or lacks `titleAr` → returns clean Arabic string without `'undefined'`.
- `NotificationBell` when `notificationsService.list()` rejects → renders an explicit Arabic error state instead of an empty bell or silent failure.
- `NotificationBell` when `markRead()` fails → does not falsely decrement `unreadCount` or mark the item read, and surfaces an Arabic error message.

---

### Task 1: Shared Notification Contract, Schema & Navigation Helper (`@oriachad/shared`)

**Files:**
- Create: `packages/shared/src/schemas/notifications.ts`
- Create: `packages/shared/src/notifications.test.ts`
- Modify: `packages/shared/src/notifications.ts:1-20`
- Modify: `packages/shared/src/types.ts:58-64`
- Modify: `packages/shared/src/index.ts:1-54`

**Interfaces:**
- Consumes: `zod`
- Produces:
  - `NotificationKind.CARD_UPDATE_AVAILABLE = 'CARD_UPDATE_AVAILABLE'`
  - `StoredNotification` (`kind: NotificationKind`)
  - `notificationTextAr: Record<NotificationKind, (payload?: Record<string, unknown>) => string>`
  - `notificationTargetHref(kind: NotificationKind, payload?: Record<string, unknown>): string | null`
  - `notificationListQuerySchema` and `NotificationListQuery = z.infer<typeof notificationListQuerySchema>`

- [ ] **Step 1: Write the failing unit tests in `packages/shared/src/notifications.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import {
  NotificationKind,
  notificationListQuerySchema,
  notificationTargetHref,
  notificationTextAr,
} from './index';

describe('notifications shared contract', () => {
  it('defines Arabic formatter for every NotificationKind including CARD_UPDATE_AVAILABLE', () => {
    for (const kind of Object.values(NotificationKind)) {
      const text = notificationTextAr[kind]({ titleAr: 'متابعة تجريبية' });
      expect(typeof text).toBe('string');
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toContain('undefined');
    }
    expect(notificationTextAr[NotificationKind.FOLLOW_UP_INACTIVE]()).not.toContain('undefined');
  });

  it('resolves notificationTargetHref safely for valid and missing payloads', () => {
    expect(notificationTargetHref(NotificationKind.FOLLOW_UP_INACTIVE, { followUpId: 12 })).toBe(
      '/casework/follow-ups/12',
    );
    expect(notificationTargetHref(NotificationKind.FOLLOW_UP_INACTIVE, {})).toBe(
      '/casework/follow-ups',
    );
    expect(notificationTargetHref(NotificationKind.FOLLOW_UP_INACTIVE, { followUpId: 'abc' })).toBe(
      '/casework/follow-ups',
    );
    expect(notificationTargetHref(NotificationKind.CARD_UPDATE_AVAILABLE, { referenceCardId: 5 })).toBe(
      '/casework/cards',
    );
    expect(notificationTargetHref(NotificationKind.SUPPORT_ACCEPTED, { supportId: 3 })).toBe(
      '/casework/catalogue',
    );
    expect(notificationTargetHref(NotificationKind.SUPPORT_DECLINED)).toBe('/casework/catalogue');
    expect(notificationTargetHref(NotificationKind.SUBSCRIPTION_EXPIRING)).toBe('/subscription');
    expect(notificationTargetHref(NotificationKind.RUN_SUCCEEDED)).toBe('/analyses');
    expect(notificationTargetHref(NotificationKind.RUN_FAILED)).toBe('/analyses');
  });

  it('validates notificationListQuerySchema defaults and bounds', () => {
    expect(notificationListQuerySchema.parse({})).toEqual({ limit: 20 });
    expect(notificationListQuerySchema.parse({ unread: '1', limit: '10' })).toEqual({
      unread: '1',
      limit: 10,
    });
    expect(() => notificationListQuerySchema.parse({ limit: '0' })).toThrow();
    expect(() => notificationListQuerySchema.parse({ limit: '101' })).toThrow();
    expect(() => notificationListQuerySchema.parse({ limit: 'abc' })).toThrow();
    expect(() => notificationListQuerySchema.parse({ unread: 'yes' })).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/shared test -- src/notifications.test.ts`
Expected: FAIL (`CARD_UPDATE_AVAILABLE`, `notificationTargetHref`, and `notificationListQuerySchema` are not defined).

- [ ] **Step 3: Implement shared types, schema, and helpers**
  - In `packages/shared/src/notifications.ts`:
    - Add `CARD_UPDATE_AVAILABLE: 'CARD_UPDATE_AVAILABLE'` to `NotificationKind`.
    - Type `notificationTextAr` as `Record<NotificationKind, (payload?: Record<string, unknown>) => string>` and add `[NotificationKind.CARD_UPDATE_AVAILABLE]: () => 'يتوفر تحديث جديد لبطاقة تقنية'`.
    - Export `notificationTargetHref(kind: NotificationKind, payload?: Record<string, unknown>): string | null` using a config/switch over `NotificationKind` with `typeof payload?.followUpId === 'number' && Number.isInteger(payload.followUpId) && payload.followUpId > 0`.
  - In `packages/shared/src/types.ts`:
    - Import `NotificationKind` and update `StoredNotification.kind` from `string` to `NotificationKind`.
  - In `packages/shared/src/schemas/notifications.ts`:
    - Export `notificationListQuerySchema` (`unread: z.enum(['0', '1', 'true', 'false']).optional()`, `limit: z.coerce.number().int().min(1).max(100).default(20)`) and `type NotificationListQuery = z.infer<typeof notificationListQuerySchema>`.
  - In `packages/shared/src/index.ts`:
    - Export `* from './schemas/notifications'`.

- [ ] **Step 4: Build and verify `@oriachad/shared`**

Run: `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test`
Expected: PASS across build, typecheck, lint, and all tests.

---

### Task 2: Backend Notifications Validation, Typing & Repository Mapper (`apps/api`)

**Files:**
- Modify: `apps/api/src/notifications/notifications.controller.ts:1-45`
- Modify: `apps/api/src/notifications/notifications.service.ts:1-48`
- Modify: `apps/api/src/notifications/notifications.repository.ts:1-77`
- Modify: `apps/api/src/cards/technical-cards.service.ts:80-92`
- Modify: `apps/api/test/notifications.e2e.test.ts:1-89`

**Interfaces:**
- Consumes: `NotificationKind`, `StoredNotification`, `notificationListQuerySchema`, `NotificationListQuery` from `@oriachad/shared`
- Produces:
  - `NotificationsService.notify(userId: number, kind: NotificationKind, payload?: Record<string, unknown>, tx?: Executor): Promise<void>`
  - `GET /notifications` validated via `ZodValidationPipe(notificationListQuerySchema)`

- [ ] **Step 1: Add e2e test cases to `apps/api/test/notifications.e2e.test.ts`**
  - Add test: `GET /notifications?limit=101` returns `400`, `GET /notifications?limit=abc` returns `400`, `GET /notifications?unread=yes` returns `400`.
  - Add test: `notificationsService.notify(user.id, NotificationKind.CARD_UPDATE_AVAILABLE, { referenceCardId: 7, version: 2 })` is returned by `GET /notifications` with `kind === NotificationKind.CARD_UPDATE_AVAILABLE`.

- [ ] **Step 2: Run e2e test to verify the new validation test fails**

Run: `pnpm --filter @oriachad/api test -- test/notifications.e2e.test.ts`
Expected: FAIL on invalid query params returning `200` instead of `400`.

- [ ] **Step 3: Update controller, service, repository, and `technical-cards.service.ts`**
  - `apps/api/src/notifications/notifications.controller.ts`:
    - Replace `@Query('unread')` and `@Query('limit')` with `@Query(new ZodValidationPipe(notificationListQuerySchema)) query: NotificationListQuery`.
    - Compute `unreadOnly = query.unread === '1' || query.unread === 'true'` and pass `{ unreadOnly, limit: query.limit }`.
  - `apps/api/src/notifications/notifications.service.ts`:
    - Change `notify` parameter `kind: string` to `kind: NotificationKind`.
  - `apps/api/src/notifications/notifications.repository.ts`:
    - Extract `toNotificationView(row: typeof notifications.$inferSelect): StoredNotification` mapper at the top/bottom of the file (`kind: row.kind as NotificationKind`, `payload: (row.payload as Record<string, unknown>) ?? {}`, `readAt: row.readAt ? row.readAt.toISOString() : null`, `createdAt: row.createdAt.toISOString()`).
    - Type `insert(..., kind: NotificationKind, ...)`.
  - `apps/api/src/cards/technical-cards.service.ts`:
    - Import `NotificationKind` from `@oriachad/shared` and replace `'CARD_UPDATE_AVAILABLE'` with `NotificationKind.CARD_UPDATE_AVAILABLE`.

- [ ] **Step 4: Run API typecheck, lint, and tests**

Run: `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test`
Expected: PASS (exit 0) for typecheck, lint, and all tests including `notifications.e2e.test.ts`.

---

### Task 3: Frontend Service Normalization & `useNotifications` Hook (`apps/web`)

**Files:**
- Modify: `apps/web/src/services/notifications.service.ts:1-12`
- Create: `apps/web/src/components/shell/use-notifications.ts`

**Interfaces:**
- Consumes: `notificationsService` (`unreadCount`, `list`, `markRead`, `markAllRead`), `StoredNotification` from `@oriachad/shared`
- Produces:
  - `notificationsService.list(limit?: number): Promise<StoredNotification[]>` (normalizes array once)
  - `useNotifications(): { unreadCount: number; notifications: StoredNotification[]; loading: boolean; error: string | null; refreshList: () => Promise<void>; markRead: (id: number) => Promise<boolean>; markAllRead: () => Promise<boolean> }`

- [ ] **Step 1: Update `apps/web/src/services/notifications.service.ts`**
  - Normalize `list` response at the service boundary: `const res = await apiFetch<StoredNotification[]>(...); return Array.isArray(res) ? res : [];`.

- [ ] **Step 2: Create `apps/web/src/components/shell/use-notifications.ts`**
  - Manage `unreadCount`, `notifications`, `loading`, and `error` (`string | null`).
  - Poll `notificationsService.unreadCount()` on mount, every `30_000` ms when `document.visibilityState === 'visible'`, and on `visibilitychange` when visible (silently ignoring transient background polling errors).
  - `refreshList()`: set `loading = true`, `error = null`, fetch `notificationsService.list(10)`; on error set `error` using `err instanceof Error ? err.message : 'تعذر تحميل الإشعارات'`.
  - `markRead(id)`: call `notificationsService.markRead(id)`, update `notifications` and decrement `unreadCount` only on success, return `true`; on error set `error` with Arabic fallback and return `false`.
  - `markAllRead()`: call `notificationsService.markAllRead()`, mark all local items read and set `unreadCount(0)` on success, return `true`; on error set `error` with Arabic fallback and return `false`.

- [ ] **Step 3: Typecheck `apps/web` to verify hook and service compile cleanly**

Run: `pnpm --filter @oriachad/web typecheck`
Expected: PASS (exit 0).

---

### Task 4: Accessible `NotificationBell` UI, Date Formatting, Navigation & Tests (`apps/web`)

**Files:**
- Modify: `apps/web/src/components/shell/NotificationBell.tsx:1-188`
- Create: `apps/web/src/components/shell/NotificationBell.test.tsx`

**Interfaces:**
- Consumes: `useNotifications`, `notificationTextAr`, `notificationTargetHref` from `@oriachad/shared`, `formatDayAr` / `formatTimeAr` from `@/lib/dashboard-format`, `useRouter` from `next/navigation`
- Produces: Accessible `NotificationBell` component with RTL `<button type="button">` rows, date+time formatting, error banner, and click-through navigation.

- [ ] **Step 1: Write the failing component tests in `apps/web/src/components/shell/NotificationBell.test.tsx`**
  - Mock `@/services/notifications.service` (exact `StoredNotification` contract shapes) and `next/navigation` (`useRouter().push`).
  - Test 1: Renders unread badge from `unreadCount()`, opens dropdown on bell click, renders `CARD_UPDATE_AVAILABLE` in Arabic (`'يتوفر تحديث جديد لبطاقة تقنية'`) using a semantic `<button>` element (not `<div onClick>`), and displays both date and time.
  - Test 2: Clicking an unread navigable notification (`FOLLOW_UP_INACTIVE` with `{ followUpId: 42, titleAr: 'حالة' }`) calls `markRead(id)` and navigates via `router.push('/casework/follow-ups/42')`.
  - Test 3: When `list()` rejects, renders an Arabic error message (`'تعذر تحميل الإشعارات'`) instead of the empty state.
  - Test 4: When `markRead()` rejects, keeps `unreadCount` unchanged and shows an Arabic error message.
  - Test 5: Clicking `'تحديد الكل كمقروء'` calls `markAllRead()` and clears the unread badge.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- src/components/shell/NotificationBell.test.tsx`
Expected: FAIL (raw `CARD_UPDATE_AVAILABLE` text, missing `<button>` role, no navigation, no error message).

- [ ] **Step 3: Refactor `apps/web/src/components/shell/NotificationBell.tsx`**
  - Use `useNotifications()` and `useRouter()`.
  - Keep `isOpen` and `containerRef` (click-outside) local to `NotificationBell`.
  - Render an error alert banner (`role="alert"`) when `error` is non-null.
  - Render each notification row as `<button type="button" className="w-full text-start ...">` (replacing `<div onClick>`).
  - On item click: if unread, `await markRead(item.id)`; if `notificationTargetHref(item.kind, item.payload)` returns an `href`, close dropdown and call `router.push(href)`.
  - Format `item.createdAt` using `formatDayAr(item.createdAt.slice(0, 10))` and `formatTimeAr(item.createdAt)` from `@/lib/dashboard-format`.

- [ ] **Step 4: Run web typecheck, lint, and tests**

Run: `pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test`
Expected: PASS (exit 0) for typecheck, lint, and all tests.

---

### Final Verification (All Touched Packages)

- [ ] Run full Definition of Done checks from repository root:

```bash
pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test && pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test && pnpm --filter @oriachad/web typecheck && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web test
```
