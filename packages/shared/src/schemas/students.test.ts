import { describe, expect, it } from 'vitest';
import { createStudentSchema, schoolingSystemSchema, studentDetailViewSchema } from './students';

describe('createStudentSchema', () => {
  it('validates a valid create student input', () => {
    const input = {
      fullName: 'أحمد بن علي',
      birthDate: '2010-05-12',
      sex: 'M',
      classId: 10,
      placeOfBirth: 'الوادي',
      schoolingSystem: 'HALF_BOARD',
      isFatherOrphan: true,
      tutorPhone: '0661234567',
      tutorEmail: '',
    };
    const parsed = createStudentSchema.parse(input);
    expect(parsed.fullName).toBe('أحمد بن علي');
    expect(parsed.schoolingSystem).toBe('HALF_BOARD');
    expect(parsed.isFatherOrphan).toBe(true);
    expect(parsed.isMotherOrphan).toBe(false);
  });

  it('fails when classId is missing', () => {
    const input = {
      fullName: 'أحمد بن علي',
      birthDate: '2010-05-12',
      sex: 'M',
    };
    expect(() => createStudentSchema.parse(input)).toThrow();
  });
});
