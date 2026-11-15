import { describe, it, expect } from 'vitest';
import { TimeType } from '../domain/enums';
import {
  createTcCategorySchema,
  createAudienceSchema,
  createGeneralObjectiveSchema,
  createHumanToolSchema,
  createDifficultySchema,
  createOfficialTextCategorySchema,
  createOfficialTextSchema,
  cardLookupIdsSchema,
} from './card-lookups';

describe('TimeType enum', () => {
  it('has TEMPORARY, PERMANENT, ON_ORDER', () => {
    expect(TimeType.TEMPORARY).toBe('TEMPORARY');
    expect(TimeType.PERMANENT).toBe('PERMANENT');
    expect(TimeType.ON_ORDER).toBe('ON_ORDER');
  });
});

describe('card lookup schemas', () => {
  it('tcCategory requires nameAr, code, nameEn', () => {
    expect(createTcCategorySchema.parse({ nameAr: 'توجيه', code: 'ORIENT', nameEn: 'Orientation' })).toBeDefined();
    expect(() => createTcCategorySchema.parse({ nameAr: 'x' })).toThrow();
  });

  it('audience requires nameAr', () => {
    expect(createAudienceSchema.parse({ nameAr: 'التلاميذ' })).toBeDefined();
  });

  it('generalObjective requires contentAr', () => {
    expect(createGeneralObjectiveSchema.parse({ contentAr: 'هدف عام' })).toBeDefined();
  });

  it('humanTool requires firstName, lastName', () => {
    expect(createHumanToolSchema.parse({ firstName: 'أحمد', lastName: 'بن' })).toBeDefined();
    expect(() => createHumanToolSchema.parse({ firstName: 'أحمد' })).toThrow();
  });

  it('difficulty requires titleAr', () => {
    expect(createDifficultySchema.parse({ titleAr: 'صعوبة' })).toBeDefined();
  });

  it('officialTextCategory requires nameAr', () => {
    expect(createOfficialTextCategorySchema.parse({ nameAr: 'نصوص تشريعية' })).toBeDefined();
    expect(() => createOfficialTextCategorySchema.parse({})).toThrow();
  });

  it('officialText requires number, titleAr, date, categoryId', () => {
    expect(createOfficialTextSchema.parse({ number: '123', titleAr: 'قرار', date: '2024-01-01', categoryId: 1 })).toBeDefined();
    expect(() => createOfficialTextSchema.parse({ number: '123' })).toThrow();
  });

  it('cardLookupIdsSchema accepts an array of positive ints', () => {
    expect(cardLookupIdsSchema.parse({ ids: [1, 2, 3] })).toEqual({ ids: [1, 2, 3] });
    expect(() => cardLookupIdsSchema.parse({ ids: [-1] })).toThrow();
  });
});
