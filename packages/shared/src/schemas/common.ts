import { z } from 'zod';

/** Trimmed non-empty string. */
export const nonEmptyString = z.string().trim().min(1);

/** Algerian phone: 9–10 digits, optional +213 prefix. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(?:\+213|0)?[5-7]\d{8}$/, { message: 'phone' });

export const emailSchema = z.string().trim().toLowerCase().email();

/** A positive integer id as used across the API. */
export const idSchema = z.coerce.number().int().positive();

/** Pagination query shared by list endpoints. */
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
export type Pagination = z.infer<typeof paginationSchema>;
