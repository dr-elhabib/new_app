import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import {
  type AuthPrincipal,
  type PrintHeader,
  profileInputSchema,
  type ProfileInput,
  type ProfileView,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProfileService } from './profile.service';

@Roles(UserRole.ADVISER)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  async get(@CurrentUser() principal: AuthPrincipal): Promise<ProfileView> {
    return this.profileService.getProfile(principal.userId);
  }

  @Put()
  async save(
    @CurrentUser() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(profileInputSchema)) body: ProfileInput,
  ): Promise<{ success: true }> {
    await this.profileService.saveProfile(principal.userId, body);
    return { success: true };
  }

  @Get('print-header')
  async printHeader(
    @CurrentUser() principal: AuthPrincipal,
    @Query('yearId') yearId?: string,
  ): Promise<PrintHeader> {
    const parsedYearId = yearId ? Number.parseInt(yearId, 10) : undefined;
    return this.profileService.getPrintHeader(
      principal.userId,
      Number.isNaN(parsedYearId) ? undefined : parsedYearId,
    );
  }
}
