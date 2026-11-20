# Backend Filtering, Searching, and Sorting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ensure all list pages perform search, filtering, and sorting purely on the backend (NestJS + Drizzle SQL / database queries), with the frontend passing query parameters and displaying server responses without in-memory re-filtering or re-sorting.

---

### Proposed Changes & File Map

#### 1. Core Student & Academic Lists
- **Students**:
  - `apps/api/src/students/students.controller.ts` & `students.service.ts`: accept `sortBy`, `sortOrder` (`'asc' | 'desc'`), apply dynamic `orderBy` (columns: `fullName`, `birthDate`, `classCode`, `status`).
  - `apps/web/src/app/(app)/students/page.tsx`: connect `onSort` in `OdooListView` to `sortBy` and `sortOrder` states, passed to `/students?...`.
- **Classes**:
  - `apps/api/src/students/classes.controller.ts` & `classes.service.ts`: accept `sortBy`, `sortOrder` (`code`, `level`, `headcount`, `boys`, `girls`, `repeaters`).
  - `apps/web/src/app/(app)/classes/page.tsx`: pass `sortBy` & `sortOrder` to `/classes?...`, remove frontend `.sort()`.
- **Professors**:
  - `apps/api/src/professors/professors.controller.ts` & `professors.service.ts`: accept `sortBy`, `sortOrder` (`fullName`, `subjectCode`, `active`), apply in query.
  - `apps/web/src/app/(app)/professors/page.tsx`: connect `onSort` and query params.
- **Cards** (User Technical Cards):
  - `apps/api/src/cards/cards.controller.ts` & `technical-cards.service.ts`: accept `sortBy`, `sortOrder`, `category`, `q`, `origin`.
  - `apps/web/src/app/(app)/cards/page.tsx`: pass `q`, `category`, `sortBy`, `sortOrder` to `/cards?...`, remove frontend sort.
- **Journal**:
  - `apps/api/src/journal/journal.controller.ts` & `journal.service.ts`: accept `q`, `type`, `sortBy`, `sortOrder`.
  - `apps/web/src/app/(app)/journal/page.tsx`: pass query params, remove frontend `.filter()` and `.sort()`.

#### 2. Casework Lists
- **Interviews**:
  - `apps/api/src/casework/interviews.controller.ts` & `interviews.service.ts`: accept `sortBy`, `sortOrder` (`date`, `number`, `studentName`, `status`).
  - `apps/web/src/app/(app)/casework/interviews/page.tsx`: wire `onSort` and server queries.
- **Follow-ups**:
  - `apps/api/src/casework/follow-ups.controller.ts` & `follow-ups.service.ts`: accept `sortBy`, `sortOrder` (`openedOn`, `titleAr`, `studentName`, `status`, `lastActivityOn`).
  - `apps/web/src/app/(app)/casework/follow-ups/page.tsx`: wire `onSort` and server queries.
- **Guidance Groups**:
  - `apps/api/src/casework/groups.controller.ts` & `groups.service.ts`: accept `sortBy`, `sortOrder` (`nameAr`, `source`, `createdAt`).
  - `apps/web/src/app/(app)/casework/groups/page.tsx`: wire `onSort` and server queries.
- **Casework Catalogue**:
  - `apps/web/src/app/(app)/casework/catalogue/page.tsx`: verify server querying `/admin/diagnoses` (or `/casework/diagnoses`).

#### 3. Admin Lists
- **Members**:
  - `apps/api/src/admin/members.controller.ts` & `members.service.ts`: accept `sortBy`, `sortOrder`, `q`, `wilaya`, `status`.
  - `apps/web/src/app/(app)/admin/members/page.tsx`: wire `onSort`.
- **School Years**:
  - `apps/api/src/admin/school-years.controller.ts` & `school-years.service.ts`: accept `sortBy`, `sortOrder`, `q`, `status`.
  - `apps/web/src/app/(app)/admin/school-years/page.tsx`: wire `onSort`.
