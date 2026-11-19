import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedCurriculum } from '../src/db/seeds/curriculum';
import { CurriculumService } from '../src/subjects/curriculum.service';
import { createTestApp, type TestApp } from './support/app';

describe('CurriculumService', () => {
  let t: TestApp;
  let service: CurriculumService;

  beforeAll(async () => {
    t = await createTestApp();
    service = t.app.get(CurriculumService);
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(async () => {
    await t.reset();
    await seedCurriculum(t.db);
  });

  it('returns subjects with coefficients for a middle class', async () => {
    const entries = await service.getSubjectsForClass('1AM', null);
    expect(entries).toContainEqual(
      expect.objectContaining({ subjectCode: 'MATH', coefficient: 3 }),
    );
    expect(entries.find((e) => e.subjectCode === 'PHIL')).toBeUndefined();
  });

  it('returns stream-specific subjects for secondary', async () => {
    const entries = await service.getSubjectsForClass('2AS', 'SE');
    expect(entries).toContainEqual(
      expect.objectContaining({ subjectCode: 'SVT', coefficient: 5 }),
    );
    expect(entries.find((e) => e.subjectCode === 'ECO')).toBeUndefined();
  });

  it('returns empty for unknown level', async () => {
    const entries = await service.getSubjectsForClass('9XX', null);
    expect(entries).toEqual([]);
  });

  it('returns empty for secondary class with no stream', async () => {
    const entries = await service.getSubjectsForClass('1AS', null);
    expect(entries).toEqual([]);
  });
});
