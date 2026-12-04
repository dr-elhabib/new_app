import type { ClassRow, ImportCommitResult } from '@oriachad/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { adviserSpecialties, classes } from '../src/db/schema/index';
import { UnitOfWork } from '../src/db/unit-of-work';
import { ClassSpecialtyService } from '../src/students/class-specialty.service';
import { createTestApp, type TestApp } from './support/app';
import { LEVEL_ID, SPECIALTY_ID, STREAM_ID } from './support/db';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

const STUDENT_HEADER = ['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الجنس', 'القسم', 'الإعادة'];

describe('class specialty detection, single offer, pending notice & PATCH', () => {
  let t: TestApp;
  let establishmentId: number;
  let currentId: number;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    establishmentId = await createEstablishment(t.db);
    const years = await createCurrentYear(t);
    currentId = years.currentId;
  });

  async function setupAdviser(offerCodes: string[]) {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
      schoolType: 'SECONDARY',
    });
    if (offerCodes.length > 0) {
      await t.db.insert(adviserSpecialties).values(
        offerCodes.map((code) => ({
          adviserId: user.id,
          specialtyId: SPECIALTY_ID[code]!,
        })),
      );
    }
    const agent = await loginAgent(t, user.email, password);
    return { user, agent };
  }

  async function commitStudentImport(
    agent: Awaited<ReturnType<typeof loginAgent>>,
    rows: string[][],
  ): Promise<ImportCommitResult> {
    const fileRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', await makeXlsx([STUDENT_HEADER, ...rows]), 'students.xlsx');
    expect(fileRes.status).toBe(201);
    const fileId = fileRes.body.id as number;

    const commitRes = await agent
      .post('/api/imports/STUDENTS/commit')
      .set('x-oriachad', '1')
      .send({ fileId });
    expect(commitRes.status).toBe(200);
    return commitRes.body as ImportCommitResult;
  }

  it('1. offered specialty detected in student import sets specialtyId and returns empty notices', async () => {
    const { agent } = await setupAdviser(['ENG_ELEC']);

    const result = await commitStudentImport(agent, [
      ['1001', 'أحمد بن علي', '2008-03-10', 'ذكر', 'ثانية ثانوي تقني رياضي هندسة كهربائية 1', 'لا'],
    ]);

    expect(result.notices).toEqual([]);

    const listRes = await agent.get('/api/classes').set('x-oriachad', '1');
    expect(listRes.status).toBe(200);
    const rows = listRes.body as ClassRow[];
    const cls = rows.find((c) => c.code === '2AS-TM1');
    expect(cls).toBeDefined();
    expect(cls!.specialtyId).toBe(SPECIALTY_ID['ENG_ELEC']);
    expect(cls!.specialtyNameAr).toBe('هندسة كهربائية');
    expect(cls!.pendingSpecialty).toBeNull();
  });

  it('2. unoffered specialty detected sets pendingSpecialty and returns notice with exact Arabic message', async () => {
    const { agent } = await setupAdviser(['ENG_ELEC']);

    const result = await commitStudentImport(agent, [
      ['1002', 'سعيد بن عمر', '2008-04-12', 'ذكر', 'ثانية ثانوي تقني رياضي هندسة مدنية 2', 'لا'],
    ]);

    expect(result.notices).toHaveLength(1);
    expect(result.notices[0]).toMatchObject({
      classCode: '2AS-TM2',
      specialtyId: SPECIALTY_ID['ENG_CIV'],
      specialtyNameAr: 'هندسة مدنية',
      messageAr:
        'التخصص «هندسة مدنية» (القسم 2AS-TM2) غير موجود في التخصصات المتوفرة في المؤسسة، يجب إضافته',
    });

    const listRes = await agent.get('/api/classes').set('x-oriachad', '1');
    expect(listRes.status).toBe(200);
    const cls = (listRes.body as ClassRow[]).find((c) => c.code === '2AS-TM2');
    expect(cls).toBeDefined();
    expect(cls!.specialtyId).toBeNull();
    expect(cls!.specialtyNameAr).toBeNull();
    expect(cls!.pendingSpecialty).toEqual({
      id: SPECIALTY_ID['ENG_CIV'],
      nameAr: 'هندسة مدنية',
    });
  });

  it('3. label with no specialty word gets single offered specialty of the stream', async () => {
    const { agent } = await setupAdviser(['ENG_ELEC']);

    const result = await commitStudentImport(agent, [
      ['1003', 'يوسف بن مراد', '2008-05-01', 'ذكر', '2 ث ت ر 1', 'لا'],
    ]);

    expect(result.notices).toEqual([]);

    const listRes = await agent.get('/api/classes').set('x-oriachad', '1');
    const cls = (listRes.body as ClassRow[]).find((c) => c.code === '2AS-TM1');
    expect(cls!.specialtyId).toBe(SPECIALTY_ID['ENG_ELEC']);
    expect(cls!.pendingSpecialty).toBeNull();
  });

  it('4. multiple offered specialties and no specialty word leaves specialtyId null with no notice', async () => {
    const { agent } = await setupAdviser(['ENG_ELEC', 'ENG_CIV']);

    const result = await commitStudentImport(agent, [
      ['1004', 'كريم بن حسن', '2008-06-15', 'ذكر', '2 ث ت ر 1', 'لا'],
    ]);

    expect(result.notices).toEqual([]);

    const listRes = await agent.get('/api/classes').set('x-oriachad', '1');
    const cls = (listRes.body as ClassRow[]).find((c) => c.code === '2AS-TM1');
    expect(cls!.specialtyId).toBeNull();
    expect(cls!.pendingSpecialty).toBeNull();
  });

  it('5. re-importing is idempotent: one pending notice, and manual PATCH is never overwritten', async () => {
    const { agent } = await setupAdviser(['ENG_ELEC', 'ENG_CIV']);

    // Case 2 with an unoffered specialty (ENG_MEC)
    const firstPending = await commitStudentImport(agent, [
      ['2001', 'عمر بن سالم', '2008-01-10', 'ذكر', 'ثانية ثانوي تقني رياضي هندسة ميكانيكية 2', 'لا'],
      ['2002', 'نور بن سالم', '2008-01-11', 'أنثى', 'ثانية ثانوي تقني رياضي هندسة ميكانيكية 2', 'لا'],
    ]);
    expect(firstPending.notices).toHaveLength(1);

    const secondPending = await commitStudentImport(agent, [
      ['2001', 'عمر بن سالم', '2008-01-10', 'ذكر', 'ثانية ثانوي تقني رياضي هندسة ميكانيكية 2', 'لا'],
      ['2002', 'نور بن سالم', '2008-01-11', 'أنثى', 'ثانية ثانوي تقني رياضي هندسة ميكانيكية 2', 'لا'],
    ]);
    expect(secondPending.notices).toHaveLength(1);

    // Case 1: import ENG_ELEC, manually PATCH to ENG_CIV, then re-import ENG_ELEC
    await commitStudentImport(agent, [
      ['2003', 'رامي بن خالد', '2008-02-20', 'ذكر', 'ثانية ثانوي تقني رياضي هندسة كهربائية 1', 'لا'],
    ]);
    const listBefore = await agent.get('/api/classes').set('x-oriachad', '1');
    const tm1 = (listBefore.body as ClassRow[]).find((c) => c.code === '2AS-TM1')!;
    expect(tm1.specialtyId).toBe(SPECIALTY_ID['ENG_ELEC']);

    const patchRes = await agent
      .patch(`/api/classes/${tm1.id}`)
      .set('x-oriachad', '1')
      .send({ specialtyId: SPECIALTY_ID['ENG_CIV'] });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.specialtyId).toBe(SPECIALTY_ID['ENG_CIV']);

    await commitStudentImport(agent, [
      ['2003', 'رامي بن خالد', '2008-02-20', 'ذكر', 'ثانية ثانوي تقني رياضي هندسة كهربائية 1', 'لا'],
    ]);
    const getAfter = await agent.get(`/api/classes/${tm1.id}`).set('x-oriachad', '1');
    expect(getAfter.status).toBe(200);
    expect(getAfter.body.specialtyId).toBe(SPECIALTY_ID['ENG_CIV']);
  });

  it('6. PATCH /api/classes/:id validates stream, level in SPECIALTY_LEVELS, and adviser offer', async () => {
    const { user, agent } = await setupAdviser(['ENG_ELEC', 'LE_DE']);

    const [tmClass] = await t.db
      .insert(classes)
      .values({
        adviserId: user.id,
        schoolYearId: currentId,
        code: '2AS-TM1',
        levelId: LEVEL_ID['2AS']!,
        streamId: STREAM_ID['TM']!,
      })
      .returning();

    const [as1Class] = await t.db
      .insert(classes)
      .values({
        adviserId: user.id,
        schoolYearId: currentId,
        code: '1AS1',
        levelId: LEVEL_ID['1AS']!,
        streamId: STREAM_ID['TCST']!,
      })
      .returning();

    // Wrong stream (LE_DE on TM class) -> 400 VALIDATION
    const wrongStream = await agent
      .patch(`/api/classes/${tmClass!.id}`)
      .set('x-oriachad', '1')
      .send({ specialtyId: SPECIALTY_ID['LE_DE'] });
    expect(wrongStream.status).toBe(400);
    expect(wrongStream.body.code).toBe('VALIDATION');

    // Level not in SPECIALTY_LEVELS (1AS) -> 400 VALIDATION
    const wrongLevel = await agent
      .patch(`/api/classes/${as1Class!.id}`)
      .set('x-oriachad', '1')
      .send({ specialtyId: SPECIALTY_ID['ENG_ELEC'] });
    expect(wrongLevel.status).toBe(400);
    expect(wrongLevel.body.code).toBe('VALIDATION');

    // Unoffered specialty (ENG_CIV) -> 400 VALIDATION
    const unoffered = await agent
      .patch(`/api/classes/${tmClass!.id}`)
      .set('x-oriachad', '1')
      .send({ specialtyId: SPECIALTY_ID['ENG_CIV'] });
    expect(unoffered.status).toBe(400);
    expect(unoffered.body.code).toBe('VALIDATION');

    // Offered specialty of the class's own stream (ENG_ELEC) -> 200
    const valid = await agent
      .patch(`/api/classes/${tmClass!.id}`)
      .set('x-oriachad', '1')
      .send({ specialtyId: SPECIALTY_ID['ENG_ELEC'] });
    expect(valid.status).toBe(200);
    expect(valid.body.specialtyId).toBe(SPECIALTY_ID['ENG_ELEC']);
    expect(valid.body.specialtyNameAr).toBe('هندسة كهربائية');
  });

  it('7. manual POST /api/classes detects specialty from code and applies offer', async () => {
    const { agent } = await setupAdviser(['ENG_ELEC']);

    const res = await agent
      .post('/api/classes')
      .set('x-oriachad', '1')
      .send({ code: '2 ث ت ر ه ك 1' });

    expect(res.status).toBe(201);
    expect(res.body.code).toBe('2AS-TM1');
    expect(res.body.specialtyId).toBe(SPECIALTY_ID['ENG_ELEC']);
    expect(res.body.specialtyNameAr).toBe('هندسة كهربائية');
  });

  it('8. cross-adviser isolation: adviser B cannot PATCH adviser A class and B offer never fills A classes', async () => {
    const adviserA = await setupAdviser([]); // A offers nothing
    const adviserB = await setupAdviser(['ENG_ELEC']); // B offers ENG_ELEC

    // Adviser A imports a TM class with no specialty word -> remains null despite B offering ENG_ELEC
    await commitStudentImport(adviserA.agent, [
      ['3001', 'تلميذ أ', '2008-07-01', 'ذكر', '2 ث ت ر 1', 'لا'],
    ]);
    const listA = await adviserA.agent.get('/api/classes').set('x-oriachad', '1');
    const clsA = (listA.body as ClassRow[]).find((c) => c.code === '2AS-TM1')!;
    expect(clsA.specialtyId).toBeNull();

    // Adviser B cannot PATCH adviser A's class -> 404
    const patchRes = await adviserB.agent
      .patch(`/api/classes/${clsA.id}`)
      .set('x-oriachad', '1')
      .send({ specialtyId: SPECIALTY_ID['ENG_ELEC'] });
    expect(patchRes.status).toBe(404);
  });

  it('9. fillFromOffer promotes newly offered pending specialties and fills single-offer stream classes', async () => {
    const { user, agent } = await setupAdviser([]);

    // Import one pending (ENG_CIV) and one unlabeled TM class
    await commitStudentImport(agent, [
      ['4001', 'تلميذ 1', '2008-08-01', 'ذكر', 'ثانية ثانوي تقني رياضي هندسة مدنية 2', 'لا'],
      ['4002', 'تلميذ 2', '2008-08-02', 'ذكر', '2 ث ت ر 1', 'لا'],
    ]);

    // Now adviser adds ENG_CIV to their offer
    await t.db.insert(adviserSpecialties).values({
      adviserId: user.id,
      specialtyId: SPECIALTY_ID['ENG_CIV']!,
    });

    const uow = t.app.get(UnitOfWork);
    const classSpecialty = t.app.get(ClassSpecialtyService);
    const filled = await uow.execute((tx) =>
      classSpecialty.fillFromOffer(tx, {
        adviserId: user.id,
        yearId: currentId,
        isPreviousYear: false,
        readOnly: false,
      }),
    );

    expect(filled).toBe(2);

    const listRes = await agent.get('/api/classes').set('x-oriachad', '1');
    const rows = listRes.body as ClassRow[];
    const tm1 = rows.find((c) => c.code === '2AS-TM1')!;
    const tm2 = rows.find((c) => c.code === '2AS-TM2')!;
    expect(tm1.specialtyId).toBe(SPECIALTY_ID['ENG_CIV']);
    expect(tm2.specialtyId).toBe(SPECIALTY_ID['ENG_CIV']);
    expect(tm2.pendingSpecialty).toBeNull();
  });
});
