import type { Agent } from 'supertest';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppEvents } from '../src/common/events.service';
import { DomainEvent } from '../src/common/events.types';
import { StepCheckRegistry } from '../src/common/step-check-registry';
import {
  analysisRules,
  classes,
  diagnoses,
  enrollments,
  grades,
  professorAssignments,
  professors,
  programItems,
  students,
} from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { LEVEL_ID } from './support/db';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

type Step = { titleAr: string; dependsOnPositions?: number[]; kind?: string; target?: string };

describe('Auto Step Completion (AppEvents + StepAutomationListener)', () => {
  let t: TestApp;
  let establishmentId: number;
  let currentId: number;
  let pastId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    ({ currentId, pastId } = await createCurrentYear(t));
  });

  async function adviser(schoolType: 'MIDDLE' | 'SECONDARY' = 'SECONDARY') {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType,
    });
    return {
      id: user.id,
      agent: await loginAgent(t, user.email, password),
    };
  }

  async function taskWith(agent: Agent, steps: Step[]) {
    const card = await agent.post('/api/cards').send({
      titleAr: 'بطاقة أتمتة',
      category: 'OTHER',
      steps: steps.map((s, i) => ({
        position: i + 1,
        titleAr: s.titleAr,
        kind: s.kind ?? 'MANUAL',
        target: s.target ?? null,
        dependsOnPositions: s.dependsOnPositions ?? [],
      })),
    });
    expect(card.status).toBe(201);
    await agent.post('/api/program/year/build').send({ cardIds: [card.body.id] });
    const item = (await agent.get('/api/program/year')).body.find(
      (i: { technicalCardId: number }) => i.technicalCardId === card.body.id,
    );
    return { cardId: card.body.id as number, taskId: item.id as number };
  }

  async function seedClassAndStudent(adviserId: number) {
    const [cls] = await t.db
      .insert(classes)
      .values({
        adviserId,
        schoolYearId: currentId,
        code: '1AS1',
        levelId: LEVEL_ID['1AS']!,
      })
      .returning();
    const [st] = await t.db
      .insert(students)
      .values({
        adviserId,
        fullName: 'تلميذ الاختبار',
        normalizedName: 'تلميذ الاختبار',
        birthDate: '2009-05-01',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();
    await t.db.insert(enrollments).values({
      studentId: st!.id,
      schoolYearId: currentId,
      classId: cls!.id,
    });
    const [prof] = await t.db
      .insert(professors)
      .values({
        adviserId,
        fullName: 'أستاذ الرياضيات',
        normalizedName: 'استاذ الرياضيات',
        subjectCode: 'MATH',
      })
      .returning();
    await t.db.insert(professorAssignments).values({
      professorId: prof!.id,
      classId: cls!.id,
      subjectCode: 'MATH',
      schoolYearId: currentId,
    });
    return { classId: cls!.id, studentId: st!.id };
  }

  async function seedPastSchoolingData(
    adviserId: number,
    existing?: { classId: number; studentId: number },
  ) {
    const [diag] = await t.db
      .insert(diagnoses)
      .values({ categoryAr: 'التحصيل', titleAr: 'تحصيل ضعيف' })
      .returning();
    await t.db.insert(analysisRules).values({
      analysis: 'PAST_SCHOOLING',
      schoolType: 'ALL',
      target: 'STUDENT',
      combine: 'OR',
      conditions: [
        {
          metric: { kind: 'SUBJECT_AVERAGE', subject: 'MATH' },
          max: { value: 12, inclusive: true },
        },
      ],
      diagnosisId: diag!.id,
      proposeGroup: false,
    });

    const nowClassId =
      existing?.classId ??
      (
        await t.db
          .insert(classes)
          .values({ adviserId, schoolYearId: currentId, code: '1AS2', levelId: LEVEL_ID['1AS']! })
          .returning()
      )[0]!.id;
    const [pastCls] = await t.db
      .insert(classes)
      .values({ adviserId, schoolYearId: pastId, code: '4AM1', levelId: LEVEL_ID['4AM']! })
      .returning();
    const studentId =
      existing?.studentId ??
      (
        await t.db
          .insert(students)
          .values({
            adviserId,
            fullName: 'تلميذ التوجيه',
            normalizedName: 'تلميذ التوجيه',
            birthDate: '2009-03-01',
            sex: 'F',
            status: 'ACTIVE',
          })
          .returning()
      )[0]!.id;
    if (!existing) {
      await t.db
        .insert(enrollments)
        .values({ studentId, schoolYearId: currentId, classId: nowClassId });
    }
    await t.db
      .insert(enrollments)
      .values({ studentId, schoolYearId: pastId, classId: pastCls!.id });
    await t.db.insert(grades).values({
      adviserId,
      schoolYearId: pastId,
      term: 'T1',
      studentId,
      classId: pastCls!.id,
      subjectCode: 'MATH',
      mark: '9.50',
      isAbsent: false,
    });
    const [prof] = await t.db
      .insert(professors)
      .values({
        adviserId,
        fullName: 'أستاذ سابق',
        normalizedName: 'استاذ سابق',
        subjectCode: 'MATH',
      })
      .returning();
    await t.db.insert(professorAssignments).values({
      professorId: prof!.id,
      classId: pastCls!.id,
      subjectCode: 'MATH',
      schoolYearId: pastId,
    });
  }

  it('1. analysis.saved ticks OPEN_ANALYSIS on IN_PROGRESS task and updates GET /program/year without calling GET /tasks/:id first', async () => {
    const a = await adviser('SECONDARY');
    await seedPastSchoolingData(a.id);

    const { taskId } = await taskWith(a.agent, [
      { titleAr: 'تحليل التمدرس السابق', kind: 'OPEN_ANALYSIS', target: 'PAST_SCHOOLING' },
    ]);
    await a.agent.post(`/api/tasks/${taskId}/start`);

    const beforeProg = (await a.agent.get('/api/program/year')).body.find(
      (i: { id: number }) => i.id === taskId,
    );
    expect(beforeProg.progress).toEqual({ done: 0, total: 1 });

    // Running past-schooling analysis saves snapshot + analysisCompletions and emits ANALYSIS_SAVED
    const runRes = await a.agent.get('/api/analyses/past-schooling?run=true');
    expect(runRes.status).toBe(200);
    expect(runRes.body.result).not.toBeNull();

    // Immediately reflected in GET /api/program/year without calling GET /api/tasks/:id first
    const afterProg = (await a.agent.get('/api/program/year')).body.find(
      (i: { id: number }) => i.id === taskId,
    );
    expect(afterProg.progress).toEqual({ done: 1, total: 1 });

    const task = await a.agent.get(`/api/tasks/${taskId}`);
    expect(task.body.steps[0]).toMatchObject({
      done: true,
      completionMode: 'AUTO',
      autoSourceRef: 'PAST_SCHOOLING',
      suggestedDone: false,
    });
  });

  it('2. live rollback: grades.completeness.changed ticks grades.complete AUTO and reverts when marks are removed, while MANUAL & OPEN_ANALYSIS stay done', async () => {
    const a = await adviser('SECONDARY');
    const { classId, studentId } = await seedClassAndStudent(a.id);
    await seedPastSchoolingData(a.id, { classId, studentId });
    // Run past schooling first so OPEN_ANALYSIS can be satisfied
    const psRes = await a.agent.get('/api/analyses/past-schooling?run=true');
    expect(psRes.status).toBe(200);

    const { taskId } = await taskWith(a.agent, [
      { titleAr: 'اكتمال العلامات', kind: 'CHECK', target: 'grades.complete?term=T1' },
      { titleAr: 'خطوة يدوية', kind: 'MANUAL' },
      { titleAr: 'التحليل', kind: 'OPEN_ANALYSIS', target: 'PAST_SCHOOLING' },
    ]);
    await a.agent.post(`/api/tasks/${taskId}/start`);
    await a.agent.post(`/api/tasks/${taskId}/steps/2/done`).send({ doneOn: '2026-01-10' });

    // Enter full T1 marks -> grades.completeness.changed ticks step 1 AUTO
    const fillRes = await a.agent.put('/api/grades/batch').send({
      term: 'T1',
      changes: [{ studentId, subjectCode: 'MATH', mark: 15, isAbsent: false }],
    });
    expect(fillRes.status).toBe(200);

    const midProg = (await a.agent.get('/api/program/year')).body.find(
      (i: { id: number }) => i.id === taskId,
    );
    expect(midProg.progress).toEqual({ done: 3, total: 3 });

    // Remove mark -> grades.completeness.changed rolls back AUTO CHECK step, leaves MANUAL and OPEN_ANALYSIS done
    const clearRes = await a.agent.put('/api/grades/batch').send({
      term: 'T1',
      changes: [{ studentId, subjectCode: 'MATH', mark: null, isAbsent: false }],
    });
    expect(clearRes.status).toBe(200);

    const afterProg = (await a.agent.get('/api/program/year')).body.find(
      (i: { id: number }) => i.id === taskId,
    );
    expect(afterProg.progress).toEqual({ done: 2, total: 3 });

    const task = await a.agent.get(`/api/tasks/${taskId}`);
    expect(task.body.steps[0]).toMatchObject({
      position: 1,
      done: false,
      doneOn: null,
      completionMode: 'MANUAL',
      autoSourceRef: null,
    });
    expect(task.body.steps[1]).toMatchObject({
      position: 2,
      done: true,
      completionMode: 'MANUAL',
    });
    expect(task.body.steps[2]).toMatchObject({
      position: 3,
      done: true,
      completionMode: 'AUTO',
      autoSourceRef: 'PAST_SCHOOLING',
    });
  });

  it('3. frozen DONE and PLANNED tasks are untouched by domain events', async () => {
    const a = await adviser('SECONDARY');
    const { studentId } = await seedClassAndStudent(a.id);

    // Complete T1 grades first
    await a.agent.put('/api/grades/batch').send({
      term: 'T1',
      changes: [{ studentId, subjectCode: 'MATH', mark: 16, isAbsent: false }],
    });

    const planned = await taskWith(a.agent, [
      { titleAr: 'مخططة', kind: 'CHECK', target: 'grades.complete?term=T1' },
      { titleAr: 'شاشة', kind: 'SCREEN_LINK', target: '/data/grades' },
    ]);

    const finished = await taskWith(a.agent, [
      { titleAr: 'علامات', kind: 'CHECK', target: 'grades.complete?term=T1' },
    ]);
    await a.agent.post(`/api/tasks/${finished.taskId}/start`);
    const doneRes = await a.agent
      .post(`/api/tasks/${finished.taskId}/done`)
      .send({ doneOn: '2026-01-15' });
    expect(doneRes.status).toBe(200);
    expect(doneRes.body.status).toBe('DONE');

    // Remove mark -> fires GRADES_COMPLETENESS_CHANGED & SCREEN_MUTATED(/data/grades)
    await a.agent.put('/api/grades/batch').send({
      term: 'T1',
      changes: [{ studentId, subjectCode: 'MATH', mark: null, isAbsent: false }],
    });

    const yearRows = (await a.agent.get('/api/program/year')).body;
    const plannedView = yearRows.find((i: { id: number }) => i.id === planned.taskId);
    const finishedView = yearRows.find((i: { id: number }) => i.id === finished.taskId);

    expect(plannedView.status).toBe('PLANNED');
    expect(plannedView.progress).toEqual({ done: 0, total: 2 });

    expect(finishedView.status).toBe('DONE');
    expect(finishedView.progress).toEqual({ done: 1, total: 1 });

    const finishedTask = await a.agent.get(`/api/tasks/${finished.taskId}`);
    expect(finishedTask.body.steps[0]).toMatchObject({
      done: true,
      completionMode: 'AUTO',
      autoSourceRef: 'grades.complete:T1',
    });
  });

  it('4. screen.mutated sets suggestedDone on unlocked matching SCREEN_LINK steps, and casework/students checks auto-tick', async () => {
    const a = await adviser('SECONDARY');
    const { studentId } = await seedClassAndStudent(a.id);

    const { taskId } = await taskWith(a.agent, [
      { titleAr: 'تلاميذ مستوردون', kind: 'CHECK', target: 'students.imported' },
      { titleAr: 'شاشة المقابلات', kind: 'SCREEN_LINK', target: '/casework/interviews' },
      {
        titleAr: 'شاشة الأفواج المقفلة',
        kind: 'SCREEN_LINK',
        target: '/casework/groups',
        dependsOnPositions: [2],
      },
      { titleAr: 'مقابلات منجزة', kind: 'CHECK', target: 'interviews.logged' },
      { titleAr: 'أفواج مشكلة', kind: 'CHECK', target: 'groups.created' },
    ]);
    await a.agent.post(`/api/tasks/${taskId}/start`);

    // Step 1 (students.imported) already satisfied on start() because student is enrolled
    // Step 2 & 3 should have suggestedDone: false; Step 4 & 5 false
    const initial = await a.agent.get(`/api/tasks/${taskId}`);
    expect(initial.body.steps[0].done).toBe(true);
    expect(initial.body.steps[1]).toMatchObject({ done: false, suggestedDone: false });
    expect(initial.body.steps[2]).toMatchObject({ done: false, suggestedDone: false, blocked: true });
    expect(initial.body.steps[3].done).toBe(false);
    expect(initial.body.steps[4].done).toBe(false);

    // Create group -> emits GROUP_CREATED & SCREEN_MUTATED(/casework/groups)
    // Step 5 ticks AUTO, but Step 3 stays suggestedDone: false because it depends on Step 2!
    const groupRes = await a.agent.post('/api/groups').send({
      nameAr: 'فوج المتابعة',
      source: 'LIST',
      studentIds: [studentId],
    });
    expect(groupRes.status).toBe(201);

    // Create & conduct interview -> emits INTERVIEW_DONE & SCREEN_MUTATED(/casework/interviews)
    // Step 2 gets suggestedDone: true; Step 4 ticks AUTO!
    const interviewRes = await a.agent.post('/api/interviews').send({
      kind: 'INDIVIDUAL',
      studentId,
    });
    expect(interviewRes.status).toBe(201);
    const conductRes = await a.agent
      .post(`/api/interviews/${interviewRes.body.id}/conduct`)
      .send({ outcome: 'RESOLVED', notes: 'تم' });
    expect(conductRes.status).toBe(200);

    const after = await a.agent.get(`/api/tasks/${taskId}`);
    expect(after.body.steps[1]).toMatchObject({
      done: false,
      suggestedDone: true,
    });
    expect(after.body.steps[2]).toMatchObject({
      done: false,
      suggestedDone: false,
    });
    expect(after.body.steps[3]).toMatchObject({
      done: true,
      completionMode: 'AUTO',
      autoSourceRef: 'interviews.logged',
    });
    expect(after.body.steps[4]).toMatchObject({
      done: true,
      completionMode: 'AUTO',
      autoSourceRef: 'groups.created',
    });
  });

  it('5. cross-tenant isolation: Adviser B events never mutate Adviser A tasks', async () => {
    const a = await adviser('SECONDARY');
    const b = await adviser('SECONDARY');

    const { studentId: bStudentId } = await seedClassAndStudent(b.id);
    await seedPastSchoolingData(b.id);

    const { taskId: aTaskId } = await taskWith(a.agent, [
      { titleAr: 'تلاميذ', kind: 'CHECK', target: 'students.imported' },
      { titleAr: 'علامات', kind: 'CHECK', target: 'grades.complete?term=T1' },
      { titleAr: 'مقابلات', kind: 'CHECK', target: 'interviews.logged' },
      { titleAr: 'أفواج', kind: 'CHECK', target: 'groups.created' },
      { titleAr: 'تحليل', kind: 'OPEN_ANALYSIS', target: 'PAST_SCHOOLING' },
      { titleAr: 'شاشة', kind: 'SCREEN_LINK', target: '/casework/groups' },
    ]);
    await a.agent.post(`/api/tasks/${aTaskId}/start`);

    // Adviser B completes grades, runs past schooling, creates a group, conducts an interview
    await b.agent.put('/api/grades/batch').send({
      term: 'T1',
      changes: [{ studentId: bStudentId, subjectCode: 'MATH', mark: 14, isAbsent: false }],
    });
    await b.agent.get('/api/analyses/past-schooling?run=true');
    await b.agent.post('/api/groups').send({
      nameAr: 'فوج ب',
      source: 'LIST',
      studentIds: [bStudentId],
    });
    const bInt = await b.agent.post('/api/interviews').send({
      kind: 'INDIVIDUAL',
      studentId: bStudentId,
    });
    await b.agent
      .post(`/api/interviews/${bInt.body.id}/conduct`)
      .send({ outcome: 'RESOLVED', notes: 'مكتمل' });

    const aYear = (await a.agent.get('/api/program/year')).body.find(
      (i: { id: number }) => i.id === aTaskId,
    );
    expect(aYear.progress).toEqual({ done: 0, total: 6 });

    const aTask = await a.agent.get(`/api/tasks/${aTaskId}`);
    for (const step of aTask.body.steps) {
      expect(step.done).toBe(false);
      expect(step.suggestedDone).toBe(false);
    }
  });

  it('6. listener errors are caught and logged without crashing emitter calls', async () => {
    const a = await adviser('SECONDARY');
    const { taskId } = await taskWith(a.agent, [
      { titleAr: 'تلاميذ', kind: 'CHECK', target: 'students.imported' },
    ]);
    await a.agent.post(`/api/tasks/${taskId}/start`);

    const spy = vi
      .spyOn(t.app.get(StepCheckRegistry), 'evaluate')
      .mockRejectedValueOnce(new Error('Simulated registry failure'));
    try {
      await expect(
        t.app.get(AppEvents).emitDomain(DomainEvent.STUDENTS_IMPORTED, {
          adviserId: a.id,
          schoolYearId: currentId,
        }),
      ).resolves.toBeUndefined();
    } finally {
      spy.mockRestore();
    }
  });

  it('7. POST /api/students ticks students.imported AUTO and suggests /data/students in real time', async () => {
    const a = await adviser('SECONDARY');
    const [cls] = await t.db
      .insert(classes)
      .values({ adviserId: a.id, schoolYearId: currentId, code: '1AS1', levelId: LEVEL_ID['1AS']! })
      .returning();

    const { taskId } = await taskWith(a.agent, [
      { titleAr: 'استيراد التلاميذ', kind: 'CHECK', target: 'students.imported' },
      { titleAr: 'شاشة التلاميذ', kind: 'SCREEN_LINK', target: '/data/students' },
    ]);
    await a.agent.post(`/api/tasks/${taskId}/start`);

    const before = (await a.agent.get('/api/program/year')).body.find(
      (i: { id: number }) => i.id === taskId,
    );
    expect(before.progress).toEqual({ done: 0, total: 2 });

    const created = await a.agent.post('/api/students').send({
      fullName: 'تلميذ مستورد',
      birthDate: '2009-04-12',
      sex: 'M',
      classId: cls!.id,
    });
    expect(created.status).toBe(201);

    const afterProg = (await a.agent.get('/api/program/year')).body.find(
      (i: { id: number }) => i.id === taskId,
    );
    expect(afterProg.progress).toEqual({ done: 1, total: 2 });

    const task = await a.agent.get(`/api/tasks/${taskId}`);
    expect(task.body.steps[0]).toMatchObject({
      done: true,
      completionMode: 'AUTO',
      autoSourceRef: 'students.imported',
    });
    expect(task.body.steps[1]).toMatchObject({
      done: false,
      suggestedDone: true,
    });
  });

  it('8. caches grades.complete check during batch rollback and ignores archived IN_PROGRESS tasks', async () => {
    const a = await adviser('SECONDARY');
    const { studentId } = await seedClassAndStudent(a.id);

    await a.agent.put('/api/grades/batch').send({
      term: 'T1',
      changes: [{ studentId, subjectCode: 'MATH', mark: 15, isAbsent: false }],
    });

    const t1 = await taskWith(a.agent, [
      { titleAr: 'علامات 1', kind: 'CHECK', target: 'grades.complete?term=T1' },
    ]);
    const t2 = await taskWith(a.agent, [
      { titleAr: 'علامات 2', kind: 'CHECK', target: 'grades.complete?term=T1' },
    ]);
    const archivedTask = await taskWith(a.agent, [
      { titleAr: 'مؤرشفة', kind: 'CHECK', target: 'grades.complete?term=T1' },
    ]);

    await a.agent.post(`/api/tasks/${t1.taskId}/start`);
    await a.agent.post(`/api/tasks/${t2.taskId}/start`);
    await a.agent.post(`/api/tasks/${archivedTask.taskId}/start`);

    await t.db
      .update(programItems)
      .set({ archivedAt: new Date() })
      .where(eq(programItems.id, archivedTask.taskId));

    const spy = vi.spyOn(t.app.get(StepCheckRegistry), 'evaluate');
    try {
      await a.agent.put('/api/grades/batch').send({
        term: 'T1',
        changes: [{ studentId, subjectCode: 'MATH', mark: null, isAbsent: false }],
      });

      // Rollback evaluates grades.complete?term=T1 once across t1 and t2 (cached),
      // plus once per pending task in evaluatePendingTasks (1 + 2 = 3, vs 4 without cache).
      expect(spy).toHaveBeenCalledTimes(3);

      const t1View = await a.agent.get(`/api/tasks/${t1.taskId}`);
      const t2View = await a.agent.get(`/api/tasks/${t2.taskId}`);
      expect(t1View.body.steps[0].done).toBe(false);
      expect(t2View.body.steps[0].done).toBe(false);

      const archivedView = await a.agent.get(`/api/tasks/${archivedTask.taskId}`);
      expect(archivedView.body.steps[0].done).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });
});
