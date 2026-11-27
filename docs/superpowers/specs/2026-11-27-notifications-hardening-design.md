# Notification System Hardening & Standards Alignment — Design

**Date:** 2026-11-27
**Status:** Draft for approval
**Scope:** `@oriachad/shared`, `apps/api/src/notifications`, `apps/api/src/cards`, `apps/web`

---

## 1. Intent & Why

The in-app notification system already works end to end, but has drifted from the repository's `@oriachad/shared` contract and the `clean-code-backend` / `clean-code-frontend` standards:

1. `technical-cards.service.ts` emits `'CARD_UPDATE_AVAILABLE'` as an untyped string missing from `NotificationKind` and `notificationTextAr`, causing the UI to render the raw English key.
2. `NotificationsService.notify()` and `StoredNotification.kind` use `string` instead of `NotificationKind`, allowing contract drift at compile time.
3. `NotificationsController` parses query params (`unread`, `limit`) manually instead of using `ZodValidationPipe` with a shared schema.
4. `NotificationBell.tsx` uses a keyboard-inaccessible `<div onClick>`, silently swallows API errors, formats timestamps without dates, lacks click-through navigation, and has no component/unit tests.

This change hardens the existing notification pipeline without changing its delivery model or adding new product triggers yet.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Single typed contract in `@oriachad/shared`**:
  - Add `CARD_UPDATE_AVAILABLE` to `NotificationKind` and `notificationTextAr`.
  - Type `StoredNotification.kind` and `NotificationsService.notify()` with `NotificationKind`.
  - Add `notificationListQuerySchema` (`unread`, `limit` coerced/bounded `1..100`, default `20`) in `packages/shared/src/schemas/notifications.ts` and export it from `@oriachad/shared`.
  - Add pure helper `notificationTargetHref(kind, payload)` in `packages/shared/src/notifications.ts` mapping each kind + payload to its app route when navigable.
- **Backend compliance (`clean-code-backend`)**:
  - Validate `GET /notifications` query via `@Query(new ZodValidationPipe(notificationListQuerySchema))`.
  - Extract a `toNotificationView(row)` mapper in `notifications.repository.ts` returning `StoredNotification`.
  - Replace the raw `'CARD_UPDATE_AVAILABLE'` literal in `technical-cards.service.ts` with `NotificationKind.CARD_UPDATE_AVAILABLE`.
- **Frontend compliance (`clean-code-frontend`)**:
  - Keep `notificationsService` as the sole transport layer (`apiFetch`), normalizing arrays once at the service boundary.
  - Extract notification polling, list fetching, and read actions into a dedicated hook (`useNotifications`) so `NotificationBell.tsx` stays focused on presentation.
  - Replace `<div onClick>` items with semantic `<button type="button">` elements.
  - Display explicit loading, empty, and error states (with Arabic fallback) instead of silent `catch {}` on user actions (`fetchList`, `markRead`, `markAllRead`).
  - Format timestamps with date + time using `apps/web/src/lib/dashboard-format.ts` helpers (`formatDayAr` / `formatTimeAr`) rather than time-only `toLocaleTimeString`.
  - Support click-through navigation via `notificationTargetHref` (e.g., `/casework/follow-ups/[id]`, `/casework/cards/[id]`, `/casework/catalogue`, `/subscription`) while marking unread items read.
  - Add co-located tests (`NotificationBell.test.tsx`, plus shared unit tests for `notifications.ts`).

### Non-Goals
- Adding new notification triggers (e.g., admin signup alerts, `RUN_SUCCEEDED`/`RUN_FAILED` emitters, purge alerts).
- Building a dedicated `/notifications` full-history page or user notification preferences.
- Implementing notification TTL / archival cron jobs.
- Switching delivery away from polling.

### Anti-Goals
- Do not introduce SSE/WebSocket infrastructure or long-lived HTTP connection management.
- Do not duplicate `NotificationKind` or `StoredNotification` types in `apps/api` or `apps/web`.
- Do not weaken owner isolation (`userId` scoping) or existing `AppError(ErrorCode.NOT_FOUND)` semantics.

---

## 3. Constraints

- **Monorepo contract (`GEMINI.md`)**: `packages/shared` must be built (`pnpm --filter @oriachad/shared build`) before typechecking/testing `apps/api` or `apps/web`.
- **RTL & Arabic-first (`clean-code-frontend` §10)**: Use logical CSS properties (`ps`, `pe`, `text-start`, `end-0`), semantic `<button>` elements, and Arabic strings/fallbacks.
- **Backward compatibility**: Additive shared-package updates only; DB schema (`notifications` table) requires no migration.

---

## 4. Approaches Considered (Delivery Model)

