# Admin Development Cycle Tracker (`dev-todos`) — Design

**Date:** 2026-11-28  
**Status:** Draft (Pending Approval)  
**Scope:** `@oriachad/shared`, `apps/api` (Admin module + DB schema), `apps/web` (`(admin)/admin/dev-todos`)

---

## 1. Intent & Why

Oriachad needs an internal **Admin Development Cycle Tracker** to track the state of platform development work—both new **features** and **bugs**—from initial creation/reporting through **Reported → Processing → Development → Published**, and to spawn linked **bug** items directly from an existing item whenever errors are discovered (especially after publishing).

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Track development items (`feature` | `bug`) across explicit lifecycle stages: `draft` (optional pre-report), `reported`, `processing`, `development`, `published`.
- Enforce legal stage transitions server-side via a shared transition map and concurrency-safe conditional updates.
- Record an append-only timeline of stage transitions and spawned-bug links (`dev_todo_events`) inside the same Unit of Work.
- Allow spawning a linked `bug` from any non-draft item (`parentTodoId`), creating a clear parent–child tree between a feature/task and regressions found in it.
- Follow Oriachad's `clean-code-backend` and `clean-code-frontend` standards strictly, with `@oriachad/shared` as the single source of truth.

### Non-Goals
- Public or adviser-facing bug reporting portal (strictly `UserRole.ADMIN` only).
- External issue-tracker integration (GitHub Issues, Jira, Linear).
- Story points, sprint velocity charts, or time-tracking timers.
- Multi-tenant adviser scoping (admin-wide operational data, like `announcements`).

### Anti-Goals
- Free-form status edits that bypass transition validation or leave no audit trail.
- Duplicating shared schemas or `*View` types in `apps/web` or `apps/api`.
- Hoisting modal form state or detail-drawer fetches into the host page component.

## 3. Constraints

- **Backend (`clean-code-backend`):**
  - Layering: `DevTodosAdminController` → `DevTodosAdminService` → `DevTodosAdminRepository` → Drizzle.
  - Controllers never import `drizzle-orm` or `db`; validate edge inputs with `ZodValidationPipe` and `ParseIntPipe`; delegate to one service method.
  - Multi-row writes (creating/transitioning a todo + recording its event, or spawning a child bug + recording parent/child events) execute atomically in `this.db.transaction(async (tx) => ...)`, passing `tx` as the first parameter to repository methods.
  - Throw only `new AppError(ErrorCode.<CODE>, details?)`.
  - Additive, backward-compatible Drizzle migration.
- **Frontend (`clean-code-frontend`):**
  - `service → context → UI` architecture (`services/dev-todos.service.ts` is the only file importing `apiFetch`).
  - Arabic-first, RTL layout using logical CSS properties (`ps`, `pe`, `ms`, `me`, `text-start`).
  - Self-contained modals/drawers owning their own form state, lazy detail fetching, and submit lifecycle.
  - Explicit loading, empty, and error states on every data surface.

## 4. Approaches Considered

1. **Approach 1 (Selected): Stage-Tracked Cycle + Parent–Child Bug Links**  
   Two tables (`dev_todos` + `dev_todo_events`), strict state-transition map in `@oriachad/shared`, atomic Unit of Work for transitions and `spawnBug`, and an Admin stage board + filterable list view with a detail drawer.
   - *Trade-off:* One extra table and slightly more repository/UI code, in exchange for a full stage timeline, transition notes, and a clear parent-feature → child-bug tree.
2. **Approach 2 (Rejected): Lightweight Single-Table Tracker**  
   Single `dev_todos` table with `parentTodoId` and `reportedAt`/`publishedAt` timestamps, no event history table.
   - *Trade-off:* Simpler schema, but loses transition history, stage notes, and regression auditability.
3. **Approach 3 (Rejected): External GitHub Issues Sync**  
   Syncing items to GitHub via API.
   - *Trade-off:* Introduces external auth/network coupling and breaks Oriachad's self-contained admin pattern.

---

## 5. Architecture & Data Model

### 5.1 Shared Contract (`packages/shared/src/`)

Add `packages/shared/src/schemas/dev-todos.ts` (re-exported from `packages/shared/src/index.ts`):

