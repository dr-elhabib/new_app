import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  staffInputSchema,
  type StaffInput,
  type StaffMemberView,
  staffUpdateSchema,
  type StaffUpdateInput,
} from '@oriachad/shared';
import { AdviserScoped, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProfileService } from './profile.service';

@AdviserScoped()
@Controller('staff')
export class StaffController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  async list(@Scope() scope: OwnerScope): Promise<StaffMemberView[]> {
    return this.profileService.listStaff(scope);
  }

  @Post()
  async create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(staffInputSchema)) body: StaffInput,
  ): Promise<{ id: number }> {
    return this.profileService.createStaff(scope, body);
  }

  @Patch(':id')
  async update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(staffUpdateSchema)) body: StaffUpdateInput,
  ): Promise<{ success: true }> {
    await this.profileService.updateStaff(scope, id, body);
    return { success: true };
  }

  @Post(':id/archive')
  @HttpCode(204)
  async archive(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.profileService.archiveStaff(scope, id);
  }

  @Post('copy-from-previous')
  @HttpCode(200)
  async copyFromPrevious(@Scope() scope: OwnerScope): Promise<{ copied: number }> {
    return this.profileService.copyFromPrevious(scope);
  }

}
