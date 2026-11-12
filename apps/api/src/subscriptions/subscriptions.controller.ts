import { Body, Controller, Post } from '@nestjs/common';
import {
  type AuthPrincipal,
  createSubscriptionSchema,
  type CreateSubscriptionInput,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SubscriptionsService } from './subscriptions.service';

@Roles(UserRole.ADMIN)
@Controller('admin/subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Post()
  async grant(
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(createSubscriptionSchema)) body: CreateSubscriptionInput,
  ): Promise<{ success: true }> {
    await this.subscriptions.grant(actor.userId, body);
    return { success: true };
  }
}
