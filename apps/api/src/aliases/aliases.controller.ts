import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { createAliasSchema, type CreateAliasInput, UserRole } from '@oriachad/shared';
import { AdviserScoped, Roles, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AliasesService } from './aliases.service';

@Controller()
export class AliasesController {
  constructor(private readonly aliases: AliasesService) {}

  @AdviserScoped()
  @Get('aliases')
  list(@Scope() scope: OwnerScope, @Query('kind') kind?: string) {
    return this.aliases.list(scope.adviserId, kind);
  }

  @AdviserScoped()
  @Post('aliases')
  @HttpCode(201)
  create(
    @Scope() scope: OwnerScope,
    @Body(new ZodValidationPipe(createAliasSchema)) body: CreateAliasInput,
  ) {
    return this.aliases.create(scope.adviserId, body);
  }

  @AdviserScoped()
  @Delete('aliases/:id')
  @HttpCode(204)
  async delete(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number) {
    await this.aliases.delete(scope.adviserId, id);
  }

  @Roles(UserRole.ADMIN)
  @Get('admin/aliases')
  listAdmin(@Query('kind') kind?: string) {
    return this.aliases.listAdmin(kind);
  }

  @Roles(UserRole.ADMIN)
  @Post('admin/aliases/:id/promote')
  @HttpCode(204)
  async promote(@Param('id', ParseIntPipe) id: number) {
    await this.aliases.promote(id);
  }
}
