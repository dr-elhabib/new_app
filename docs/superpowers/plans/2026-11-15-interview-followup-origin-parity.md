# Interview & Follow-Up Origin-Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring the new project's interview and follow-up systems to feature parity with the origin project — adding the per-diagnosis support selection (supportStudents, supportCounselors, requiredProcedures, directionSheds) on each interview, the 3-step interview status flow (SCHEDULED → IN_PROGRESS → DONE), the end-interview-with-continuation-clone action, the parent interview chain, and follow-up group support.

**Architecture:** The `diagnosis-resources` branch already provides the four resource tables (`support_students`, `support_counselors`, `required_procedures`, `direction_sheds`) and their many-to-many links with `diagnoses`. This plan adds: (1) an `interview_select_supports` table that stores per-diagnosis-setting selections per interview (matching origin's `InterviewSelectSupports` entity), (2) an `IN_PROGRESS` interview status with a `doInterview` action, (3) an `endInterview` action with optional auto-clone, (4) a `parentId` self-reference on interviews, and (5) group-type follow-ups. All changes are backend-only (API + shared schemas); frontend pages will be updated in a separate plan.

**Tech Stack:** Drizzle ORM (PostgreSQL), Zod, NestJS, Vitest + Supertest

**Spec:** Comparison of origin `InterviewService.java` / `FollowUpService.java` entities with new project's `casework/` module.

## Global Constraints

- All shared types/schemas: `packages/shared/src/schemas/casework.ts`
- All DB schema: `apps/api/src/db/schema/casework.ts`
- New table `interview_select_supports`: `apps/api/src/db/schema/casework.ts`
- Origin's `ShedSetting` maps to new project's `diagnoses` (the diagnosis carries the supports list)
- `InterviewStatus` enum gains `IN_PROGRESS` between `SCHEDULED` and `DONE`
- Existing e2e tests must keep passing — the `IN_PROGRESS` state is additive
- Export everything through `apps/api/src/db/schema/index.ts` and `packages/shared/src/index.ts`
- Arabic status labels: `SCHEDULED` → مبرمجة, `IN_PROGRESS` → جارية, `DONE` → منجزة, `CANCELLED` → ملغاة

## Review Focus

1. **Offline submit with IN_PROGRESS**: An offline-queued interview that gets `submit()`-ed should create and conduct it in one shot (skip IN_PROGRESS). The submit flow must remain unchanged — it never uses the do/end cycle.
2. **End with continuation + follow-up link**: When `endInterview({openNewInterview: true})` is called on an interview linked to a follow-up, the cloned interview must inherit the `followUpId` and update the follow-up's `lastActivityOn`.
3. **Cancel from IN_PROGRESS**: An interview in `IN_PROGRESS` can be cancelled — the status flow is `IN_PROGRESS` → `CANCELLED`, not just `SCHEDULED` → `CANCELLED`.
4. **Group follow-up with timeline**: A group follow-up's timeline should list interviews conducted for the group, using `groupId` rather than `studentId`.
5. **Select supports idempotent save**: Calling `selectSupports` twice with the same data for the same interview+diagnosis should not create duplicate rows.

---

### Task 1: Add `IN_PROGRESS` to interview status enum and `parentId` to shared schemas

**Files:**
- Modify: `packages/shared/src/schemas/casework.ts` (extend `interviewStatusEnum`, add `interviewStartSchema`, `interviewEndSchema`, add `parentId` to `InterviewView`)
- Test: `packages/shared/src/schemas/casework.test.ts` (new file)

**Interfaces:**
- Produces: `interviewStatusEnum` now includes `'IN_PROGRESS'`; `interviewStartSchema = z.object({})` (empty — starting just sets the date); `interviewEndSchema = z.object({ openNewInterview: z.boolean().default(false) })`; `InterviewView.parentId: number | null`; `FollowUpCreateInput` gains optional `groupId` field.

- [ ] **Step 1: Write the failing test**

```ts
// packages/shared/src/schemas/casework.test.ts
import { describe, it, expect } from 'vitest';
import {
  interviewStatusEnum,
  interviewStartSchema,
  interviewEndSchema,
  followUpCreateSchema,
} from './casework';

describe('interview status enum', () => {
  it('includes IN_PROGRESS', () => {
    expect(interviewStatusEnum.options).toContain('IN_PROGRESS');
  });
});

describe('interviewStartSchema', () => {
  it('parses empty object', () => {
    expect(interviewStartSchema.parse({})).toBeDefined();
  });
});

describe('interviewEndSchema', () => {
  it('defaults openNewInterview to false', () => {
    expect(interviewEndSchema.parse({}).openNewInterview).toBe(false);
  });
  it('accepts openNewInterview: true', () => {
    expect(interviewEndSchema.parse({ openNewInterview: true }).openNewInterview).toBe(true);
  });
});

describe('followUpCreateSchema group support', () => {
  it('accepts groupId instead of studentId', () => {
    const result = followUpCreateSchema.parse({
      groupId: 5,
      titleAr: 'متابعة جماعية',
    });
    expect(result.groupId).toBe(5);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run src/schemas/casework.test.ts`
Expected: FAIL — `IN_PROGRESS` not in enum, schemas not exported

- [ ] **Step 3: Modify `packages/shared/src/schemas/casework.ts`**

Add `'IN_PROGRESS'` to `interviewStatusEnum`:
```ts
export const interviewStatusEnum = z.enum(['SCHEDULED', 'IN_PROGRESS', 'DONE', 'CANCELLED']);
```

Add schemas:
```ts
export const interviewStartSchema = z.object({});
export type InterviewStartInput = z.infer<typeof interviewStartSchema>;

export const interviewEndSchema = z.object({
  openNewInterview: z.boolean().default(false),
});
export type InterviewEndInput = z.infer<typeof interviewEndSchema>;
```

Add `parentId: number | null` to `InterviewView`.

Make `followUpCreateSchema.studentId` optional and add `groupId`:
```ts
export const followUpCreateSchema = z.object({
  studentId: z.number().int().positive().optional(),
  groupId: z.number().int().positive().optional(),
  titleAr: z.string().trim().min(1).max(255),
  fromInterviewId: z.number().int().positive().optional(),
}).refine(v => v.studentId || v.groupId, { path: ['studentId'], message: 'studentId or groupId required' });
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/shared && npx vitest run src/schemas/casework.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/schemas/casework.ts packages/shared/src/schemas/casework.test.ts
git commit -m "feat(shared): add IN_PROGRESS status, start/end schemas, parentId, and group follow-ups"
```

---

### Task 2: DB schema — `parentId` on interviews, `interview_select_supports` table, `groupId` on follow-ups

**Files:**
- Modify: `apps/api/src/db/schema/casework.ts` (add `parentId` column to `interviews`, create `interviewSelectSupports` table, add `groupId` to `followUps`)
- Modify: `apps/api/src/db/schema/index.ts` (export new table)

**Interfaces:**
- Consumes: `supportStudents`, `supportCounselors`, `requiredProcedures`, `directionSheds` from `diagnosis-resources.ts`
- Produces: `interviews.parentId` FK → `interviews.id`, `interviewSelectSupports` table (id, interviewId FK, diagnosisId FK, supportStudentIds jsonb int[], supportCounselorIds jsonb int[], requiredProcedureIds jsonb int[], directionShedIds jsonb int[], timestamps), `followUps.groupId` FK → `guidanceGroups.id`

- [ ] **Step 1: Add `parentId` to `interviews` table in `apps/api/src/db/schema/casework.ts`**

```ts
parentId: integer('parent_id').references((): AnyPgColumn => interviews.id, { onDelete: 'set null' }),
```

Add it to `interviewsRelations` as `one(interviews, ...)`.

- [ ] **Step 2: Create `interviewSelectSupports` table**

```ts
export const interviewSelectSupports = pgTable(
  'interview_select_supports',
  {
    id: serial('id').primaryKey(),
    interviewId: integer('interview_id')
      .notNull()
      .references(() => interviews.id, { onDelete: 'cascade' }),
    diagnosisId: integer('diagnosis_id')
      .notNull()
      .references(() => diagnoses.id, { onDelete: 'cascade' }),
    supportStudentIds: jsonb('support_student_ids').$type<number[]>().notNull().default([]),
    supportCounselorIds: jsonb('support_counselor_ids').$type<number[]>().notNull().default([]),
    requiredProcedureIds: jsonb('required_procedure_ids').$type<number[]>().notNull().default([]),
    directionShedIds: jsonb('direction_shed_ids').$type<number[]>().notNull().default([]),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('interview_select_supports_unique').on(t.interviewId, t.diagnosisId),
    index('interview_select_supports_interview_idx').on(t.interviewId),
  ],
);
```

Uses JSONB int arrays (rather than 4 more join tables) to store the selected resource IDs per diagnosis per interview. The unique index on `(interviewId, diagnosisId)` ensures one row per combination, matching origin's `findByIdInterviewAndIdShedSetting`.

- [ ] **Step 3: Add `groupId` to `followUps` table**

```ts
groupId: integer('group_id').references((): AnyPgColumn => guidanceGroups.id, { onDelete: 'set null' }),
```

- [ ] **Step 4: Export `interviewSelectSupports` from `apps/api/src/db/schema/index.ts`**

- [ ] **Step 5: Verify schema compiles**

Run: `cd apps/api && npx tsc --noEmit`
Expected: no errors

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/db/schema/casework.ts apps/api/src/db/schema/index.ts
git commit -m "feat(api): add parentId, interview_select_supports table, and group follow-ups schema"
```

---

### Task 3: Interview service — `doInterview` (start) and `endInterview` (with auto-clone)

**Files:**
- Modify: `apps/api/src/casework/interviews.service.ts` (add `start()` and `end()` methods)
- Modify: `apps/api/src/casework/interviews.controller.ts` (add `POST :id/start` and `POST :id/end` endpoints)
- Modify: `packages/shared/src/schemas/casework.ts` (export new schemas — already done in Task 1)
- Test: `apps/api/test/interviews.e2e.test.ts` (add new test cases)

**Interfaces:**
- Consumes: `interviewStartSchema`, `interviewEndSchema` from Task 1; `interviews` table with `parentId` from Task 2
- Produces: `InterviewsService.start(scope, id): InterviewView` — sets status to `IN_PROGRESS`, sets `conductedAt` to now; `InterviewsService.end(scope, id, input): { current: InterviewView, next?: InterviewView }` — sets status to `DONE`, optionally creates a cloned interview with `parentId` pointing to the current one. Controller routes: `POST /interviews/:id/start`, `POST /interviews/:id/end`.

- [ ] **Step 1: Write the failing test**

```ts
describe('Interview start/end flow', () => {
  it('start moves SCHEDULED → IN_PROGRESS and sets conductedAt', async () => {
    const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId });
    expect(created.body.status).toBe('SCHEDULED');

    const started = await agent.post(`/api/interviews/${created.body.id}/start`);
    expect(started.status).toBe(200);
    expect(started.body.status).toBe('IN_PROGRESS');
    expect(started.body.conductedAt).toBeTruthy();
  });

  it('start rejects already-done interview', async () => {
    // conduct an interview first
    const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId });
    await agent.post(`/api/interviews/${created.body.id}/conduct`).send({
      outcome: 'RESOLVED', tickedSupportKeys: [],
    });
    const res = await agent.post(`/api/interviews/${created.body.id}/start`);
    expect(res.status).toBe(409);
  });

  it('end moves IN_PROGRESS → DONE', async () => {
    const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId });
    await agent.post(`/api/interviews/${created.body.id}/start`);
    const ended = await agent.post(`/api/interviews/${created.body.id}/end`).send({ openNewInterview: false });
    expect(ended.status).toBe(200);
    expect(ended.body.current.status).toBe('DONE');
    expect(ended.body.next).toBeUndefined();
  });

  it('end with openNewInterview creates a cloned interview', async () => {
    const created = await agent.post('/api/interviews').send({
      kind: 'INDIVIDUAL', studentId, diagnosisId: diagId,
    });
    await agent.post(`/api/interviews/${created.body.id}/start`);
    const ended = await agent.post(`/api/interviews/${created.body.id}/end`).send({ openNewInterview: true });
    expect(ended.status).toBe(200);
    expect(ended.body.next).toBeDefined();
    expect(ended.body.next.parentId).toBe(created.body.id);
    expect(ended.body.next.studentId).toBe(studentId);
    expect(ended.body.next.diagnosisSnapshot.id).toBe(diagId);
    expect(ended.body.next.status).toBe('SCHEDULED');
  });

  it('end with openNewInterview inherits followUpId', async () => {
    const fu = await agent.post('/api/follow-ups').send({ studentId, titleAr: 'حالة' });
    const created = await agent.post(`/api/follow-ups/${fu.body.id}/interviews`);
    await agent.post(`/api/interviews/${created.body.id}/start`);
    const ended = await agent.post(`/api/interviews/${created.body.id}/end`).send({ openNewInterview: true });
    expect(ended.body.next.followUpId).toBe(fu.body.id);
  });

  it('cancel works from IN_PROGRESS', async () => {
    const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId });
    await agent.post(`/api/interviews/${created.body.id}/start`);
    const cancelled = await agent.post(`/api/interviews/${created.body.id}/cancel`);
    expect(cancelled.body.status).toBe('CANCELLED');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && npx vitest run test/interviews.e2e.test.ts`
Expected: FAIL — 404 on `/start` and `/end`

- [ ] **Step 3: Implement `InterviewsService.start(scope, id): InterviewView`**

Validate: interview exists, owned by scope, not archived, status is `SCHEDULED`. Set `status = 'IN_PROGRESS'`, `conductedAt = new Date()`. If status is not `SCHEDULED`, throw `CONFLICT`.

- [ ] **Step 4: Implement `InterviewsService.end(scope, id, input): { current: InterviewView; next?: InterviewView }`**

Validate: interview exists, owned by scope, not archived, status is `IN_PROGRESS`. Set `status = 'DONE'`. If `input.openNewInterview`, create a new interview with: same `adviserId`, `schoolYearId`, `kind`, `studentId`, `groupId`, `diagnosisSnapshot`, `followUpId`, `parentId` = current interview's id, status `SCHEDULED`. If the original has a `followUpId`, update that follow-up's `lastActivityOn`.

- [ ] **Step 5: Add routes to `InterviewsController`**

```ts
@Post(':id/start')
@HttpCode(HttpStatus.OK)
async start(@Scope() scope, @Param('id', ParseIntPipe) id): Promise<InterviewView> {
  return this.interviewsService.start(scope, id);
}

