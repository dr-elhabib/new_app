import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type AuthPrincipal,
  createCardSchema,
  type CreateCardInput,
  publishCardSchema,
  type PublishCardInput,
  type PublishReport,
  type ReferenceCardDto,
  updateCardSchema,
  type UpdateCardInput,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ReferenceCardsService } from './reference-cards.service';

@Controller('admin/cards')
@Roles(UserRole.ADMIN)
export class ReferenceCardsController {
  constructor(private readonly cardsService: ReferenceCardsService) {}

  @Get()
  async list(
    @Query('audience') audience?: string,
    @Query('category') category?: string,
  ): Promise<ReferenceCardDto[]> {
    return this.cardsService.list({ audience, category });
  }

  @Get(':id')
  async getById(@Param('id', ParseIntPipe) id: number): Promise<ReferenceCardDto> {
    return this.cardsService.getById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(createCardSchema)) body: CreateCardInput,
  ): Promise<ReferenceCardDto> {
    return this.cardsService.create(body, user.userId);
  }

  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(updateCardSchema)) body: UpdateCardInput,
  ): Promise<ReferenceCardDto> {
    return this.cardsService.update(id, body, user.userId);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  async archive(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<void> {
    await this.cardsService.archive(id, user.userId);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  async publish(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
    @Body(new ZodValidationPipe(publishCardSchema)) body: PublishCardInput,
  ): Promise<PublishReport> {
    return this.cardsService.publish(id, body.noteAr, body.target, user.userId);
  }
}
