import { z } from 'zod';

export const UsageEvent = {
  SIGN_IN: 'SIGN_IN',
  FILE_UPLOADED: 'FILE_UPLOADED',
  IMPORT_CHECKED: 'IMPORT_CHECKED',
  IMPORT_COMMITTED: 'IMPORT_COMMITTED',
  RUN_STARTED: 'RUN_STARTED',
  RUN_SUCCEEDED: 'RUN_SUCCEEDED',
  RUN_FAILED: 'RUN_FAILED',
} as const;
export type UsageEvent = (typeof UsageEvent)[keyof typeof UsageEvent];

export const clientErrorSchema = z.object({
  message: z.string().min(1).max(2000),
  stack: z.string().max(10000).optional(),
  route: z.string().max(500).optional(),
});
export type ClientErrorInput = z.infer<typeof clientErrorSchema>;
