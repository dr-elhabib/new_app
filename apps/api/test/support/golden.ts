import { goldenSchool } from '@oriachad/fixtures';
import type { TestApp } from './app';
import { makeXlsx } from './make-xlsx';

export async function seedGoldenStudents(t: TestApp, agent: any): Promise<void> {
  const rows = [
    ['رقم التعريف', 'اللقب والاسم', 'تاريخ الميلاد', 'الجنس', 'القسم', 'الإعادة'],
    ...goldenSchool.students.map((s: { id: number; fullName: string; birthDate: string; sex: string; classCode: string; repeating: boolean }) => [
      String(s.id),
      s.fullName,
      s.birthDate,
      s.sex === 'M' ? 'ذكر' : 'أنثى',
      s.classCode,
      s.repeating ? 'نعم' : 'لا',
    ]),
  ];

  const workbook = await makeXlsx(rows);

  const uploadRes = await agent
    .post('/api/files?kind=SPREADSHEET')
    .set('x-oriachad', '1')
    .attach('file', workbook, 'golden-students.xlsx');

  if (uploadRes.status !== 201) {
    throw new Error(`Failed to upload golden students: ${uploadRes.status}`);
  }

  const fileId = uploadRes.body.id;

  const checkRes = await agent
    .post('/api/imports/STUDENTS/check')
    .set('x-oriachad', '1')
    .send({ fileId });

  if (checkRes.status !== 200) {
    throw new Error(`Failed to check golden students: ${checkRes.status}`);
  }

  const commitRes = await agent
    .post('/api/imports/STUDENTS/commit')
    .set('x-oriachad', '1')
    .send({ fileId });

  if (commitRes.status !== 200) {
    throw new Error(`Failed to commit golden students: ${commitRes.status}`);
  }
}
