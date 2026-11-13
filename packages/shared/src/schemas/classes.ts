import { z } from 'zod';

export const classRowViewSchema = z.object({
  id: z.number().int(),
  code: z.string(),
  level: z.string(),
  stream: z.string().nullable(),
  headcount: z.number().int(),
  repeaters: z.number().int(),
  girls: z.number().int(),
  boys: z.number().int(),
});
export type ClassRow = z.infer<typeof classRowViewSchema>;