- **Enums / Constants:**
  - `DEV_TODO_TYPES = ['feature', 'bug'] as const` (`DevTodoType`)
  - `DEV_TODO_STATUSES = ['draft', 'reported', 'processing', 'development', 'published'] as const` (`DevTodoStatus`)
  - `DEV_TODO_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const` (`DevTodoPriority`)
  - `DEV_TODO_EVENT_TYPES = ['created', 'status_changed', 'bug_spawned'] as const` (`DevTodoEventType`)
  - `DEV_TODO_TRANSITIONS: Record<DevTodoStatus, readonly DevTodoStatus[]>`:
    - `draft`: `['reported']`
    - `reported`: `['processing', 'draft']`
    - `processing`: `['development', 'reported']`
    - `development`: `['published', 'processing']`
    - `published`: `['development']`
- **Request Schemas:**
  - `devTodoCreateSchema`: `{ title: string (3..200), description?: string | null, type: DevTodoType, priority?: DevTodoPriority (default 'medium'), initialStatus?: 'draft' | 'reported' (default 'reported') }`. Export `DevTodoCreateRequest = z.input<typeof devTodoCreateSchema>` and `DevTodoCreateInput = z.infer<typeof devTodoCreateSchema>`.
  - `devTodoUpdateSchema`: `{ title?: string, description?: string | null, type?: DevTodoType, priority?: DevTodoPriority }`.
  - `devTodoTransitionSchema`: `{ toStatus: DevTodoStatus, note?: string | null }`.
  - `devTodoSpawnBugSchema`: `{ title: string (3..200), description?: string | null, priority?: DevTodoPriority (default 'high') }`.
  - `devTodoListQuerySchema`: `{ status?: DevTodoStatus, type?: DevTodoType, priority?: DevTodoPriority, search?: string, parentTodoId?: number, limit?: number (1..100, default 50), offset?: number (default 0) }`.
- **View Types:**
  - `DevTodoSummaryView`: `{ id, title, type, status, priority, parentTodoId, childBugCount, reportedAt, publishedAt, createdAt, updatedAt }`
  - `DevTodoEventView`: `{ id, eventType, fromStatus, toStatus, relatedTodoId, relatedTodoTitle, note, actorUserId, actorName, createdAt }`
  - `DevTodoDetailView`: `DevTodoSummaryView & { description: string | null, parent: { id: number; title: string; type: DevTodoType; status: DevTodoStatus } | null, childBugs: DevTodoSummaryView[], events: DevTodoEventView[] }`
  - `DevTodoListResponse`: `{ items: DevTodoSummaryView[], total: number, countsByStatus: Record<DevTodoStatus, number> }`
- **Navigation (`packages/shared/src/menu.ts`):**
  - Add `'dev-todos': 'admin'` to `GROUP_OF` and `['dev-todos', 'تتبع التطوير']` to `ADMIN_MENU` (with `available: true`).

### 5.2 Database Schema (`apps/api/src/db/schema/dev-todos.ts`)

1. **`dev_todos`:**
   - `id`: `serial('id').primaryKey()`
   - `title`: `varchar('title', { length: 200 }).notNull()`
   - `description`: `text('description')`
   - `type`: `varchar('type', { length: 20 }).notNull()`
   - `status`: `varchar('status', { length: 20 }).notNull()`
   - `priority`: `varchar('priority', { length: 20 }).notNull().default('medium')`
   - `parentTodoId`: `integer('parent_todo_id').references((): AnyPgColumn => devTodos.id, { onDelete: 'set null' })`
   - `createdByUserId`: `integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' })`
   - `reportedAt`: `timestamp('reported_at', { withTimezone: true })`
   - `publishedAt`: `timestamp('published_at', { withTimezone: true })`
   - `...timestamps` (`createdAt`, `updatedAt`)
   - Indexes: `(status, priority)`, `(type, status)`, `(parentTodoId)`.

2. **`dev_todo_events`:**
   - `id`: `serial('id').primaryKey()`
   - `todoId`: `integer('todo_id').notNull().references(() => devTodos.id, { onDelete: 'cascade' })`
   - `eventType`: `varchar('event_type', { length: 30 }).notNull()`
   - `fromStatus`: `varchar('from_status', { length: 20 })`
   - `toStatus`: `varchar('to_status', { length: 20 })`
   - `relatedTodoId`: `integer('related_todo_id').references(() => devTodos.id, { onDelete: 'set null' })`
   - `note`: `text('note')`
   - `actorUserId`: `integer('actor_user_id').references(() => users.id, { onDelete: 'set null' })`
   - `createdAt`: `timestamp('created_at', { withTimezone: true }).notNull().defaultNow()`
   - Index: `(todoId, createdAt)`.

### 5.3 Backend (`apps/api/src/admin/`)

