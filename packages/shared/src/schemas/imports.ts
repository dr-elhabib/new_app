import { z } from 'zod';
import { Term } from '../domain/enums';

/** The spreadsheets the import pipeline understands (`POST /imports/:kind/check|commit`). */
export const importKindEnum = z.enum(['STUDENTS', 'PROFESSORS', 'GRADES', 'DESIRES']);
export type ImportKind = z.infer<typeof importKindEnum>;

/** Extra context for a GRADES import: which term and which class the sheet belongs to. */
export const importOptionsSchema = z
  .object({
    term: z.nativeEnum(Term).optional(),
    classCode: z.string().min(1).optional(),
    classId: z.number().int().positive().optional(),
  })
  .passthrough();
export type ImportOptions = z.infer<typeof importOptionsSchema>;

/** Dry-run an uploaded spreadsheet (see `POST /files`) and report its issues. */
export const importCheckSchema = z.object({
  fileId: z.number().int().positive(),
  options: importOptionsSchema.optional(),
});
export type ImportCheckInput = z.infer<typeof importCheckSchema>;

/** Commit a checked spreadsheet, optionally skipping rows the check flagged. */
export const importCommitSchema = importCheckSchema.extend({
  skipRows: z.array(z.number().int().nonnegative()).optional(),
});
export type ImportCommitInput = z.infer<typeof importCommitSchema>;

export interface SpecialtyNotice {
  classId: number;
  classCode: string;
  specialtyId: number;
  specialtyNameAr: string;
  messageAr: string;
}

/** Result of a committed import. */
export interface ImportCommitResult {
  batchId: number;
  committed: number;
  notices: SpecialtyNotice[];
}

/** Teach the matcher that a raw spreadsheet value means a canonical one (`POST /aliases`). */
export const createAliasSchema = z.object({
  kind: z.string().min(1),
  raw: z.string().min(1),
  canonical: z.string().min(1),
});
export type CreateAliasInput = z.infer<typeof createAliasSchema>;
