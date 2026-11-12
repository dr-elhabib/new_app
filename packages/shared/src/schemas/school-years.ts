import { z } from 'zod';

export const termTypeEnum = z.enum(['T1', 'T2', 'T3']);
export type TermType = z.infer<typeof termTypeEnum>;

export const termInputSchema = z.object({
  term: termTypeEnum,
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  examStartsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  examEndsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
});
export type TermInput = z.infer<typeof termInputSchema>;

export const holidayInputSchema = z.object({
  label: z.string().min(1),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type HolidayInput = z.infer<typeof holidayInputSchema>;

export const schoolYearInputSchema = z
  .object({
    label: z.string().regex(/^\d{4}\/\d{4}$/),
    startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    terms: z.array(termInputSchema).length(3),
    holidays: z.array(holidayInputSchema).default([]),
  })
  .superRefine((val, ctx) => {
    if (val.startsOn >= val.endsOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'startsOn must be before endsOn',
        path: ['endsOn'],
      });
    }

    const expectedTerms: TermType[] = ['T1', 'T2', 'T3'];
    val.terms.forEach((t, i) => {
      if (t.term !== expectedTerms[i]) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Expected term ${expectedTerms[i]} at position ${i}`,
          path: ['terms', i, 'term'],
        });
      }
      if (t.startsOn < val.startsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Term starts before school year starts',
          path: ['terms', i, 'startsOn'],
        });
      }
      if (t.endsOn > val.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Term ends after school year ends',
          path: ['terms', i, 'endsOn'],
        });
      }
      if (t.startsOn >= t.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Term startsOn must be before endsOn',
          path: ['terms', i, 'endsOn'],
        });
      }
      if (t.examStartsOn && t.examEndsOn) {
        if (t.examStartsOn >= t.examEndsOn) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'examStartsOn must be before examEndsOn',
            path: ['terms', i, 'examEndsOn'],
          });
        }
        if (t.examStartsOn < t.startsOn || t.examEndsOn > t.endsOn) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Exam dates must be within term dates',
            path: ['terms', i, 'examStartsOn'],
          });
        }
      }
      if (i > 0) {
        const prevTerm = val.terms[i - 1];
        if (prevTerm && t.startsOn <= prevTerm.endsOn) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Terms must be chronological and not overlap',
            path: ['terms', i, 'startsOn'],
          });
        }
      }
    });

    val.holidays.forEach((h, i) => {
      if (h.startsOn < val.startsOn || h.endsOn > val.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Holiday must be within school year dates',
          path: ['holidays', i, 'startsOn'],
        });
      }
      if (h.startsOn > h.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Holiday startsOn must be before or equal to endsOn',
          path: ['holidays', i, 'endsOn'],
        });
      }
    });
  });

export type SchoolYearInput = z.infer<typeof schoolYearInputSchema>;