- **Reference Cards**:
  - `apps/api/src/admin/reference-cards.controller.ts` & `reference-cards.service.ts`: accept `sortBy`, `sortOrder`, `q`, `audience`, `category`.
  - `apps/web/src/app/(app)/admin/cards/page.tsx`: wire `onSort`.
- **Diagnoses**:
  - `apps/api/src/admin/diagnoses.controller.ts` & `diagnoses.service.ts`: accept `sortBy`, `sortOrder`, `q`, `category`.
  - `apps/web/src/app/(app)/admin/diagnoses/page.tsx`: wire `onSort` and remove client sort.
- **Help Articles**:
  - `apps/api/src/help/help.controller.ts` & `help.service.ts`: accept `sortBy`, `sortOrder`, `q`, `type`.
  - `apps/web/src/app/(app)/admin/help/page.tsx`: wire `onSort`.

---

### Tasks

- [x] **Task 1: Core Academic & Students Backend Sorting & Filtering**
  - [x] Add `sortBy` & `sortOrder` query handling to `students.controller.ts` & `students.service.ts`.
  - [x] Wire `onSort` and backend query params in `students/page.tsx`.
  - [x] Add `sortBy` & `sortOrder` query handling to `classes.controller.ts` & `classes.service.ts`.
  - [x] Wire `onSort` and backend query params in `classes/page.tsx`, removing frontend `.sort()`.
  - [x] Add `sortBy` & `sortOrder` query handling to `professors.controller.ts` & `professors.service.ts`.
  - [x] Wire `onSort` and backend query params in `professors/page.tsx`.
  - [x] Run vitest on academic pages (`students`, `classes`, `professors`).

- [x] **Task 2: Cards & Journal Backend Sorting & Filtering**
  - [x] Add `sortBy`, `sortOrder`, and `category` handling to `cards.controller.ts` & `technical-cards.service.ts`.
  - [x] Wire `onSort` and query params in `cards/page.tsx`, removing frontend `.filter()` and `.sort()`.
  - [x] Add `sortBy`, `sortOrder`, `type`, `q` handling to `journal.controller.ts` & `journal.service.ts`.
  - [x] Wire `onSort` and query params in `journal/page.tsx`, removing frontend `.sort()`.
  - [x] Run vitest on `cards` and `journal` tests.

- [x] **Task 3: Casework Lists Backend Sorting & Filtering**
  - [x] Add `sortBy` & `sortOrder` query handling in `interviews.controller.ts` & `interviews.service.ts`.
  - [x] Wire `onSort` in `casework/interviews/page.tsx`.
  - [x] Add `sortBy` & `sortOrder` query handling in `follow-ups.controller.ts` & `follow-ups.service.ts`.
  - [x] Wire `onSort` in `casework/follow-ups/page.tsx`.
  - [x] Add `sortBy` & `sortOrder` query handling in `groups.controller.ts` & `groups.service.ts`.
  - [x] Wire `onSort` in `casework/groups/page.tsx`.
  - [x] Run vitest on casework tests.

- [x] **Task 4: Admin Lists Backend Sorting & Filtering**
  - [x] Update `admin/members` controller & service for `sortBy` / `sortOrder` and wire `onSort` in page.
  - [x] Update `admin/school-years` controller & service for `sortBy` / `sortOrder` and wire `onSort` in page.
  - [x] Update `admin/cards` controller & service for `sortBy` / `sortOrder` and wire `onSort` in page.
  - [x] Update `admin/diagnoses` controller & service for `sortBy` / `sortOrder` and wire `onSort` in page, removing client-side `groupByCat` sort.
  - [x] Update `admin/help` controller & service for `sortBy` / `sortOrder` and wire `onSort` in page.
  - [x] Run vitest on admin tests.

- [x] **Task 5: Full Regression Testing & Guidelines Audit**
  - [x] Run full backend API tests: `pnpm --filter @oriachad/api test`
  - [x] Run full web tests: `pnpm --filter @oriachad/web test`
  - [x] Run web interface guidelines test: `pnpm --filter @oriachad/web test src/lib/web-interface-guidelines.test.ts`
