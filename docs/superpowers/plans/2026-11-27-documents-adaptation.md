# Documents Adaptation & Documents Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adapt all remaining printable documents from the old Oriachad app into `newversion` (6 domain print pages, 9 statistics endpoints + print pages, and a unified `/documents` Documents Center) using `EditableDocument` and `@oriachad/shared` contracts.

**Architecture:**
- `@oriachad/shared` defines the statistics response types (`packages/shared/src/schemas/statistics.ts`) and activates `documents: '/documents'` in `packages/shared/src/menu.ts`.
- `apps/api/src/statistics/` adds `StatisticsModule` (`StatisticsController` -> `StatisticsService` -> `StatisticsRepository`) with `@AdviserScoped()` + `@Scope()` tenant & school-year isolation, reading existing `students`, `student_years`, `classes`, `professors`, `professor_years`, `professor_assignments`, `interviews`, and `follow_ups` tables.
- `apps/web` adds `statistics.service.ts`, 6 domain print pages (`/program/year/print`, `/casework/cards/print`, `/casework/cards/[id]/print`, `/program/tasks/[id]/print`, `/casework/interviews/print`, `/casework/follow-ups/print`), 9 statistics print pages (`/documents/statistics/[slug]`), `/documents` hub page, and print buttons on the source pages.

**Tech Stack:** TypeScript, Zod, NestJS 10, Drizzle ORM, Next.js 15 App Router, React 19, Tailwind CSS, Vitest / Jest.

**Spec:** [`docs/superpowers/specs/2026-11-27-documents-adaptation-design.md`](../specs/2026-11-27-documents-adaptation-design.md)

## Global Constraints
- Rebuild `@oriachad/shared` (`pnpm --filter @oriachad/shared build`) before typechecking or testing `apps/api` or `apps/web`.
- Never import `apiFetch` outside `apps/web/src/services/**` and `apps/web/src/lib/**`.
- Never import `drizzle-orm` or `../db` inside `*.controller.ts`.
- Every tenant query in `apps/api` must use `@AdviserScoped()`, `@Scope() scope: OwnerScope`, and filter by `scope.adviserId` / `scope.schoolYearId`.
- Never include `confidentialNotes` in any printable output or DTO.
- No `any`, no `@ts-ignore`, no `@ts-expect-error`, no `eslint-disable`.
- All new UI must be Arabic-first, RTL-safe (logical properties `text-start`, `ps`/`pe`), and handle loading, empty, and error states.

## Review Focus
- Cross-tenant isolation: Adviser B calling `/statistics/*` must never see Adviser A's students, classes, professors, interviews, or follow-ups.
- Missing/empty school year or zero records: every statistics endpoint and print page must render a clean empty state, never crash on division by zero or `undefined`.
- `EditableDocument` integration: all `.no-print` toolbars/buttons must stay outside the printed output, and `profileService.printHeader(yearId)` failures must surface an error message.
- `confidentialNotes` leakage: `/casework/interviews/print` must never render or fetch `confidentialNotes`.
- `menuFor()` in `@oriachad/shared`: `documents` must resolve to `/documents` with `available: true` for all `SchoolType` adviser menus.

---

### Task 1: Shared Statistics Contracts & Menu Activation (`@oriachad/shared`)

**Files:**
- Create: `packages/shared/src/schemas/statistics.ts`
- Modify: `packages/shared/src/index.ts`
- Modify: `packages/shared/src/menu.ts`
- Test: `packages/shared/src/menu.test.ts`

**Interfaces:**
- Produces: `GeneralStatisticsView`, `StudentsMainStatsView`, `StudentStatItem`, `StudentStatListView`, `ProfessorsMainStatsView`, `ProfessorStatItem`, `ProfessorStatListView`, `StatisticsSlug`, `STATISTICS_SLUGS`.

- [ ] **Step 1: Update `packages/shared/src/menu.test.ts` to assert `documents` is available at `/documents`**
- [ ] **Step 2: Run `pnpm --filter @oriachad/shared test` to verify it fails**
- [ ] **Step 3: Create `packages/shared/src/schemas/statistics.ts` with all 9 statistics DTO types & `STATISTICS_SLUGS` metadata, export it from `packages/shared/src/index.ts`, and add `documents: '/documents'` to `ROUTES[UserRole.ADVISER]` in `packages/shared/src/menu.ts`**
- [ ] **Step 4: Run `pnpm --filter @oriachad/shared build && pnpm --filter @oriachad/shared typecheck && pnpm --filter @oriachad/shared lint && pnpm --filter @oriachad/shared test`**

---

### Task 2: Backend `StatisticsModule` (`apps/api`)

**Files:**
- Create: `apps/api/src/statistics/statistics.repository.ts`
- Create: `apps/api/src/statistics/statistics.service.ts`
- Create: `apps/api/src/statistics/statistics.controller.ts`
- Create: `apps/api/src/statistics/statistics.module.ts`
- Modify: `apps/api/src/app.module.ts`
- Test: `apps/api/test/statistics.e2e.test.ts`

