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
  createTechnicalCardSchema,
  type CreateTechnicalCardInput,
  type TechnicalCardDetail,
  type TechnicalCardRow,
  type UpdateTechnicalCardInput,
  updateTechnicalCardSchema,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TechnicalCardsService } from './technical-cards.service';

@AdviserScoped()
@Controller('cards')
export class CardsController {
  constructor(private readonly technicalCardsService: TechnicalCardsService) {}

  @Get()
  @AllowPreviousYear()
  async list(
    @Scope() scope: OwnerScope,
    @Query('origin') origin?: string,
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ): Promise<TechnicalCardRow[]> {
    return this.technicalCardsService.list(scope, { origin, q, category, sortBy, sortOrder });
  }

  @Get(':id')
  @AllowPreviousYear()
  async getById(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<TechnicalCardDetail> {
    return this.technicalCardsService.getById(scope, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(createTechnicalCardSchema))
    body: CreateTechnicalCardInput,
  ): Promise<TechnicalCardDetail> {
    return this.technicalCardsService.create(scope, body);
  }

  @Put(':id')
  async update(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateTechnicalCardSchema))
    body: UpdateTechnicalCardInput,
  ): Promise<TechnicalCardDetail> {
    return this.technicalCardsService.update(scope, id, body);
  }

  @Post(':id/clone')
  @HttpCode(HttpStatus.CREATED)
  async clone(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<TechnicalCardDetail> {
    return this.technicalCardsService.clone(scope, id);
  }

  @Post(':id/reset-to-reference')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetToReference(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    return this.technicalCardsService.resetToReference(scope, id);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.NO_CONTENT)
  async archive(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    return this.technicalCardsService.archive(scope, id);
  }
}
