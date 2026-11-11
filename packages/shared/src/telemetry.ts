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