**Interfaces:**
- Consumes: `GeneralStatisticsView`, `StudentsMainStatsView`, `StudentStatListView`, `ProfessorsMainStatsView`, `ProfessorStatListView` from `@oriachad/shared`.
- Produces HTTP endpoints (all `@AdviserScoped()`):
  - `GET /statistics/general`
  - `GET /statistics/students/mains`
  - `GET /statistics/students/breaks`
  - `GET /statistics/students/diseases`
  - `GET /statistics/students/needs`
  - `GET /statistics/students/orphans`
  - `GET /statistics/professors/mains`
  - `GET /statistics/professors/breaks`
  - `GET /statistics/professors/coordinators`

- [ ] **Step 1: Write `apps/api/test/statistics.e2e.test.ts` covering all 9 endpoints, empty year, seeded student/professor counts, and cross-adviser tenant isolation**
- [ ] **Step 2: Run `pnpm --filter @oriachad/api test -- statistics.e2e.test.ts` to verify it fails**
- [ ] **Step 3: Implement `StatisticsRepository` (owner-scoped Drizzle queries), `StatisticsService`, `StatisticsController`, `StatisticsModule`, and register in `AppModule`**
- [ ] **Step 4: Run `pnpm --filter @oriachad/api typecheck && pnpm --filter @oriachad/api lint && pnpm --filter @oriachad/api test -- statistics.e2e.test.ts`**

---

### Task 3: Frontend `statisticsService` & Statistics Print Pages (`apps/web`)

**Files:**
- Create: `apps/web/src/services/statistics.service.ts`
- Create: `apps/web/src/app/(app)/documents/statistics/[slug]/page.tsx`
- Test: `apps/web/src/app/(app)/documents/statistics/[slug]/statistics-print.test.tsx`

**Interfaces:**
- Consumes: `statisticsService` methods + `profileService.printHeader(yearId)` + `EditableDocument` / `DocumentBlock`.

- [ ] **Step 1: Write `statistics-print.test.tsx` testing rendering of `general`, `students-orphans`, `professors-coordinators`, and unknown-slug error state**
- [ ] **Step 2: Run test to verify failure**
- [ ] **Step 3: Implement `statisticsService` and `/documents/statistics/[slug]/page.tsx` rendering all 9 statistics layouts inside `EditableDocument`**
- [ ] **Step 4: Run `pnpm --filter @oriachad/web test -- statistics-print.test.tsx`**

---

### Task 4: Domain Print Pages — Year Program, Technical Cards, Task Report (`apps/web`)

**Files:**
- Create: `apps/web/src/app/(app)/program/year/print/page.tsx`
- Create: `apps/web/src/app/(app)/casework/cards/print/page.tsx`
- Create: `apps/web/src/app/(app)/casework/cards/[id]/print/page.tsx`
- Create: `apps/web/src/app/(app)/program/tasks/[id]/print/page.tsx`
- Test: `apps/web/src/app/(app)/program/year/print/year-print.test.tsx`

- [ ] **Step 1: Write tests for Year Program print page and Single Technical Card print rendering**
- [ ] **Step 2: Implement `/program/year/print`, `/casework/cards/print`, `/casework/cards/[id]/print`, and `/program/tasks/[id]/print` using `EditableDocument` & `DocumentBlock`**
- [ ] **Step 3: Run tests to verify pass**

---

### Task 5: Domain Print Pages — Interviews & Follow-ups Reports (`apps/web`)

**Files:**
- Create: `apps/web/src/app/(app)/casework/interviews/print/page.tsx`
- Create: `apps/web/src/app/(app)/casework/follow-ups/print/page.tsx`
- Test: `apps/web/src/app/(app)/casework/interviews/print/interviews-print.test.tsx`

- [ ] **Step 1: Write test verifying `/casework/interviews/print` renders interview rows & counts and never renders `confidentialNotes`**
- [ ] **Step 2: Implement `/casework/interviews/print` and `/casework/follow-ups/print` using `EditableDocument` & `DocumentBlock`**
- [ ] **Step 3: Run tests to verify pass**

---

### Task 6: Documents Center (`/documents`) & Source-Page Print Buttons (`apps/web`)

**Files:**
- Create: `apps/web/src/app/(app)/documents/page.tsx`
- Test: `apps/web/src/app/(app)/documents/documents.test.tsx`
- Modify: `apps/web/src/app/(app)/program/year/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/cards/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/cards/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/program/tasks/[id]/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/interviews/page.tsx`
- Modify: `apps/web/src/app/(app)/casework/follow-ups/page.tsx`

- [ ] **Step 1: Write `documents.test.tsx` verifying all 3 categories (Programs & Cards, Reports, Statistics) render with launch links**
- [ ] **Step 2: Implement `/documents/page.tsx` and add print `<Link>` buttons on the 6 source pages**
- [ ] **Step 3: Run full Definition of Done checks across `@oriachad/shared`, `@oriachad/api`, and `@oriachad/web`**
