import { parseDecimal, parseDmyDate } from '@oriachad/shared';
import { z } from 'zod';
import { notifications } from '../../src/db/schema/index';
import type { ApiImportDefinition } from '../../src/imports/registry';

export interface TestPersonRow {
  name: string;
  birthDate: string;
  average?: number;
}

export const testPeopleImportDef: ApiImportDefinition<TestPersonRow> = {
  kind: 'TEST_PEOPLE',
  columns: [
    { key: 'name', headers: ['الاسم واللقب'], required: true },
    { key: 'birthDate', headers: ['تاريخ الميلاد'], required: true },
    { key: 'average', headers: ['المعدل'], required: false },
  ],
  rowSchema: z.object({
    name: z.string().min(1, 'NAME_REQUIRED'),
    birthDate: z
      .preprocess((v) => parseDmyDate(v), z.string({ message: 'INVALID_DATE' }))
      .refine((v) => v !== null, 'INVALID_DATE'),
    average: z
      .preprocess((v) => parseDecimal(v), z.number().optional())
      .optional(),
  }),
  async commit(rows, ctx) {
    for (const row of rows) {
      if (row.name === 'FAIL') {
        throw new Error('Forced failure during commit to test rollback');
      }

      // Side effect to prove transactionality: insert a notification inside the transaction
      await ctx.tx.insert(notifications).values({
        userId: ctx.scope.adviserId,
        kind: 'IMPORTED_PERSON',
        payload: { name: row.name, birthDate: row.birthDate },
      });
    }

    return { committed: rows.length };
  },
};
