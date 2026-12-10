import { type PipeTransform } from '@nestjs/common';
import { AppError, ErrorCode } from '@oriachad/shared';
import { type ZodType, type ZodTypeDef } from 'zod';

/**
 * Validates a request payload against a Zod schema — the SAME schemas the web
 * app uses (from @oriachad/shared), so a rule is written once. On failure it
 * throws an AppError(VALIDATION) carrying the first offending field.
 */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T, ZodTypeDef, unknown>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const first = result.error.issues[0];
      throw new AppError(ErrorCode.VALIDATION, {
        field: first?.path.join('.'),
        details: result.error.issues,
      });
    }
    return result.data;
  }
}
