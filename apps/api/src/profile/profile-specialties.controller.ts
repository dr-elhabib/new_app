import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  type AdviserSpecialtiesInput,
  adviserSpecialtiesInputSchema,
  type AdviserSpecialtiesSaveResult,
  type AdviserSpecialtiesView,
  type AuthPrincipal,
} from '@oriachad/shared';
import { AdviserScoped, CurrentUser, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProfileService } from './profile.service';

/** The specialties (تخصصات) the adviser's secondary school offers. */
@AdviserScoped()
@Controller('profile/specialties')
export class ProfileSpecialtiesController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  async get(@Scope() scope: OwnerScope): Promise<AdviserSpecialtiesView> {
    return this.profileService.getSpecialties(scope);
  }

  @Put()
  async save(
    @CurrentUser() principal: AuthPrincipal,
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(adviserSpecialtiesInputSchema)) body: AdviserSpecialtiesInput,
  ): Promise<AdviserSpecialtiesSaveResult> {
    return this.profileService.saveSpecialties(principal.schoolType, scope, body);
  }
}
