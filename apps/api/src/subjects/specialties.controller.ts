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
  type AdminSpecialtyInput,
  adminSpecialtyInputSchema,
  type SpecialtyView,
  UserRole,
} from '@oriachad/shared';
import { Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SpecialtiesService } from './specialties.service';

@Controller('specialties')
export class SpecialtiesController {
  constructor(private readonly service: SpecialtiesService) {}

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Get()
  list(): Promise<SpecialtyView[]> {
    return this.service.listActive();
  }
}

@Roles(UserRole.ADMIN)
@Controller('admin/specialties')
export class AdminSpecialtiesController {
  constructor(private readonly service: SpecialtiesService) {}

  @Get()
  list(): Promise<SpecialtyView[]> {
    return this.service.listAll();
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(adminSpecialtyInputSchema)) body: AdminSpecialtyInput,
  ): Promise<SpecialtyView> {
    return this.service.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(adminSpecialtyInputSchema)) body: AdminSpecialtyInput,
  ): Promise<SpecialtyView> {
    return this.service.update(id, body);
  }

  @Post(':id/retire')
  @HttpCode(200)
  retire(@Param('id', ParseIntPipe) id: number): Promise<SpecialtyView> {
    return this.service.retire(id);
  }
}
