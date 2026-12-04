import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  type AdminOrientationOptionView,
  type StreamProfileUpsertInput,
  streamProfileUpsertSchema,
  type StreamProfileView,
  UserRole,
} from '@oriachad/shared';
import { Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { OrientationAdminService } from './orientation-admin.service';

@Roles(UserRole.ADMIN)
@Controller('admin/orientation')
export class OrientationAdminController {
  constructor(private readonly service: OrientationAdminService) {}

  @Get('options')
  listOptions(): Promise<AdminOrientationOptionView[]> {
    return this.service.listOptions();
  }

  @Put('profiles/:optionId')
  upsertProfile(
    @Param('optionId', ParseIntPipe) optionId: number,
    @Body(new ZodValidationPipe(streamProfileUpsertSchema)) body: StreamProfileUpsertInput,
  ): Promise<StreamProfileView> {
    return this.service.upsertProfile(optionId, body);
  }

  @Post('profiles/:optionId/copy-from/:sourceOptionId')
  @HttpCode(200)
  copyProfileFrom(
    @Param('optionId', ParseIntPipe) optionId: number,
    @Param('sourceOptionId', ParseIntPipe) sourceOptionId: number,
  ): Promise<StreamProfileView> {
    return this.service.copyProfileFrom(optionId, sourceOptionId);
  }
}
