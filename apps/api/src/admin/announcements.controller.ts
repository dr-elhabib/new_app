import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  type AdminAnnouncementView,
  type AnnouncementCreateInput,
  type AnnouncementUpdateInput,
  type AuthPrincipal,
  UserRole,
  announcementCreateSchema,
  announcementUpdateSchema,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AnnouncementsAdminService } from './announcements.service';

@Roles(UserRole.ADMIN)
@Controller('admin/announcements')
export class AnnouncementsAdminController {
  constructor(private readonly service: AnnouncementsAdminService) {}

  @Get()
  list(): Promise<AdminAnnouncementView[]> {
    return this.service.listAll();
  }

  @Post()
  create(
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(announcementCreateSchema)) body: AnnouncementCreateInput,
  ): Promise<AdminAnnouncementView> {
    return this.service.create(actor.userId, body);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(announcementUpdateSchema)) body: AnnouncementUpdateInput,
  ): Promise<AdminAnnouncementView> {
    return this.service.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.service.remove(id);
  }
}
