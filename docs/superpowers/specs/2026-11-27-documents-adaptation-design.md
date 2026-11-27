# Documents Adaptation & Documents Center — Design

Date: 2026-11-27
Status: Proposed (awaiting approval)
Size: Project (spans `packages/shared`, `apps/api`, `apps/web`)

## Intent & Why

Advisers in Algerian schools must print and submit official paperwork throughout the school year: yearly/weekly programs, technical cards, task/interview/follow-up reports, and student/professor statistics. The old Oriachad app generated these via `@react-pdf/renderer` and scattered `/pdf/*` routes.

`newversion` already has an edit-before-print engine (`EditableDocument`, `DocumentBlock`, `PrintLayout`, `print.css`, and `profileService.printHeader(yearId)`), but only two documents are wired today (`/program/week/print` and `/planning/journal/print/[report]`), and the sidebar item `الوثائق` (`/documents`) currently points to `/soon`.

This project adapts all remaining documents whose underlying data exists in `newversion` — 6 domain documents, 9 statistics documents (backed by a new `StatisticsModule`), and a unified **Documents Center** (`/documents`).

## Goals

- **Unified Documents Center (`/documents`)**: Activate the `الوثائق` menu item in `packages/shared/src/menu.ts` for advisers. List all printable documents grouped by category (Programs & Cards, Reports & Notebooks, Statistics) with quick filters/parameters (e.g. task/card/report type) and direct launch links.
- **6 Domain Print Pages** using `EditableDocument` + `DocumentBlock` + `profileService.printHeader(yearId)`:
  1. **Year Program** (`/program/year/print`) — full yearly program table (title, category, classes, planned start/end, status, progress).
  2. **All Technical Cards** (`/casework/cards/print`) — summary table + per-card breakdown of active adviser cards.
  3. **Single Technical Card** (`/casework/cards/[id]/print`) — full card sheet (title, category, time type, audiences, objectives, human tools, material tools, official texts, diagnoses, steps, feedback).
  4. **Task Execution Report** (`/program/tasks/[id]/print`) — task metadata, status/dates, step-by-step completion table, and adviser feedback.
  5. **Interviews Report** (`/casework/interviews/print`) — summary counts + interviews table (number, kind, student/group, date, status, outcome; **never** confidential notes).
  6. **Follow-ups Report** (`/casework/follow-ups/print`) — summary counts + follow-ups table (number, kind, student/group, diagnosis, status, opened/closed/last activity dates).
- **9 Statistics Documents** (`/documents/statistics/[slug]`) backed by a new `StatisticsModule` in `apps/api` and typed contracts in `@oriachad/shared`:
  1. `general` — Establishment general statistics (classes, students by gender/status, professors, interviews/follow-ups summary).
  2. `students-mains` — Student distribution by level/class and gender.
  3. `students-breaks` — Students with break slots (`breakSlots` non-empty).
  4. `students-diseases` — Students with chronic diseases (`hasChronicDisease = true`).
  5. `students-needs` — Students with special needs (`specialNeeds` non-empty or `isNeedy = true`).
  6. `students-orphans` — Orphan students (`isOrphan = true` or `isFatherOrphan = true` or `isMotherOrphan = true`).
  7. `professors-mains` — Active professors by subject, assignments, and contact info.
  8. `professors-breaks` — Professors with free/break slots (`freeSlots` non-empty).
  9. `professors-coordinators` — Coordinator professors (`isCoordinator = true`) and their subjects/classes.
- **Source-page print buttons**: Add "طباعة" links/buttons on `/program/year`, `/casework/cards`, `/casework/cards/[id]`, `/program/tasks/[id]`, `/casework/interviews`, and `/casework/follow-ups` pointing to their print pages.

## Non-goals