- **`DevTodosAdminController`** (`@Roles(UserRole.ADMIN)`, `@Controller('admin/dev-todos')`):
  - `GET /admin/dev-todos` — list with filters + `countsByStatus` (applies all active non-status filters—`type`, `priority`, `search`, `parentTodoId`—so stage badge counts always match the active filter set)
  - `GET /admin/dev-todos/:id` — full detail with parent, child bugs, and event timeline
  - `POST /admin/dev-todos` — create item (`201`)
  - `PATCH /admin/dev-todos/:id` — edit metadata (`title`, `description`, `type`, `priority`)
  - `POST /admin/dev-todos/:id/transition` — transition status with optional note
  - `POST /admin/dev-todos/:id/bugs` — spawn linked bug (`201`)
  - `DELETE /admin/dev-todos/:id` — delete item (`204`)
- **`DevTodosAdminService`:**
  - `create`: runs in `this.db.transaction`; inserts `dev_todos` (setting `reportedAt = now` if `initialStatus === 'reported'`) and inserts a `'created'` event in `dev_todo_events`.
  - `transition`: reads current row; throws `NOT_FOUND` if missing; checks `DEV_TODO_TRANSITIONS[current.status].includes(input.toStatus)` (throws `CONFLICT` if illegal); runs in `this.db.transaction` using a conditional `UPDATE dev_todos SET status = toStatus, ... WHERE id = $1 AND status = $2` (throws `CONFLICT` if 0 rows affected); inserts `'status_changed'` event. Timestamp rules: `reportedAt` is set to `now()` on the first entry into `reported` (`if (!current.reportedAt)`) and preserved thereafter; `publishedAt` is set to `now()` on transition to `published` and cleared to `null` if reopened (`published -> development`).
  - `spawnBug`: reads parent; throws `NOT_FOUND` if missing; throws `CONFLICT` if `parent.status === 'draft'`; runs in `this.db.transaction` to insert child `bug` with `status = 'reported'`, `parentTodoId = parent.id`, `reportedAt = now`, inserts `'created'` event on child and `'bug_spawned'` event on parent.
- **`DevTodosAdminRepository`:**
  - All methods take `executor: Database` as first parameter; never open their own transactions.
  - Maps rows via dedicated pure mappers to `DevTodoSummaryView` / `DevTodoDetailView`.

### 5.4 Frontend (`apps/web/src/`)

- **Service (`services/dev-todos.service.ts`):** `devTodosService` with `list`, `getById`, `create`, `update`, `transition`, `spawnBug`, `remove`.
- **Context (`context/dev-todos-context.tsx`):** `DevTodosProvider` + `useDevTodos()` (throws outside provider). Holds server state (`items`, `total`, `countsByStatus`, `loading`, `error`, `filters`) and actions (`loadList`, `loadBoard`, and mutations). In board view, `loadBoard` fetches the 5 stage columns in parallel (`Promise.all` over `DEV_TODO_STATUSES` with `limit=50` per column) so a large `published` backlog never starves active columns while keeping every endpoint bounded. Transient UI state (`viewMode`, open modal, selected todo id) stays local to the page/components.
- **Page (`app/(admin)/admin/dev-todos/page.tsx`):** Thin orchestrator composing `DevTodosProvider`, filter bar + view toggle (`board` | `list`), `DevTodosBoard` / `DevTodosTable`, and local open-state flags for modals/drawer.
- **UI Components (`app/(admin)/admin/dev-todos/_components/`):**
  - `dev-todo-stages.ts`: config array/map for the 5 stages (`draft`, `reported`, `processing`, `development`, `published`) with Arabic labels, badge styles, and next-stage metadata (no `if/else` chains).
  - `DevTodosBoard.tsx`: RTL horizontal stage columns with cards showing type badge (`ميزة` / `خطأ`), priority, linked-bug count, and quick next-stage action.
  - `DevTodosTable.tsx`: filterable table view for denser scanning.
  - `DevTodoFormModal.tsx`: self-contained create/edit modal.
  - `DevTodoDetailDrawer.tsx`: self-contained drawer fetching `getById(id)` on open; displays stage stepper, transition actions with optional note, parent link, child bugs list, event timeline, and "إنشاء خطأ (Bug)" trigger.
  - `SpawnBugModal.tsx`: self-contained modal to create a linked `bug` from the current todo.

## 6. What's Left to the Builder

- Exact Arabic copy for status badges, empty states, and button labels.
- Generating and reviewing the Drizzle migration (`pnpm --filter @oriachad/api db:generate`).
- Unit tests for `DevTodosAdminService` (happy paths, illegal transitions, concurrent transition conflict, `spawnBug` atomicity) and frontend component/context tests.