@Post(':id/end')
@HttpCode(HttpStatus.OK)
async end(
  @Scope() scope,
  @Param('id', ParseIntPipe) id,
  @Body(new ZodValidationPipe(interviewEndSchema)) body,
): Promise<{ current: InterviewView; next?: InterviewView }> {
  return this.interviewsService.end(scope, id, body);
}
```

- [ ] **Step 6: Update `toInterviewView` to include `parentId`**

- [ ] **Step 7: Run test to verify it passes**

Run: `cd apps/api && npx vitest run test/interviews.e2e.test.ts`
Expected: PASS (new tests + existing tests)

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/casework/interviews.service.ts apps/api/src/casework/interviews.controller.ts apps/api/test/interviews.e2e.test.ts
git commit -m "feat(api): add doInterview (start) and endInterview (end with auto-clone) actions"
```

---

### Task 4: Interview support selection — `selectSupports` and `getSelectSupports` endpoints

**Files:**
- Modify: `apps/api/src/casework/interviews.service.ts` (add `selectSupports()` and `getSelectSupports()`)
- Modify: `apps/api/src/casework/interviews.controller.ts` (add routes)
- Modify: `packages/shared/src/schemas/casework.ts` (add `selectSupportsSchema`, `SelectSupportsDto`)
- Test: `apps/api/test/interviews.e2e.test.ts` (add test cases)