- Server-side binary PDF generation or a stored document archive.
- Excel/XLSX export (browser print / Save-as-PDF is the output).
- Guidance/Registration & Script Reports (`ReviewCards`, `UniversityRegistration`, `VocationalRegistration`, `TCO001`–`TCO014`, `TCE003`–`TCE004`) whose underlying features are not yet in `newversion`.
- Persisting inline `contentEditable` edits back to the database.
- Charts or year-over-year comparison in statistics (tabular official documents first).

## Anti-goals

- Returning confidential interview notes (`confidentialNotes`) in any printable report.
- Duplicating server types in `apps/web` instead of defining them in `@oriachad/shared`.
- Importing `apiFetch` outside `apps/web/src/services/**` or `drizzle-orm` inside `*.controller.ts`.
- Breaking Arabic/RTL layout or leaking `.no-print` toolbars into printed output.

## Constraints

- Must follow `AGENTS.md`, `clean-code-frontend`, and `clean-code-backend` (tenant/adviser + `schoolYearId` scoping on all statistics queries).
- `packages/shared` must be rebuilt (`pnpm --filter @oriachad/shared build`) before typechecking/testing `api` or `web`.
- Zero new npm dependencies; reuse `EditableDocument`, `DocumentBlock`, `PrintHeader`, and `dashboard-format` helpers.
- No database migrations: all statistics queries read existing `students`, `student_years`, `classes`, `professors`, `professor_years`, `professor_assignments`, `interviews`, and `follow_ups` tables.

## Approaches Considered

- **Approach A — Native `EditableDocument` print pages + `StatisticsModule` (Chosen).** Every document is an App Router page wrapped in `EditableDocument` + `DocumentBlock` with `profileService.printHeader(yearId)`. Domain documents reuse existing services; statistics documents read from a new `StatisticsModule` with shared `@oriachad/shared` types. Consistent with existing print pages, preserves inline editing and Arabic/RTL rendering, zero new dependencies.
- **Approach B — Server-side PDF generation (Chromium / PDF library).** Produces downloadable binary PDFs, but adds heavy Docker/runtime overhead or Arabic shaping bugs, and discards the `EditableDocument` workflow.
- **Approach C — Port old `@react-pdf/renderer` components.** Mirrors old frontend code, but reintroduces RTL/font-shaping issues and cannot use `EditableDocument`.

## Architecture & Key Decisions

1. **Shared Contract (`packages/shared/src/schemas/statistics.ts` & `src/menu.ts`)**:
   - Define Zod/TS response types for all 9 statistics endpoints (`GeneralStatisticsView`, `StudentsMainStatsView`, `StudentStatListView`, `ProfessorsMainStatsView`, `ProfessorStatListView`, etc.).
   - Enable `documents: '/documents'` in `ROUTES[UserRole.ADVISER]` in `menu.ts`.
2. **Backend (`apps/api/src/statistics/`)**:
   - `StatisticsController` (`@Controller('statistics')`, guarded by `JwtAuthGuard` + `RolesGuard` for `ADVISER`, scoped by `req.user.id` and `req.schoolYearId`).
   - `StatisticsService` + `StatisticsRepository` performing read-only Drizzle queries for the 9 endpoints.
3. **Frontend (`apps/web`)**:
   - `services/statistics.service.ts` calling the 9 `/statistics/*` endpoints.
   - Print pages under `/program/year/print`, `/casework/cards/print`, `/casework/cards/[id]/print`, `/program/tasks/[id]/print`, `/casework/interviews/print`, `/casework/follow-ups/print`, and `/documents/statistics/[slug]`.
   - `/documents` page listing all available documents (including the 2 existing ones: Weekly Program and Journal Reports) organized into 3 sections with direct links and parameter selectors where needed (e.g. week number, journal period/type, specific technical card/task).

## Left to the Builder

- Exact table column widths, Arabic labels, and `DocumentBlock` grouping per document.
- Exact UI layout of `/documents` (cards/grid matching `newversion`'s design system).
- Unit/integration tests for `StatisticsService` / `StatisticsController` (e2e) and component tests for the new print pages and `/documents`.
