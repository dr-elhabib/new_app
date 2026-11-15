# Implementation Plan: Admin Enable Edit on Previous Year Data for Users

Allow administrators to grant advisers permission to edit data (students, classes, imports, etc.) in previous school years, instead of past years being permanently read-only.

## User Story
As an administrator, I want to toggle a "can edit past years" permission on any active member/adviser from the Admin Members page, so that the adviser can update or correct historical data (such as classes, students, and casework) in past school years when authorized.

## Proposed Changes

### 1. Database Schema & Migration
- File: `apps/api/src/db/schema/core.ts`
  - Add `canEditPastYears: boolean('can_edit_past_years').notNull().default(false)` to `users` table.
- Create migration: `apps/api/src/db/migrations/0028_add_can_edit_past_years.sql`
  - `ALTER TABLE "users" ADD COLUMN "can_edit_past_years" boolean DEFAULT false NOT NULL;`

### 2. Shared Types & Schema
- File: `packages/shared/src/types.ts`
  - Add `canEditPastYears?: boolean` to `AuthPrincipal` and `PublicUser`.
- File: `packages/shared/src/schemas/admin.ts`
  - Add `canEditPastYears: boolean` to `MemberRow`.
  - Add `setPastYearEditSchema` with `z.object({ enabled: z.boolean() })`.

### 3. Backend: Auth Guard, Scope & Session
- File: `apps/api/src/access/auth.guard.ts`
  - Populate `principal.canEditPastYears = user.canEditPastYears`.
  - In `scoped` checks: bypass `YEAR_READ_ONLY` when `user.canEditPastYears === true`.
  - In `req.scope`: set `readOnly: user.canEditPastYears ? false : readOnly`.
- File: `apps/api/src/auth/auth.service.ts`
  - Include `canEditPastYears: u.canEditPastYears ?? false` in `toPublicUser`.

### 4. Backend: Admin Members Controller & Service
- File: `apps/api/src/admin/members.service.ts`
  - Select `users.canEditPastYears` in `list()` and map to `MemberRow`.
  - Implement `setPastYearEdit(actorUserId, targetUserId, enabled)`.
  - Record audit log entry (`MEMBER_PAST_YEAR_EDIT_ENABLED` / `MEMBER_PAST_YEAR_EDIT_DISABLED`).
- File: `apps/api/src/admin/members.controller.ts`
  - Add endpoint `@Post(':id/past-year-edit')` with `SetPastYearEditInput`.

### 5. Frontend: AppShell & Banner
- File: `apps/web/src/components/shell/AppShell.tsx`
  - Compute `isPastYear = selectedYear !== null && selectedYear !== session.currentYearId;`
  - Compute `canEditPastYears = Boolean(session.user?.canEditPastYears);`
  - Set `readOnly = isPastYear && !canEditPastYears;`
  - When `isPastYear && canEditPastYears`: show blue info banner: "سنة سابقة — التعديل مفعّل بترخيص من الإدارة".

### 6. Frontend: Admin Members Page
- File: `apps/web/src/app/(app)/admin/members/page.tsx`
  - Add "تعديل السنوات السابقة" column or action for active members.
  - Call `/admin/members/:id/past-year-edit` to toggle state and refresh member list.

### 7. Verification & Tests
- File: `apps/api/test/past-year-writes.e2e.test.ts`
  - Add test proving an adviser with `canEditPastYears = true` can create/edit classes and data in past years.
- File: `apps/api/test/admin-members.e2e.test.ts`
  - Add test for `@Post('/api/admin/members/:id/past-year-edit')`.
