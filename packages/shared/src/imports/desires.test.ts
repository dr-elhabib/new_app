import { describe, expect, it } from 'vitest';
import { checkRows, locateHeader } from './check';
import {
  desireFixedColumns,
  desireImportDef,
  matchOptionName,
  parseWishRankHeader,
  validateDesireWishes,
} from './desires';

describe('desires import domain', () => {
  it('parses wish rank headers in Arabic and English variants', () => {
    expect(parseWishRankHeader('الرغبة 1')).toBe(1);
    expect(parseWishRankHeader('رغبة 2')).toBe(2);
    expect(parseWishRankHeader('ر3')).toBe(3);
    expect(parseWishRankHeader('الاختيار 4')).toBe(4);
    expect(parseWishRankHeader('Wish 5')).toBe(5);
    expect(parseWishRankHeader('اللقب والاسم')).toBeNull();
    expect(parseWishRankHeader('ملاحظات')).toBeNull();
  });

  it('locates header and extracts valid desire rows from spreadsheet grid', () => {
    const grid = [
      ['قائمة الرغبات - 4AM1'],
      ['اللقب والاسم', 'تاريخ الميلاد', 'الرغبة 1', 'الرغبة 2', 'الرغبة 3'],
      ['أحمد بن علي', '2011-05-10', 'جذع مشترك علوم وتكنولوجيا', 'جذع مشترك آداب', ''],
      ['سارة محمد', '2011-08-22', 'جذع مشترك آداب', '', ''],
    ];

    const match = locateHeader(grid, desireFixedColumns);
    expect(match).not.toBeNull();

    const { rows, issues } = checkRows(grid, match!, desireImportDef);
    expect(issues).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(rows[0]!.value).toEqual({
      fullName: 'أحمد بن علي',
      birthDate: '2011-05-10',
      wishes: [
        { rank: 1, rawOption: 'جذع مشترك علوم وتكنولوجيا' },
        { rank: 2, rawOption: 'جذع مشترك آداب' },
      ],
    });
    expect(rows[1]!.value).toEqual({
      fullName: 'سارة محمد',
      birthDate: '2011-08-22',
      wishes: [{ rank: 1, rawOption: 'جذع مشترك آداب' }],
    });
  });

  it('validateDesireWishes rejects duplicate options, duplicate ranks, non-contiguous ranks, and disallowed options', () => {
    const allowed = new Set([1, 2, 3]);

    expect(validateDesireWishes([], allowed)).toBeNull();
    expect(
      validateDesireWishes(
        [
          { rank: 1, optionId: 1 },
          { rank: 2, optionId: 2 },
        ],
        allowed,
      ),
    ).toBeNull();

    expect(
      validateDesireWishes(
        [
          { rank: 1, optionId: 1 },
          { rank: 2, optionId: 1 },
        ],
        allowed,
      ),
    ).toBe('DUPLICATE_OPTION');

    expect(
      validateDesireWishes(
        [
          { rank: 1, optionId: 1 },
          { rank: 1, optionId: 2 },
        ],
        allowed,
      ),
    ).toBe('DUPLICATE_RANK');

    expect(
      validateDesireWishes(
        [
          { rank: 1, optionId: 1 },
          { rank: 3, optionId: 2 },
        ],
        allowed,
      ),
    ).toBe('NON_CONTIGUOUS_RANKS');

    expect(validateDesireWishes([{ rank: 1, optionId: 99 }], allowed)).toBe('DISALLOWED_OPTION');
  });

  it('matchOptionName resolves normalized option names and returns null for unknown names', () => {
    const options = [
      { id: 10, nameAr: 'علوم تجريبية' },
      { id: 11, nameAr: 'هندسة مدنية — تابعة لشعبة الهندسة' },
    ];

    expect(matchOptionName('علوم تجريبية', options)).toBe(10);
    expect(matchOptionName('هندسة مدنية — تابعة لشعبة الهندسة', options)).toBe(11);
    expect(matchOptionName('هندسة مدنية', options)).toBe(11);
    expect(matchOptionName('خيار غير موجود', options)).toBeNull();
  });
});
