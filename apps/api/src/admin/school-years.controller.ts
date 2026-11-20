import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AuthPrincipal,
  schoolYearInputSchema,
  type SchoolYearInput,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SchoolYearsAdminService } from './school-years.service';

@Roles(UserRole.ADMIN)
@Controller('admin/school-years')
export class SchoolYearsAdminController {
  constructor(private readonly service: SchoolYearsAdminService) {}

  @Get()
  async list(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.service.listAll({ status, q, sortBy, sortOrder });
  }

  @Post()
  async create(
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(schoolYearInputSchema)) body: SchoolYearInput,
  ): Promise<{ id: number }> {
    return this.service.create(actor.userId, body);
  }

  @Put(':id')
  async update(
    @CurrentUser() actor: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(schoolYearInputSchema)) body: SchoolYearInput,
  ): Promise<{ success: true }> {
    await this.service.update(actor.userId, id, body);
    return { success: true };
  }

  @Post(':id/publish')
  @HttpCode(204)
  async publish(
    @CurrentUser() actor: AuthPrincipal,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    await this.service.publish(actor.userId, id);
  }
}
