import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { type AuthPrincipal, clientErrorSchema, type ClientErrorInput, UserRole } from '@oriachad/shared';
import { AllowInactive, CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ErrorsService } from './errors.service';

export type { ClientErrorInput as ClientErrorDto };

@Controller('client-errors')
export class ClientErrorsController {
  constructor(private readonly errors: ErrorsService) {}

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @AllowInactive()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @HttpCode(204)
  recordClientError(
    @CurrentUser() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(clientErrorSchema)) body: ClientErrorInput,
  ): void {
    this.errors.record({
      source: 'web',
      route: body.route,
      message: body.message,
      stack: body.stack,
      userId: principal.userId,
    });
  }
}