**Interfaces:**
- Consumes: `interviewSelectSupports` table from Task 2
- Produces: `selectSupportsSchema = z.object({ diagnosisId: z.number().int().positive(), supportStudentIds: z.array(z.number().int()).default([]), supportCounselorIds: z.array(z.number().int()).default([]), requiredProcedureIds: z.array(z.number().int()).default([]), directionShedIds: z.array(z.number().int()).default([]) })`; `POST /interviews/:id/select-supports`; `GET /interviews/:id/select-supports/:diagnosisId`; `SelectSupportsView` in `InterviewView` as optional nested array.

- [ ] **Step 1: Write the failing test**

```ts
describe('Interview support selection', () => {
  it('select and retrieve supports for an interview + diagnosis', async () => {
    // precondition: admin created a diagnosis with supportStudents [1,2], requiredProcedures [1]
    const created = await agent.post('/api/interviews').send({
      kind: 'INDIVIDUAL', studentId, diagnosisId: diagId,
    });

    const selectRes = await agent.post(`/api/interviews/${created.body.id}/select-supports`).send({
      diagnosisId: diagId,
      supportStudentIds: [supportStudent1Id, supportStudent2Id],
      supportCounselorIds: [],
      requiredProcedureIds: [proc1Id],
      directionShedIds: [],
    });
    expect(selectRes.status).toBe(200);

    const getRes = await agent.get(`/api/interviews/${created.body.id}/select-supports/${diagId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.supportStudentIds).toEqual([supportStudent1Id, supportStudent2Id]);
    expect(getRes.body.requiredProcedureIds).toEqual([proc1Id]);
  });

  it('second selectSupports call replaces (upsert)', async () => {
    // call selectSupports twice with different data
    const created = await agent.post('/api/interviews').send({ kind: 'INDIVIDUAL', studentId, diagnosisId: diagId });
    await agent.post(`/api/interviews/${created.body.id}/select-supports`).send({
      diagnosisId: diagId,
      supportStudentIds: [supportStudent1Id],
    });
    await agent.post(`/api/interviews/${created.body.id}/select-supports`).send({
      diagnosisId: diagId,
      supportStudentIds: [supportStudent2Id],
    });
    const getRes = await agent.get(`/api/interviews/${created.body.id}/select-supports/${diagId}`);
    expect(getRes.body.supportStudentIds).toEqual([supportStudent2Id]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && npx vitest run test/interviews.e2e.test.ts`
Expected: FAIL — 404

- [ ] **Step 3: Add `selectSupportsSchema` to `packages/shared/src/schemas/casework.ts`**

```ts
export const selectSupportsSchema = z.object({
  diagnosisId: z.number().int().positive(),
  supportStudentIds: z.array(z.number().int()).default([]),
  supportCounselorIds: z.array(z.number().int()).default([]),
  requiredProcedureIds: z.array(z.number().int()).default([]),
  directionShedIds: z.array(z.number().int()).default([]),
});
export type SelectSupportsInput = z.infer<typeof selectSupportsSchema>;

export interface SelectSupportsView {
  diagnosisId: number;
  supportStudentIds: number[];
  supportCounselorIds: number[];
  requiredProcedureIds: number[];
  directionShedIds: number[];
}
```

- [ ] **Step 4: Implement `InterviewsService.selectSupports(scope, interviewId, input)`**

Upsert into `interviewSelectSupports`: use `onConflictDoUpdate` on the unique index `(interviewId, diagnosisId)` to replace the JSONB arrays.

- [ ] **Step 5: Implement `InterviewsService.getSelectSupports(scope, interviewId, diagnosisId)`**

Query `interviewSelectSupports` by `interviewId` and `diagnosisId`. Return the row or `null` (404).

- [ ] **Step 6: Add routes to `InterviewsController`**

```ts
@Post(':id/select-supports')
@HttpCode(HttpStatus.OK)
selectSupports(
  @Scope() scope, @Param('id', ParseIntPipe) id,
  @Body(new ZodValidationPipe(selectSupportsSchema)) body,
) { return this.interviewsService.selectSupports(scope, id, body); }

@Get(':id/select-supports/:diagnosisId')
getSelectSupports(
  @Scope() scope, @Param('id', ParseIntPipe) id,
  @Param('diagnosisId', ParseIntPipe) diagnosisId,
) { return this.interviewsService.getSelectSupports(scope, id, diagnosisId); }
```

- [ ] **Step 7: Run test to verify it passes**

Run: `cd apps/api && npx vitest run test/interviews.e2e.test.ts`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add packages/shared/src/schemas/casework.ts apps/api/src/casework/interviews.service.ts apps/api/src/casework/interviews.controller.ts apps/api/test/interviews.e2e.test.ts
git commit -m "feat(api): per-diagnosis support selection on interviews (origin parity)"
```

---

### Task 5: Group follow-ups

**Files:**
- Modify: `apps/api/src/casework/follow-ups.service.ts` (support `groupId`, timeline for groups)
- Modify: `apps/api/src/casework/follow-ups.controller.ts` (accept `groupId` in create)
- Test: `apps/api/test/follow-ups.e2e.test.ts` (add group follow-up tests)

**Interfaces:**
- Consumes: `followUpCreateSchema` with `groupId` from Task 1, `followUps.groupId` from Task 2
- Produces: `FollowUpsService.create()` now accepts either `studentId` or `groupId`. `FollowUpRow` gains `groupId: number | null` and `groupName: string | null`. Timeline for group follow-ups lists interviews where `interviews.groupId = followUp.groupId`. `newInterview()` on a group follow-up creates a GROUP interview linked to the group.

- [ ] **Step 1: Write the failing test**

```ts
describe('Group follow-ups', () => {
  it('create a group follow-up and link group interviews', async () => {
    const group = await agent.post('/api/groups').send({
      source: 'LIST', nameAr: 'فوج اختبار', studentIds: [s1, s2],
    });
    const fu = await agent.post('/api/follow-ups').send({
      groupId: group.body.id, titleAr: 'متابعة جماعية',
    });
    expect(fu.status).toBe(201);
    expect(fu.body.groupId).toBe(group.body.id);

    const interview = await agent.post(`/api/follow-ups/${fu.body.id}/interviews`);
    expect(interview.status).toBe(201);
    expect(interview.body.kind).toBe('GROUP');
    expect(interview.body.groupId).toBe(group.body.id);
    expect(interview.body.followUpId).toBe(fu.body.id);
  });

  it('group follow-up timeline includes group interviews', async () => {
    // create group, follow-up, conduct 2 interviews
    const tl = await agent.get(`/api/follow-ups/${fuId}/timeline`);
    expect(tl.body.filter(e => e.kind === 'INTERVIEW')).toHaveLength(2);
  });

  it('rejects follow-up with neither studentId nor groupId', async () => {
    const res = await agent.post('/api/follow-ups').send({ titleAr: 'بدون هدف' });
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd apps/api && npx vitest run test/follow-ups.e2e.test.ts`
Expected: FAIL

- [ ] **Step 3: Update `FollowUpsService.create()`**

Accept `groupId`. If `groupId` is provided (and no `studentId`), insert with `groupId` and null `studentId`. Validate group ownership via `assertGroupOwned`.

- [ ] **Step 4: Update `FollowUpsService.newInterview()`**

When follow-up has a `groupId`, create a `GROUP` interview with `groupId` instead of an `INDIVIDUAL` interview with `studentId`. Fetch group members for the attendance rows.

- [ ] **Step 5: Update `FollowUpsService.timeline()`**

When the follow-up has no `studentId` but has a `groupId`, query linked interviews by `followUpId` (already works). Skip the grades/TERM_AVERAGE section for group follow-ups (no single student to average).

- [ ] **Step 6: Update `FollowUpsService.rows()` to join `guidanceGroups` for `groupName`**

Left-join `guidanceGroups` on `followUps.groupId` to get the group name. Add `groupId` and `groupName` to the returned `FollowUpRow`.

- [ ] **Step 7: Update `FollowUpRow` in `packages/shared/src/schemas/casework.ts`**

Add `groupId: number | null` and `groupName: string | null` to the interface.

- [ ] **Step 8: Run test to verify it passes**

Run: `cd apps/api && npx vitest run test/follow-ups.e2e.test.ts`
Expected: PASS (new + existing tests)

- [ ] **Step 9: Commit**

```bash
git add packages/shared/src/schemas/casework.ts apps/api/src/casework/follow-ups.service.ts apps/api/src/casework/follow-ups.controller.ts apps/api/test/follow-ups.e2e.test.ts
git commit -m "feat(api): group follow-ups with timeline and group interview creation"
```

---

### Task 6: Full integration test — interview lifecycle with all origin-parity features

**Files:**
- Modify: `apps/api/test/interviews.e2e.test.ts`

**Interfaces:**
- Consumes: All previous tasks
- Produces: End-to-end test exercising: create interview with diagnosis → start (IN_PROGRESS) → select supports for diagnosis → end with openNewInterview → verify clone has parentId, same diagnosis, same followUpId → verify follow-up lastActivityOn updated → conduct the clone via the old `conduct` path (backward compat) → verify all existing tests still pass.

- [ ] **Step 1: Write the full lifecycle test**

```ts
describe('Full interview lifecycle (origin parity)', () => {
  it('complete flow: schedule → start → select supports → end with clone → conduct clone', async () => {
    // 1. Admin creates diagnosis with resources
    // 2. Adviser creates follow-up for student
    // 3. Adviser creates interview linked to follow-up with diagnosis
    // 4. POST /interviews/:id/start → status IN_PROGRESS
    // 5. POST /interviews/:id/select-supports → save selections
    // 6. GET /interviews/:id/select-supports/:diagId → verify selections
    // 7. POST /interviews/:id/end { openNewInterview: true } → get current (DONE) + next
    // 8. Verify next.parentId = current.id, next.followUpId = follow-up.id
    // 9. Follow-up lastActivityOn updated
    // 10. POST /interviews/:nextId/conduct → old path still works (skip start/end)
    // 11. All existing e2e tests pass
  });
});
```

- [ ] **Step 2: Run the full test suite**

Run: `cd apps/api && npx vitest run`
Expected: all tests PASS

- [ ] **Step 3: Commit**

```bash
git add apps/api/test/interviews.e2e.test.ts
git commit -m "test(api): full interview lifecycle integration test with origin-parity features"
```
