import { z } from 'zod';

export const helpArticleInputSchema = z.object({
  screenKey: z.string().trim().min(1).max(60).nullable().optional(),
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/, 'slug'),
  titleAr: z.string().trim().min(1).max(255),
  bodyMd: z.string().trim().min(1).max(20000),
  category: z.string().trim().min(1).max(40),
  keywords: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  supportUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || v.startsWith('/') || /^https?:\/\//i.test(v), {
      message: 'يجب أن يبدأ الرابط بـ https:// أو http:// أو /',
    })
    .nullable()
    .optional(),
});
export type HelpArticleInput = z.infer<typeof helpArticleInputSchema>;

export interface HelpArticleView {
  id: number;
  screenKey: string | null;
  slug: string;
  titleAr: string;
  bodyMd: string;
  category: string;
  keywords: string[];
  supportUrl?: string | null;
  updatedAt: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  itemsAr: string[];
}

export interface AboutInfo {
  version: string;
  builtAt: string | null;
  changelog: ChangelogEntry[];
}
