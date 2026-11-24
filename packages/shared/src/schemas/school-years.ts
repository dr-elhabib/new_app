import { z } from 'zod';

export const termTypeEnum = z.enum(['T1', 'T2', 'T3']);
export type TermType = z.infer<typeof termTypeEnum>;

export const termInputSchema = z.object({
  term: termTypeEnum,
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ بداية الفصل مطلوب'),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ نهاية الفصل مطلوب'),
  examStartsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ بداية الامتحانات غير صالح').optional().nullable(),
  examEndsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ نهاية الامتحانات غير صالح').optional().nullable(),
});
export type TermInput = z.infer<typeof termInputSchema>;

export const holidayInputSchema = z.object({
  label: z.string().min(1, 'يرجى كتابة اسم العطلة'),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ بداية العطلة مطلوب'),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ نهاية العطلة مطلوب'),
});
export type HolidayInput = z.infer<typeof holidayInputSchema>;

export const schoolYearInputSchema = z
  .object({
    label: z.string().regex(/^\d{4}\/\d{4}$/, 'صيغة السنة الدراسية يجب أن تكون مثلاً: 2027/2028'),
    order: z.number().int().optional(),
    startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ بداية السنة مطلوب'),
    endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ نهاية السنة مطلوب'),
    terms: z.array(termInputSchema).length(3, 'يجب تحديد الفصول الدراسية الثلاثة'),
    holidays: z.array(holidayInputSchema).default([]),
  })
  .superRefine((val, ctx) => {
    if (val.startsOn >= val.endsOn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'تاريخ بداية السنة الدراسية يجب أن يسبق تاريخ نهايتها',
        path: ['endsOn'],
      });
    }

    const expectedTerms: TermType[] = ['T1', 'T2', 'T3'];
    const termNames = ['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث'];

    val.terms.forEach((t, i) => {
      const termName = termNames[i] || `الفصل ${i + 1}`;

      if (t.term !== expectedTerms[i]) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `الفصل غير متطابق: يُتوقع ${termName}`,
          path: ['terms', i, 'term'],
        });
      }
      if (t.startsOn < val.startsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `تاريخ بداية ${termName} يقع قبل تاريخ بداية السنة الدراسية`,
          path: ['terms', i, 'startsOn'],
        });
      }
      if (t.endsOn > val.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `تاريخ نهاية ${termName} يقع بعد تاريخ نهاية السنة الدراسية`,
          path: ['terms', i, 'endsOn'],
        });
      }
      if (t.startsOn >= t.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `تاريخ بداية ${termName} يجب أن يسبق تاريخ نهايته`,
          path: ['terms', i, 'endsOn'],
        });
      }
      if (t.examStartsOn && t.examEndsOn) {
        if (t.examStartsOn >= t.examEndsOn) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `تاريخ بداية امتحانات ${termName} يجب أن يسبق تاريخ نهايتها`,
            path: ['terms', i, 'examEndsOn'],
          });
        }
        if (t.examStartsOn < t.startsOn || t.examEndsOn > t.endsOn) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `تواريخ امتحانات ${termName} يجب أن تكون ضمن فترة الفصل`,
            path: ['terms', i, 'examStartsOn'],
          });
        }
      }
      if (i > 0) {
        const prevTerm = val.terms[i - 1];
        const prevTermName = termNames[i - 1];
        if (prevTerm && t.startsOn <= prevTerm.endsOn) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `تاريخ بداية ${termName} يجب أن يكون بعد تاريخ نهاية ${prevTermName} (لا يمكن أن تتداخل الفصول)`,
            path: ['terms', i, 'startsOn'],
          });
        }
      }
    });

    val.holidays.forEach((h, i) => {
      const holidayName = h.label || `العطلة ${i + 1}`;
      if (h.startsOn < val.startsOn || h.endsOn > val.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `تواريخ (${holidayName}) يجب أن تكون ضمن فترة السنة الدراسية`,
          path: ['holidays', i, 'startsOn'],
        });
      }
      if (h.startsOn > h.endsOn) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `تاريخ بداية (${holidayName}) يجب أن يسبق أو يساوي تاريخ نهايتها`,
          path: ['holidays', i, 'endsOn'],
        });
      }
    });
  });

export type SchoolYearInput = z.infer<typeof schoolYearInputSchema>;

/** A published school year (`GET /school-years`, the header year selector). Dates are ISO `YYYY-MM-DD`. */
export interface SchoolYearDto {
  id: number;
  label: string;
  order: number;
  startsOn: string;
  endsOn: string;
}

/** A term of a school year, as the admin screens read it. */
export interface SchoolTermView {
  id: number;
  schoolYearId: number;
  term: TermType;
  startsOn: string;
  endsOn: string;
  examStartsOn: string | null;
  examEndsOn: string | null;
}

/** A holiday of a school year, as the admin screens read it. */
export interface SchoolHolidayView {
  id: number;
  schoolYearId: number;
  label: string;
  startsOn: string;
  endsOn: string;
}

/** `GET /school-years/:id/calendar`: the year's terms and holidays. */
export interface SchoolYearCalendarView {
  terms: SchoolTermView[];
  holidays: SchoolHolidayView[];
}

/** A school year with its terms and holidays (`GET /admin/school-years`), published or draft. */
export interface SchoolYearAdminView extends SchoolYearDto {
  published: boolean;
  terms: SchoolTermView[];
  holidays: SchoolHolidayView[];
}
