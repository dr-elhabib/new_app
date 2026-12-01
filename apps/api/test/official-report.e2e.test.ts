import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OwnerScope } from '../src/access/scope';
import {
  classes,
  enrollments,
  programItems,
  students,
  taskStepSnapshots,
  tcCategories,
  technicalCards,
} from '../src/db/schema/index';
import { OfficialReportRepository } from '../src/journal/official-report.repository';
import { createTestApp, type TestApp } from './support/app';
import { LEVEL_ID, STREAM_ID } from './support/db';
import { createCurrentYear, createEstablishment, createUser } from './support/users';

describe('OfficialReportRepository', () => {
  let t: TestApp;
  let repo: OfficialReportRepository;
  let establishmentId: number;
  let yearId: number;
  let adviserId: number;
  let scope: OwnerScope;
  let seq = 0;

  beforeAll(async () => {
    t = await createTestApp();
    repo = t.app.get(OfficialReportRepository);
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await t.reset();
    seq = 0;
    establishmentId = await createEstablishment(t.db);
    yearId = (await createCurrentYear(t)).currentId;
    adviserId = (await createUser(t.db, { establishmentId })).user.id;
    scope = { adviserId, yearId, readOnly: false };
  });

  async function makeClass(owner: number, code: string, level: string, stream?: string): Promise<number> {
    const [row] = await t.db
      .insert(classes)
      .values({
        adviserId: owner,
        schoolYearId: yearId,
        code,
        levelId: LEVEL_ID[level] as number,
        specialtyId: stream ? (STREAM_ID[stream] as number) : null,
      })
      .returning();
    if (!row) throw new Error('class insert failed');
    return row.id;
  }

  async function enroll(
    owner: number,
    classId: number,
    over: Partial<typeof students.$inferInsert> & { repeating?: boolean } = {},
  ): Promise<number> {
    seq += 1;
    const { repeating, ...studentOver } = over;
    const [s] = await t.db
      .insert(students)
      .values({
        adviserId: owner,
        fullName: `طالب ${seq}`,
        normalizedName: `student ${seq}`,
        birthDate: '2009-01-01',
        sex: 'M',
        ...studentOver,
      })
      .returning();
    if (!s) throw new Error('student insert failed');
    await t.db
      .insert(enrollments)
      .values({ studentId: s.id, schoolYearId: yearId, classId, repeating: repeating ?? false });
    return s.id;
  }

  describe('sectorCounts', () => {
    it('groups enrollments by level, stream, sex and repeating', async () => {
      const se = await makeClass(adviserId, '2AS-SE-1', '2AS', 'SE');
      const first = await makeClass(adviserId, '1AS-1', '1AS');
      await enroll(adviserId, se, { sex: 'F', repeating: true });
      await enroll(adviserId, se, { sex: 'F' });
      await enroll(adviserId, se, { sex: 'M' });
      await enroll(adviserId, first, { sex: 'M' });

      const rows = await repo.sectorCounts(repo.executor, scope, { from: '2026-11-01', to: '2026-11-30' });

      expect(rows).toHaveLength(4);
      expect(rows).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ levelCode: '2AS', streamCode: 'SE', sex: 'F', repeating: true, count: 1 }),
          expect.objectContaining({ levelCode: '2AS', streamCode: 'SE', sex: 'F', repeating: false, count: 1 }),
          expect.objectContaining({ levelCode: '2AS', streamCode: 'SE', sex: 'M', repeating: false, count: 1 }),
          expect.objectContaining({ levelCode: '1AS', streamCode: null, sex: 'M', repeating: false, count: 1 }),
        ]),
      );
    });

    it('keeps later leavers and drops earlier ones', async () => {
      const cls = await makeClass(adviserId, '1AS-1', '1AS');
      await enroll(adviserId, cls, { sex: 'F', leftOn: '2026-10-15', status: 'TRANSFERRED' });
      await enroll(adviserId, cls, { sex: 'M', leftOn: '2026-11-20', status: 'TRANSFERRED' });
      const other = (await createUser(t.db, { establishmentId })).user.id;
      const otherClass = await makeClass(other, '1AS-1', '1AS');
      await enroll(other, otherClass, { sex: 'M' });

      const rows = await repo.sectorCounts(repo.executor, scope, { from: '2026-11-01', to: '2026-11-30' });

      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ levelCode: '1AS', sex: 'M', repeating: false, count: 1 });
    });
  });

  describe('programActivities', () => {
    it('returns overlapping tasks with category and progress', async () => {
      const [cat] = await t.db
        .insert(tcCategories)
        .values({ code: 'TCI', nameAr: 'إعلام', nameEn: 'Information' })
        .returning();
      const [card] = await t.db
        .insert(technicalCards)
        .values({
          adviserId,
          schoolYearId: yearId,
          origin: 'OWN',
          titleAr: 'بطاقة',
          categoryId: cat?.id ?? null,
        })
        .returning();
      const c1 = await makeClass(adviserId, '1AS-1', '1AS');
      const c2 = await makeClass(adviserId, '1AS-2', '1AS');

      const item = async (over: Partial<typeof programItems.$inferInsert>): Promise<number> => {
        const [row] = await t.db
          .insert(programItems)
          .values({
            adviserId,
            schoolYearId: yearId,
            titleAr: 'نشاط',
            plannedStart: '2026-11-05',
            plannedEnd: '2026-11-20',
            ...over,
          })
          .returning();
        if (!row) throw new Error('program item insert failed');
        return row.id;
      };

      const main = await item({
        titleAr: 'نشاط البطاقة',
        technicalCardId: card?.id,
        classIds: [c1, c2],
        status: 'DONE',
        feedback: 'تم',
      });
      await t.db.insert(taskStepSnapshots).values([
        { programItemId: main, position: 1, titleAr: 'أ', kind: 'MANUAL', doneOn: '2026-11-06' },
        { programItemId: main, position: 2, titleAr: 'ب', kind: 'MANUAL' },
      ]);
      await item({ titleAr: 'ملغى', status: 'CANCELLED' });
      await item({ titleAr: 'مؤرشف', archivedAt: new Date() });
      await item({ titleAr: 'خارج المدى', plannedStart: '2026-12-01', plannedEnd: '2026-12-10' });
      await item({ titleAr: 'مخصص' });

      const rows = await repo.programActivities(repo.executor, scope, { from: '2026-11-01', to: '2026-11-30' });

      expect(rows.map((r) => r.titleAr).sort()).toEqual(['مخصص', 'نشاط البطاقة'].sort());
      expect(rows.find((r) => r.programItemId === main)).toMatchObject({
        categoryCode: 'TCI',
        classCount: 2,
        totalSteps: 2,
        doneSteps: 1,
        levelNamesAr: ['أولى ثانوي'],
        feedback: 'تم',
      });
      expect(rows.find((r) => r.titleAr === 'مخصص')).toMatchObject({
        categoryCode: null,
        classCount: 0,
        totalSteps: 0,
        doneSteps: 0,
        levelNamesAr: [],
      });
    });
  });

  describe('reportContext', () => {
    it('prefers the establishment school type', async () => {
      const middle = await createEstablishment(t.db, 'متوسطة', 'MIDDLE');
      const { user } = await createUser(t.db, { establishmentId: middle, schoolType: 'SECONDARY' });
      const ctx = await repo.reportContext(repo.executor, { adviserId: user.id, yearId, readOnly: false });
      expect(ctx).toEqual({
        establishmentSchoolType: 'MIDDLE',
        userSchoolType: 'SECONDARY',
        adviserName: user.fullName,
      });
    });

    it('returns a null establishment type for a user without an establishment', async () => {
      const { user } = await createUser(t.db, { establishmentId: null, schoolType: 'PRIMARY' });
      const ctx = await repo.reportContext(repo.executor, { adviserId: user.id, yearId, readOnly: false });
      expect(ctx).toMatchObject({ establishmentSchoolType: null, userSchoolType: 'PRIMARY' });
    });
  });
});
