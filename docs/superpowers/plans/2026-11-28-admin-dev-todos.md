# Admin Development Cycle Tracker (`dev-todos`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an Admin-only Development Cycle Tracker (`/admin/dev-todos`) in Oriachad to manage `feature` and `bug` items across `draft → reported → processing → development → published`, record an append-only event timeline, and spawn linked `bug` items from any non-draft item.

**Architecture:** `@oriachad/shared` owns the Zod schemas, `*View` types, transition map (`DEV_TODO_TRANSITIONS`), and `ADMIN_MENU` entry. `apps/api` implements `DevTodosAdminController → DevTodosAdminService → DevTodosAdminRepository → Drizzle` (`dev_todos` + `dev_todo_events`) with `this.db.transaction` Units of Work. `apps/web` implements `devTodosService → DevTodosProvider → (DevTodosBoard | DevTodosTable | DevTodoFormModal | DevTodoDetailDrawer | SpawnBugModal)` in Arabic-first RTL.

**Tech Stack:** TypeScript, Zod, NestJS 10, Drizzle ORM (PostgreSQL), Next.js App Router, React, Vitest.

**Spec:** [2026-11-28-admin-dev-todos-design.md](file:///home/dr-elhabib/projects/abk-apps/newversion/docs/superpowers/specs/2026-11-28-admin-dev-todos-design.md)

## Global Constraints

- `apps/api`: Controllers never import `drizzle-orm` or `db`; validate `@Body()` / `@Query()` with `ZodValidationPipe` and `:id` with `ParseIntPipe`; throw only `new AppError(ErrorCode.<CODE>, details?)`.
- `apps/api`: Repositories accept `executor: Database` as first parameter and never open their own transaction; multi-row writes run in `this.db.transaction(async (tx) => ...)`.
- `apps/api`: No mass assignment—build insert/update payloads field by field from validated input; no `any` or lint suppressions.
- `apps/web`: `apiFetch` is imported only in `apps/web/src/services/**`; shared types are imported from `@oriachad/shared` (never redeclared locally).
- `apps/web`: Context holds server state only (`items`, `total`, `countsByStatus`, `loading`, `error`, `filters`); transient UI state (`viewMode`, open modal, selected id) stays local; modals/drawers own their own form state and lazy detail fetches.
- `apps/web`: Arabic-first RTL using logical CSS properties (`ps`, `pe`, `ms`, `me`, `text-start`) and explicit loading/empty/error states.

## Review Focus

1. **Concurrent transition race:** Two tabs transitioning the same todo simultaneously from `reported → processing` must result in the second request failing with `AppError(ErrorCode.CONFLICT)` via conditional `UPDATE ... WHERE id = $1 AND status = $2` (tested in Task 3).
2. **Illegal stage transition:** Attempting to jump stages (e.g., `draft → published` or `reported → published`) must throw `AppError(ErrorCode.CONFLICT)` without modifying the row or writing an event (tested in Task 3).
3. **Spawning a bug from a `draft` or missing parent:** `spawnBug` must throw `AppError(ErrorCode.CONFLICT)` when `parent.status === 'draft'` and `AppError(ErrorCode.NOT_FOUND)` when parent is missing, with zero partial DB writes (tested in Task 3).
4. **Timestamp semantics across reopen/re-report:** `reportedAt` is set on first entry into `reported` and preserved on `reported → draft → reported`; `publishedAt` is set on `published` and cleared to `null` on `published → development` (tested in Task 3).
5. **Board starvation & filtered counts:** In board mode, `loadBoard` fetches the 5 stage columns in parallel (`limit=50` per column) so a large `published` backlog never hides active items, and `countsByStatus` reflects active non-status filters (tested in Tasks 3 & 5).

---

### Task 1: Shared Contract & Admin Menu (`@oriachad/shared`)

**Files:**
- Create: `packages/shared/src/schemas/dev-todos.ts`
- Create: `packages/shared/src/schemas/dev-todos.test.ts`
- Modify: `packages/shared/src/index.ts`
- Modify: `packages/shared/src/menu.ts`
- Modify: `packages/shared/src/menu.test.ts`

**Interfaces:**
- Produces:
  - Constants/types: `DEV_TODO_TYPES`, `DEV_TODO_STATUSES`, `DEV_TODO_PRIORITIES`, `DEV_TODO_EVENT_TYPES`, `DEV_TODO_TRANSITIONS`, `canTransitionDevTodo(from: DevTodoStatus, to: DevTodoStatus): boolean`
  - Schemas/inputs: `devTodoCreateSchema` (`DevTodoCreateRequest`, `DevTodoCreateInput`), `devTodoUpdateSchema` (`DevTodoUpdateInput`), `devTodoTransitionSchema` (`DevTodoTransitionInput`), `devTodoSpawnBugSchema` (`DevTodoSpawnBugRequest`, `DevTodoSpawnBugInput`), `devTodoListQuerySchema` (`DevTodoListQueryInput`)
  - View types: `DevTodoSummaryView`, `DevTodoEventView`, `DevTodoDetailView`, `DevTodoListResponse`
  - Menu entry: `'dev-todos'` in `ADMIN_MENU` (`href: '/admin/dev-todos'`)

- [ ] **Step 1: Write failing tests for schemas, transition helper, and menu entry**

In `packages/shared/src/schemas/dev-todos.test.ts`:
- Assert `devTodoCreateSchema` defaults `priority` to `'medium'` and `initialStatus` to `'reported'`, rejects `title.length < 3`, and rejects invalid `initialStatus` (e.g. `'published'`).
- Assert `devTodoListQuerySchema` defaults `limit` to `50`, `offset` to `0`, and rejects `limit > 100`.
- Assert `canTransitionDevTodo('reported', 'processing') === true`, `canTransitionDevTodo('draft', 'published') === false`, `canTransitionDevTodo('published', 'development') === true`.

In `packages/shared/src/menu.test.ts`:
- Add assertion that `getMenuForRole(UserRole.ADMIN)` includes `{ key: 'dev-todos', href: '/admin/dev-todos', available: true, group: 'admin' }`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @oriachad/shared test`
Expected: FAIL because `schemas/dev-todos` does not exist and `'dev-todos'` is not in `ADMIN_MENU`.

- [ ] **Step 3: Implement `packages/shared/src/schemas/dev-todos.ts`, export in `index.ts`, and register in `menu.ts`**

- Implement the enums, `DEV_TODO_TRANSITIONS` map, `canTransitionDevTodo`, Zod schemas, `*Request`/`*Input` types, and `*View`/`DevTodoListResponse` interfaces per spec §5.1.
- Export `*` from `./schemas/dev-todos` in `packages/shared/src/index.ts`.
- Add `'dev-todos': 'admin'` to `GROUP_OF` and `['dev-todos', 'تتبع التطوير']` to `ADMIN_MENU` in `packages/shared/src/menu.ts`.

- [ ] **Step 4: Run shared tests and typecheck**

Run: `pnpm --filter @oriachad/shared test && pnpm --filter @oriachad/shared typecheck`
Expected: All tests PASS and `typecheck` exits 0.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/schemas/dev-todos.ts packages/shared/src/schemas/dev-todos.test.ts packages/shared/src/index.ts packages/shared/src/menu.ts packages/shared/src/menu.test.ts
git commit -m "feat(shared): add dev-todos contract, transition map, and admin menu entry"
```

---

### Task 2: Database Schema & Migration (`apps/api/src/db`)

**Files:**
- Create: `apps/api/src/db/schema/dev-todos.ts`
- Modify: `apps/api/src/db/schema/index.ts`
- Create: `apps/api/drizzle/<generated_migration>.sql` (via `drizzle-kit generate`)

**Interfaces:**
- Produces: Drizzle tables `devTodos` and `devTodoEvents` exported from `apps/api/src/db/schema/index.ts`.

- [ ] **Step 1: Create `apps/api/src/db/schema/dev-todos.ts` and export from `index.ts`**

- Define `devTodos` (`dev_todos`) with `id`, `title`, `description`, `type`, `status`, `priority`, `parentTodoId` (self-referencing `AnyPgColumn`, `onDelete: 'set null'`), `createdByUserId` (`users.id`, `onDelete: 'set null'`), `reportedAt`, `publishedAt`, `...timestamps`, and indexes `(status, priority)`, `(type, status)`, `(parentTodoId)`.
- Define `devTodoEvents` (`dev_todo_events`) with `id`, `todoId` (`devTodos.id`, `onDelete: 'cascade'`), `eventType`, `fromStatus`, `toStatus`, `relatedTodoId` (`devTodos.id`, `onDelete: 'set null'`), `note`, `actorUserId` (`users.id`, `onDelete: 'set null'`), `createdAt`, and index `(todoId, createdAt)`.
- Export `* from './dev-todos'` in `apps/api/src/db/schema/index.ts`.

- [ ] **Step 2: Generate and inspect the Drizzle migration**

Run: `pnpm --filter @oriachad/api db:generate`
Inspect the generated SQL file in `apps/api/drizzle/` to verify it is purely additive (`CREATE TABLE "dev_todos"`, `CREATE TABLE "dev_todo_events"`, `CREATE INDEX`, and foreign keys).

- [ ] **Step 3: Typecheck `apps/api`**

Run: `pnpm --filter @oriachad/api typecheck`
Expected: Exits 0.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/db/schema/dev-todos.ts apps/api/src/db/schema/index.ts apps/api/drizzle/
git commit -m "feat(api): add dev_todos and dev_todo_events schema and migration"
```

---

### Task 3: Backend Repository, Service & Unit Tests (`apps/api/src/admin`)

**Files:**
- Create: `apps/api/src/admin/dev-todos.repository.ts`
- Create: `apps/api/src/admin/dev-todos.service.ts`
- Create: `apps/api/src/admin/dev-todos.service.test.ts`

**Interfaces:**
- Consumes: `@oriachad/shared` (`devTodos` types, `canTransitionDevTodo`, `AppError`, `ErrorCode`), `devTodos` & `devTodoEvents` Drizzle tables.
- Produces:
  - `DevTodosAdminRepository` with methods `(executor: Database, ...)`: `list`, `countByStatus`, `findSummaryById`, `findDetailById`, `insertTodo`, `updateFields`, `conditionalTransitionStatus`, `insertEvent`, `deleteById`.
  - `DevTodosAdminService`:
    - `list(query: DevTodoListQueryInput): Promise<DevTodoListResponse>`
    - `getById(id: number): Promise<DevTodoDetailView>`
    - `create(actorUserId: number, input: DevTodoCreateInput): Promise<DevTodoDetailView>`
    - `update(id: number, input: DevTodoUpdateInput): Promise<DevTodoDetailView>`
    - `transition(id: number, actorUserId: number, input: DevTodoTransitionInput): Promise<DevTodoDetailView>`
    - `spawnBug(parentId: number, actorUserId: number, input: DevTodoSpawnBugInput): Promise<DevTodoDetailView>`
    - `remove(id: number): Promise<void>`

- [ ] **Step 1: Write failing unit tests in `apps/api/src/admin/dev-todos.service.test.ts`**

Test cases (mocking `Database` `db.transaction` and `DevTodosAdminRepository`):
1. `create` inserts todo with `reportedAt` when `initialStatus === 'reported'`, inserts `'created'` event in the same `tx`, and returns `DevTodoDetailView`.
2. `transition` throws `AppError(ErrorCode.NOT_FOUND)` when todo does not exist.
3. `transition` throws `AppError(ErrorCode.CONFLICT)` on illegal transition (`draft -> published`, `reported -> published`) without calling `conditionalTransitionStatus`.
4. `transition` throws `AppError(ErrorCode.CONFLICT)` on concurrent race when `conditionalTransitionStatus` returns `false` (0 rows affected), without inserting an event.
5. `transition` sets `reportedAt` on first `draft -> reported`, preserves existing `reportedAt` on `reported -> draft -> reported`, sets `publishedAt` on `development -> published`, and clears `publishedAt = null` on `published -> development`.
6. `spawnBug` throws `AppError(ErrorCode.NOT_FOUND)` when parent does not exist, throws `AppError(ErrorCode.CONFLICT)` when `parent.status === 'draft'`, and on valid parent creates child `bug` in `'reported'` with `parentTodoId` + inserts `'created'` event on child + `'bug_spawned'` event on parent inside one `tx`.

- [ ] **Step 2: Run unit tests to verify they fail**

Run: `pnpm --filter @oriachad/api test -- src/admin/dev-todos.service.test.ts`
Expected: FAIL because `dev-todos.service.ts` does not exist.

- [ ] **Step 3: Implement `dev-todos.repository.ts` and `dev-todos.service.ts`**

- `DevTodosAdminRepository`:
  - `list(executor, query)` + `countByStatus(executor, nonStatusFilters)` (all non-status `WHERE` clauses applied to `GROUP BY status` so stage badges match active filters).
  - Pure row-to-view mappers (`toSummaryView`, `toEventView`, `toDetailView`).
  - `conditionalTransitionStatus(executor, id, expectedStatus, patch)` returning `boolean` (`rowCount > 0`).
- `DevTodosAdminService`:
  - Inject `@Inject(DB) private readonly db: Database` and `private readonly repo: DevTodosAdminRepository`.
  - Wrap `create`, `transition`, and `spawnBug` in `this.db.transaction(async (tx) => ...)`.

- [ ] **Step 4: Run unit tests and typecheck**

Run: `pnpm --filter @oriachad/api test -- src/admin/dev-todos.service.test.ts && pnpm --filter @oriachad/api typecheck`
Expected: All tests PASS and `typecheck` exits 0.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/admin/dev-todos.repository.ts apps/api/src/admin/dev-todos.service.ts apps/api/src/admin/dev-todos.service.test.ts
git commit -m "feat(api): add DevTodosAdminRepository and DevTodosAdminService with unit tests"
```

---

### Task 4: Backend Controller & Module Wiring (`apps/api/src/admin`)

**Files:**
- Create: `apps/api/src/admin/dev-todos.controller.ts`
- Modify: `apps/api/src/admin/admin.module.ts`

**Interfaces:**
- Consumes: `DevTodosAdminService`, `@Roles(UserRole.ADMIN)`, `ZodValidationPipe`, `ParseIntPipe`, `@CurrentUser() actor: AuthPrincipal`.
- Produces: HTTP endpoints under `/admin/dev-todos` (`GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `POST /:id/transition`, `POST /:id/bugs`, `DELETE /:id`).

- [ ] **Step 1: Create `apps/api/src/admin/dev-todos.controller.ts`**

- Decorate class with `@Roles(UserRole.ADMIN)` and `@Controller('admin/dev-todos')`.
- Validate `@Query(new ZodValidationPipe(devTodoListQuerySchema))`, `@Body(new ZodValidationPipe(...))`, and `@Param('id', ParseIntPipe)`.
- Each method delegates to a single `this.service.*` call and returns the shared view type (`204` on `DELETE`).

- [ ] **Step 2: Register controller, service, and repository in `apps/api/src/admin/admin.module.ts`**

Add `DevTodosAdminController` to `controllers`, and `DevTodosAdminRepository` + `DevTodosAdminService` to `providers` and `exports`.

- [ ] **Step 3: Run API lint, typecheck, and tests**

Run: `pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api test`
Expected: Lint, typecheck, and all API tests PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/admin/dev-todos.controller.ts apps/api/src/admin/admin.module.ts
git commit -m "feat(api): wire DevTodosAdminController in AdminModule"
```

---

### Task 5: Frontend Service & Context (`apps/web/src/services` & `apps/web/src/context`)

**Files:**
- Create: `apps/web/src/services/dev-todos.service.ts`
- Create: `apps/web/src/context/dev-todos-context.tsx`
- Create: `apps/web/src/context/dev-todos-context.test.tsx`

**Interfaces:**
- Consumes: `@oriachad/shared` (`DevTodoListResponse`, `DevTodoDetailView`, `DevTodoCreateRequest`, `DevTodoUpdateInput`, `DevTodoTransitionInput`, `DevTodoSpawnBugRequest`, `DevTodoListQueryInput`, `DEV_TODO_STATUSES`), `@/lib/api` (`apiFetch`).
- Produces:
  - `devTodosService`: `{ list, getById, create, update, transition, spawnBug, remove }`
  - `DevTodosProvider` & `useDevTodos()` returning `{ items, total, countsByStatus, loading, error, filters, setFilters, loadList, loadBoard, createTodo, updateTodo, transitionTodo, spawnBug, deleteTodo }`.

- [ ] **Step 1: Write failing tests in `apps/web/src/context/dev-todos-context.test.tsx`**

Test cases (mocking `devTodosService`):
1. `useDevTodos()` throws outside `<DevTodosProvider>`.
2. `loadBoard()` calls `devTodosService.list` in parallel for each status in `DEV_TODO_STATUSES` with `limit: 50`, merges items without duplicates, and updates `countsByStatus`.
3. `transitionTodo(id, input)` calls `devTodosService.transition` and refreshes the active view (`loadBoard` or `loadList`), surfacing errors on failure.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- src/context/dev-todos-context.test.tsx`
Expected: FAIL because `dev-todos.service.ts` and `dev-todos-context.tsx` do not exist.

- [ ] **Step 3: Implement `dev-todos.service.ts` and `dev-todos-context.tsx`**

- `dev-todos.service.ts`: build query string cleanly, normalize array responses (`Array.isArray(res.items) ? res.items : []`), no React imports.
- `dev-todos-context.tsx`: server state only (`items`, `total`, `countsByStatus`, `loading`, `error`, `filters`); track active mode (`'list' | 'board'`) via ref or parameter so mutations refresh the right fetch strategy; handle `error` via `err instanceof Error ? err.message : 'تعذر تحميل بيانات التطوير'`.

- [ ] **Step 4: Run context tests and web typecheck**

Run: `pnpm --filter @oriachad/web test -- src/context/dev-todos-context.test.tsx && pnpm --filter @oriachad/web typecheck`
Expected: Tests PASS and `typecheck` exits 0.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/services/dev-todos.service.ts apps/web/src/context/dev-todos-context.tsx apps/web/src/context/dev-todos-context.test.tsx
git commit -m "feat(web): add devTodosService and DevTodosProvider context"
```

---

### Task 6: Frontend Admin Page, Stage Board, Table & Modals (`apps/web/src/app/(admin)/admin/dev-todos`)

**Files:**
- Create: `apps/web/src/app/(admin)/admin/dev-todos/_components/dev-todo-stages.ts`
- Create: `apps/web/src/app/(admin)/admin/dev-todos/_components/DevTodosBoard.tsx`
- Create: `apps/web/src/app/(admin)/admin/dev-todos/_components/DevTodosTable.tsx`
- Create: `apps/web/src/app/(admin)/admin/dev-todos/_components/DevTodoFormModal.tsx`
- Create: `apps/web/src/app/(admin)/admin/dev-todos/_components/SpawnBugModal.tsx`
- Create: `apps/web/src/app/(admin)/admin/dev-todos/_components/DevTodoDetailDrawer.tsx`
- Create: `apps/web/src/app/(admin)/admin/dev-todos/page.tsx`
- Create: `apps/web/src/app/(admin)/admin/dev-todos/page.test.tsx`

**Interfaces:**
- Consumes: `DevTodosProvider` / `useDevTodos`, `devTodosService.getById` (inside `DevTodoDetailDrawer` when opened), `@oriachad/shared` (`DEV_TODO_TRANSITIONS`, `DevTodoSummaryView`, `DevTodoDetailView`, etc.).
- Produces: `/admin/dev-todos` page matching `ADMIN_MENU` `href`.

- [ ] **Step 1: Write failing component tests in `apps/web/src/app/(admin)/admin/dev-todos/page.test.tsx`**

Test cases (mocking `devTodosService`):
1. Renders loading state, then renders the 5 Arabic stage columns (`مسودة`, `مُبلّغ عنه`, `قيد المعالجة`, `قيد التطوير`, `منشور`) with items in their respective columns and empty-column indicators.
2. Clicking a todo opens `DevTodoDetailDrawer`, fetches `getById(id)`, displays linked child bugs and timeline, and allows opening `SpawnBugModal` to create a linked bug.
3. Switching between `board` and `list` view toggles between `DevTodosBoard` and `DevTodosTable`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @oriachad/web test -- src/app/(admin)/admin/dev-todos/page.test.tsx`
Expected: FAIL because page and components do not exist.

- [ ] **Step 3: Implement `_components/*` and `page.tsx`**

- `dev-todo-stages.ts`: config array/map for the 5 statuses, 2 types (`feature` -> `ميزة`, `bug` -> `خطأ`), and 4 priorities (zero `if/else` chains).
- `DevTodosBoard.tsx` & `DevTodosTable.tsx`: pure presentational views taking `items`, `countsByStatus`, `onSelect`, `onQuickTransition`; RTL logical properties only (`ps`/`pe`/`ms`/`me`/`text-start`), real `<button>` elements for interactive cards/rows.
- `DevTodoFormModal.tsx` & `SpawnBugModal.tsx`: self-contained modals (`open`, `onClose`, target record, `onSuccess`) holding their own form state and submit loading/error flags.
- `DevTodoDetailDrawer.tsx`: self-contained drawer (`open`, `todoId`, `onClose`, `onChanged`) that fetches `devTodosService.getById(todoId)` when opened, renders stage stepper + legal transition buttons from `DEV_TODO_TRANSITIONS[detail.status]`, parent link, child bugs list, event timeline, and "إنشاء خطأ (Bug)" button (disabled/hidden for `draft`).
- `page.tsx`: thin orchestrator wrapping `DevTodosProvider` with filter bar, view toggle, and local modal/drawer open states.

- [ ] **Step 4: Run web tests, lint, and typecheck**

Run: `pnpm --filter @oriachad/web test -- src/app/(admin)/admin/dev-todos/page.test.tsx && pnpm --filter @oriachad/web lint && pnpm --filter @oriachad/web typecheck`
Expected: Tests PASS, lint and typecheck exit 0.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/\(admin\)/admin/dev-todos/
git commit -m "feat(web): add admin dev-todos board, table, detail drawer, and bug-spawning UI"
```

---

## Final Verification

Run across the full monorepo before finishing:
```bash
pnpm lint && pnpm typecheck && pnpm test
```
Expected: All packages (`@oriachad/shared`, `@oriachad/api`, `@oriachad/web`) pass lint, typecheck, and tests with zero errors.
