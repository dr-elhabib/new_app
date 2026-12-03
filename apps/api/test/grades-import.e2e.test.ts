import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { grades, students } from '../src/db/schema/index';
import { createTestApp, type TestApp } from './support/app';
import { seedGoldenStudents } from './support/golden';
import { makeXlsx } from './support/make-xlsx';
import { createCurrentYear, createEstablishment, createUser, loginAgent } from './support/users';

describe('grades import, dynamic subject columns, identity matching & grid', () => {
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
    establishmentId = await createEstablishment(t.db, 'متوسطة الاختبار', 'MIDDLE');
    const years = await createCurrentYear(t);
    currentId = years.currentId;
    pastId = years.pastId;
  });

  it('exact match by normalized name and birth date (incl. ALEF_VARIANT)', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    await seedGoldenStudents(t, agent);

    // Golden school student 170: fullName: 'إيمان', birthDate: '2012-05-15', class: '3AM2'
    // In grade file, spell with plain alif 'ايمان'
    const workbook = await makeXlsx([
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'العلوم الفيزيائية'],
      ['ايمان', '2012-05-15', '16.5', '14'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'grades-4am1.xlsx');
    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.id;

    const checkRes = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '3AM2' } });
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.validRows).toBe(1);
    expect(checkRes.body.canCommit).toBe(true);

    const commitRes = await agent
      .post('/api/imports/GRADES/commit')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '3AM2' } });
    expect(commitRes.status).toBe(200);
    expect(commitRes.body.committed).toBe(1);

    // Verify DB
    const gradeRows = await t.db.select().from(grades);
    expect(gradeRows).toHaveLength(2); // MATH and PHY
  });

  it('TWIN_A and TWIN_B are matched separately by birth date', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    await seedGoldenStudents(t, agent);

    // 150: 'يوسف بن علي', '2012-03-10'
    // 151: 'يُوسُف  بن-علي', '2012-03-11'
    const workbook = await makeXlsx([
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
      ['يوسف بن علي', '2012-03-10', '15'],
      ['يوسف بن علي', '2012-03-11', '12'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'twins.xlsx');
    const fileId = uploadRes.body.id;

    const checkRes = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '3AM1' } });
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.validRows).toBe(2);
    expect(checkRes.body.canCommit).toBe(true);

    const commitRes = await agent
      .post('/api/imports/GRADES/commit')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '3AM1' } });
    expect(commitRes.status).toBe(200);
    expect(commitRes.body.committed).toBe(2);
  });

  it('same name and birth date twice is never auto-matched -> STUDENT_UNMATCHED with 2 candidates', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    // Manually create two students with identical normalized name and birth date
    await t.db.insert(students).values([
      {
        adviserId: user.id,
        fullName: 'محمد بن يوسف',
        normalizedName: 'محمد بن يوسف',
        birthDate: '2012-01-01',
        sex: 'M',
        status: 'ACTIVE',
      },
      {
        adviserId: user.id,
        fullName: 'مُحمّد بن يُوسف',
        normalizedName: 'محمد بن يوسف',
        birthDate: '2012-01-01',
        sex: 'M',
        status: 'ACTIVE',
      },
    ]);

    const workbook = await makeXlsx([
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
      ['محمد بن يوسف', '2012-01-01', '15'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'ambiguous.xlsx');
    const fileId = uploadRes.body.id;

    const checkRes = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '4AM1' } });
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.canCommit).toBe(false);
    expect(checkRes.body.issues).toHaveLength(1);
    expect(checkRes.body.issues[0].code).toBe('STUDENT_UNMATCHED');
    expect(checkRes.body.issues[0].candidates).toHaveLength(2);
  });

  it('confirmed match is reused in the same year and not the next', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    const [st] = await t.db
      .insert(students)
      .values({
        adviserId: user.id,
        fullName: 'عبد القادر بن عودة',
        normalizedName: 'عبد القادر بن عودة',
        birthDate: '2011-06-15',
        sex: 'M',
        status: 'ACTIVE',
      })
      .returning();

    // Grade file has a slightly misspelled name that fails exact match
    const workbook = await makeXlsx([
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
      ['عبد القادر قدور بن عودة', '2011-06-15', '14'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'fuzzy.xlsx');
    const fileId = uploadRes.body.id;

    // First check fails with STUDENT_UNMATCHED
    const check1 = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '4AM1' } });
    expect(check1.body.canCommit).toBe(false);
    expect(check1.body.issues[0].code).toBe('STUDENT_UNMATCHED');

    // Confirm match via POST /api/grades/matches
    const saveRes = await agent
      .post('/api/grades/matches')
      .set('x-oriachad', '1')
      .send({
        items: [
          {
            rawName: 'عبد القادر قدور بن عودة',
            birthDate: '2011-06-15',
            studentId: st!.id,
          },
        ],
      });
    expect(saveRes.status).toBe(204);

    // Second check succeeds!
    const check2 = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '4AM1' } });
    expect(check2.body.canCommit).toBe(true);

    // In past year, the match is not remembered
    const checkPast = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .set('x-school-year', String(pastId))
      .send({ fileId, options: { term: 'T1', classCode: '4AM1' } });
    expect(checkPast.body.canCommit).toBe(false);
    expect(checkPast.body.issues[0].code).toBe('STUDENT_UNMATCHED');
  });

  it('unknown subject header blocks commit until an alias maps it', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);

    await seedGoldenStudents(t, agent);

    // Subject header 'مادة غير معروفة'
    const workbook = await makeXlsx([
      ['اللقب والاسم', 'تاريخ الميلاد', 'مادة غير معروفة'],
      ['أحمد بن زهرة', '2011-04-01', '14'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'unknown-subject.xlsx');
    const fileId = uploadRes.body.id;

    const check1 = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '4AM1' } });
    expect(check1.body.canCommit).toBe(false);
    expect(check1.body.issues.some((i: any) => i.code === 'SUBJECT_UNKNOWN')).toBe(true);

    // Map alias via POST /api/aliases
    const aliasRes = await agent
      .post('/api/aliases')
      .set('x-oriachad', '1')
      .send({
        kind: 'SUBJECT',
        raw: 'مادة غير معروفة',
        canonical: 'MATH',
      });
    expect(aliasRes.status).toBe(201);

    // Check again: passes!
    const check2 = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '4AM1' } });
    expect(check2.body.canCommit).toBe(true);
  });

  it('unknown subject header with term suffix (ف 1) resolves after linking raw header via /api/aliases', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);
    await seedGoldenStudents(t, agent);

    const workbook = await makeXlsx([
      ['اللقب والاسم', 'تاريخ الميلاد', 'مادة مخصصة ف 1'],
      ['أحمد بن زهرة', '2011-04-01', '14'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'unknown-subject-term.xlsx');
    const fileId = uploadRes.body.id;

    const check1 = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '4AM1' } });
    expect(check1.body.canCommit).toBe(false);
    expect(check1.body.issues).toContainEqual(
      expect.objectContaining({ code: 'SUBJECT_UNKNOWN', value: 'مادة مخصصة ف 1' }),
    );

    const aliasRes = await agent
      .post('/api/aliases')
      .set('x-oriachad', '1')
      .send({
        kind: 'SUBJECT',
        raw: 'مادة مخصصة ف 1',
        canonical: 'MATH',
      });
    expect(aliasRes.status).toBe(201);

    const check2 = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '4AM1' } });
    expect(check2.body.canCommit).toBe(true);
  });

  it('recognizes Algerian digitization abbreviations (ع الطبيعة و الحياة، ع الفيزيائية والتكنولوجيا، التربية التشكيلية، التربية الموسيقية)', async () => {
    const { user, password } = await createUser(t.db, {
      role: 'ADVISER',
      status: 'ACTIVE',
      establishmentId,
    });
    const agent = await loginAgent(t, user.email, password);
    await seedGoldenStudents(t, agent);

    const workbook = await makeXlsx([
      [
        'اللقب والاسم',
        'تاريخ الميلاد',
        'ع الطبيعة و الحياة ف 1',
        'ع الفيزيائية والتكنولوجيا ف 1',
        'التربية التشكيلية ف 1',
        'التربية الموسيقية ف 1',
      ],
      ['أحمد بن زهرة', '2011-04-01', '14', '15', '16', '17'],
    ]);

    const uploadRes = await agent
      .post('/api/files?kind=SPREADSHEET')
      .set('x-oriachad', '1')
      .attach('file', workbook, 'algerian-subjects.xlsx');
    const fileId = uploadRes.body.id;

    const checkRes = await agent
      .post('/api/imports/GRADES/check')
      .set('x-oriachad', '1')
      .send({ fileId, options: { term: 'T1', classCode: '4AM1' } });
    expect(checkRes.status).toBe(200);
    expect(checkRes.body.canCommit).toBe(true);
    expect(checkRes.body.issues).toEqual([]);
  });

  describe('Ministry sheets (review finding C3)', () => {
    async function adviserWithGolden() {
      const { user, password } = await createUser(t.db, { role: 'ADVISER', status: 'ACTIVE', establishmentId });
      const agent = await loginAgent(t, user.email, password);
      await seedGoldenStudents(t, agent);
      return agent;
    }
    const upload = async (agent: any, rows: unknown[][]) => {
      const res = await agent
        .post('/api/files?kind=SPREADSHEET')
        .set('x-oriachad', '1')
        .attach('file', await makeXlsx(rows), 'ministry.xlsx');
      return res.body.id as number;
    };
    const options = { term: 'T1', classCode: '4AM1' };

    it('blank rows do not block; a mark that is not a number does, as INVALID_MARK', async () => {
      const agent = await adviserWithGolden();
      const fileId = await upload(agent, [
        ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
        ['أحمد بن زهرة', '2011-04-01', '14'],
        ['', '', ''],
        ['تلميذ 123', '2011-04-04', '1O'],
        ['تلميذ 124', '2011-04-05', '21'],
        ['', '', ''],
      ]);
      const check = await agent.post('/api/imports/GRADES/check').set('x-oriachad', '1').send({ fileId, options });
      expect(check.status).toBe(200);
      const codes = check.body.issues.map((i: { code: string }) => i.code);
      expect(codes).not.toContain('MISSING_NAME');
      expect(check.body.issues).toContainEqual(expect.objectContaining({ code: 'INVALID_MARK', row: 4, value: '1O' }));
      expect(check.body.issues).toContainEqual(expect.objectContaining({ code: 'MARK_OUT_OF_RANGE', row: 5, value: '21' }));
      expect(check.body.canCommit).toBe(false);
      const refused = await agent.post('/api/imports/GRADES/commit').set('x-oriachad', '1').send({ fileId, options });
      expect(refused.status).toBe(400);
    });

    it('two rows that are the same name and birth date are flagged, never both given to one student', async () => {
      const agent = await adviserWithGolden();
      const fileId = await upload(agent, [
        ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
        ['أحمد بن زهرة', '2011-04-01', '14'],
        ['أحمد بن زهره', '2011-04-01', '9'],
      ]);
      const check = await agent.post('/api/imports/GRADES/check').set('x-oriachad', '1').send({ fileId, options });
      expect(check.body.issues).toContainEqual(expect.objectContaining({ code: 'DUPLICATE_STUDENT', row: 3 }));
      expect(check.body.canCommit).toBe(false);
    });

    it('an extra column can be ignored once; its marks are never stored', async () => {
      const agent = await adviserWithGolden();
      const fileId = await upload(agent, [
        ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات', 'عمود إضافي'],
        ['أحمد بن زهرة', '2011-04-01', '14', 'xx'],
      ]);
      const before = await agent.post('/api/imports/GRADES/check').set('x-oriachad', '1').send({ fileId, options });
      expect(before.body.issues).toContainEqual(expect.objectContaining({ code: 'SUBJECT_UNKNOWN', value: 'عمود إضافي' }));
      expect(before.body.canCommit).toBe(false);

      const alias = await agent
        .post('/api/aliases')
        .set('x-oriachad', '1')
        .send({ kind: 'SUBJECT', raw: 'عمود إضافي', canonical: '__IGNORE__' });
      expect(alias.status).toBe(201);

      const after = await agent.post('/api/imports/GRADES/check').set('x-oriachad', '1').send({ fileId, options });
      expect(after.body.canCommit).toBe(true);
      const commit = await agent.post('/api/imports/GRADES/commit').set('x-oriachad', '1').send({ fileId, options });
      expect(commit.status).toBe(200);
      const stored = await t.db.select().from(grades);
      expect(stored.map((g) => g.subjectCode)).toEqual(['MATH']);
    });

    it('resolves secondary school subject headers with term suffixes', async () => {
      const agent = await adviserWithGolden();
      const fileId = await upload(agent, [
        ['اللقب والاسم', 'تاريخ الميلاد', 'اللغة العربية وآدابها ف 1', 'الرياضيات ف 1', 'ت البدنية و الرياضية ف 1', 'التربية الفنية ف 1'],
        ['أحمد بن زهرة', '2011-04-01', '14', '15', '16', '17'],
      ]);
      const check = await agent.post('/api/imports/GRADES/check').set('x-oriachad', '1').send({ fileId, options });
      expect(check.status).toBe(200);
      expect(check.body.canCommit).toBe(true);
      expect(check.body.issues).toHaveLength(0);
    });

    it('matches student when name order is inverted (prenom nom vs nom prenom) and birthDate matches', async () => {
      const agent = await adviserWithGolden();
      // Student 121 is registered as 'سمير بلخير', birthDate '2011-04-02'
      // Grade file enters reversed: 'بلخير سمير'
      const fileId = await upload(agent, [
        ['اللقب والاسم', 'تاريخ الميلاد', 'الرياضيات'],
        ['بلخير سمير', '2011-04-02', '16'],
      ]);
      const check = await agent.post('/api/imports/GRADES/check').set('x-oriachad', '1').send({ fileId, options });
      expect(check.status).toBe(200);
      expect(check.body.canCommit).toBe(true);
      expect(check.body.validRows).toBe(1);
    });
  });
});
