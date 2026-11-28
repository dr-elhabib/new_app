import { z } from 'zod';

export const AnnouncementKind = {
  AD: 'AD',
  FEATURE: 'FEATURE',
  VERSION: 'VERSION',
  BUGFIX: 'BUGFIX',
} as const;
export type AnnouncementKind = (typeof AnnouncementKind)[keyof typeof AnnouncementKind];

export const AnnouncementTargetPlan = {
  ALL: 'ALL',
  TRIAL: 'TRIAL',
  ANNUAL: 'ANNUAL',
} as const;
export type AnnouncementTargetPlan =
  (typeof AnnouncementTargetPlan)[keyof typeof AnnouncementTargetPlan];

const urlOrRelativePath = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (val) => val.startsWith('/') || /^https?:\/\//i.test(val),
    'يجب أن يكون الرابط صالحًا أو مسارًا داخليًا',
  );

const announcementFieldsSchema = z.object({
  titleAr: z.string().trim().min(1).max(200),
  bodyMd: z.string().trim().min(1).max(10000),
  kind: z.enum([
    AnnouncementKind.AD,
    AnnouncementKind.FEATURE,
    AnnouncementKind.VERSION,
    AnnouncementKind.BUGFIX,
  ]),
  versionTag: z.string().trim().min(1).max(40).nullable().optional(),
  imageUrl: urlOrRelativePath.nullable().optional(),
  ctaLabel: z.string().trim().min(1).max(80).nullable().optional(),
  ctaHref: urlOrRelativePath.nullable().optional(),
  targetPlan: z
    .enum([AnnouncementTargetPlan.ALL, AnnouncementTargetPlan.TRIAL, AnnouncementTargetPlan.ANNUAL])
    .default(AnnouncementTargetPlan.ALL),
  priority: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
});

function validateAnnouncementCrossFields(
  data: {
    ctaLabel?: string | null;
    ctaHref?: string | null;
    startsAt?: string | null;
    endsAt?: string | null;
  },
  ctx: z.RefinementCtx,
): void {
  const hasLabel = Boolean(data.ctaLabel);
  const hasHref = Boolean(data.ctaHref);
  if (hasLabel !== hasHref) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [hasLabel ? 'ctaHref' : 'ctaLabel'],
      message: 'يجب إدخال نص الزر والرابط معًا',
    });
  }
  if (data.startsAt && data.endsAt && new Date(data.endsAt) <= new Date(data.startsAt)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['endsAt'],
      message: 'تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية',
    });
  }
}

export const announcementCreateSchema = announcementFieldsSchema.superRefine(
  validateAnnouncementCrossFields,
);
export type AnnouncementCreateRequest = z.input<typeof announcementCreateSchema>;
export type AnnouncementCreateInput = z.infer<typeof announcementCreateSchema>;

export const announcementUpdateSchema = announcementFieldsSchema
  .partial()
  .superRefine(validateAnnouncementCrossFields);
export type AnnouncementUpdateRequest = z.input<typeof announcementUpdateSchema>;
export type AnnouncementUpdateInput = z.infer<typeof announcementUpdateSchema>;

export interface AnnouncementView {
  id: number;
  titleAr: string;
  bodyMd: string;
  kind: AnnouncementKind;
  versionTag: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  targetPlan: AnnouncementTargetPlan;
  priority: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAnnouncementView extends AnnouncementView {
  readCount: number;
}