1. **Model 1 — Visibility-Aware Polling (Selected):**
   Poll `GET /notifications/unread-count` every 30s only when `document.visibilityState === 'visible'` (and on tab focus), and fetch `GET /notifications` when opening the bell dropdown.
   - *Trade-off:* Up to 30s latency while a tab remains open, but zero new server infrastructure, full compatibility with cookie auth/CSRF/throttling/offline retries, and trivial testability. Fits Oriachad because active notifications are asynchronous/cron-driven.
2. **Model 2 — Server-Sent Events (SSE) + Polling Fallback:**
   Push new notifications over `@Sse()` with Postgres `LISTEN/NOTIFY` or an in-process emitter.
   - *Trade-off:* Sub-second delivery, but adds persistent connection handling, proxy timeout tuning, reconnect logic, and multi-instance pub/sub complexity not justified by current notification triggers.
3. **Model 3 — WebSockets:**
   Bidirectional socket gateway.
   - *Trade-off:* Overkill for strictly server-to-client notifications when no other feature uses WebSockets.

---

## 5. Design Summary

### `@oriachad/shared`
- **`packages/shared/src/notifications.ts`**:
  - Add `CARD_UPDATE_AVAILABLE: 'CARD_UPDATE_AVAILABLE'` to `NotificationKind`.
  - Add Arabic text entry in `notificationTextAr` for `CARD_UPDATE_AVAILABLE`.
  - Add `notificationTargetHref(kind: NotificationKind, payload?: Record<string, unknown>): string | null`:
    - `FOLLOW_UP_INACTIVE` with numeric `followUpId` → `/casework/follow-ups/${followUpId}`
    - `CARD_UPDATE_AVAILABLE` → `/casework/cards` (or `/casework/cards/${cardId}` if `cardId` is present; note `technical-cards.service.ts` currently sends `referenceCardId`)
    - `SUPPORT_ACCEPTED` / `SUPPORT_DECLINED` → `/casework/catalogue`
    - `SUBSCRIPTION_EXPIRING` → `/subscription`
    - `RUN_SUCCEEDED` / `RUN_FAILED` → `/analyses`
- **`packages/shared/src/types.ts`**:
  - Change `StoredNotification.kind` from `string` to `NotificationKind`.
- **`packages/shared/src/schemas/notifications.ts`** (exported from `index.ts`):
  - `notificationListQuerySchema`: `{ unread: z.enum(['0', '1', 'true', 'false']).optional(), limit: z.coerce.number().int().min(1).max(100).default(20) }`.

### `apps/api`
- **`apps/api/src/notifications/notifications.controller.ts`**:
  - Replace manual `unread`/`limit` string parsing with `@Query(new ZodValidationPipe(notificationListQuerySchema)) query: NotificationListQuery`.
- **`apps/api/src/notifications/notifications.service.ts`**:
  - Type `notify(userId: number, kind: NotificationKind, payload?: Record<string, unknown>, tx?: Executor)`.
- **`apps/api/src/notifications/notifications.repository.ts`**:
  - Extract `toNotificationView(row: typeof notifications.$inferSelect): StoredNotification` mapper and cast `row.kind as NotificationKind` at the repository boundary.
- **`apps/api/src/cards/technical-cards.service.ts`**:
  - Use `NotificationKind.CARD_UPDATE_AVAILABLE`.

### `apps/web`
- **`apps/web/src/services/notifications.service.ts`**:
  - Normalize `list` response (`Array.isArray(res) ? res : []`) and accept optional typed params.
- **`apps/web/src/components/shell/use-notifications.ts`** (or co-located hook):
  - Encapsulate `unreadCount`, `notifications`, `loading`, `error`, polling (30s + `visibilitychange`), `refreshList`, `markRead`, and `markAllRead`.
- **`apps/web/src/components/shell/NotificationBell.tsx`**:
  - Render `<button type="button">` per notification item, show error banner when `error` is set, format `createdAt` with date + time using `@/lib/dashboard-format`, and navigate via `router.push(href)` when `notificationTargetHref(item.kind, item.payload)` returns a route.

---

## 6. Verification Plan

- `@oriachad/shared`: unit tests for `notificationTextAr` (all `NotificationKind` keys covered) and `notificationTargetHref`, plus `build`, `typecheck`, `lint`, `test`.
- `@oriachad/api`: `notifications.e2e.test.ts` (including Zod query validation edge cases and `CARD_UPDATE_AVAILABLE`), plus `typecheck`, `lint`, `test`.
- `@oriachad/web`: `NotificationBell.test.tsx` (polling, loading/empty/error states, keyboard/button `markRead`, `markAllRead`, `CARD_UPDATE_AVAILABLE` rendering, click-through navigation), plus `typecheck`, `lint`, `test`.
