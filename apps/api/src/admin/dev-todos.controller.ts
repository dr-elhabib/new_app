import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type AuthPrincipal,
  type DevTodoCreateInput,
  type DevTodoDetailView,
  type DevTodoListQueryInput,
  type DevTodoListResponse,
  type DevTodoSpawnBugInput,
  type DevTodoTransitionInput,
  type DevTodoUpdateInput,
  UserRole,
  devTodoCreateSchema,
  devTodoListQuerySchema,
  devTodoSpawnBugSchema,
  devTodoTransitionSchema,
  devTodoUpdateSchema,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DevTodosAdminService } from './dev-todos.service';

@Roles(UserRole.ADMIN)
@Controller('admin/dev-todos')
export class DevTodosAdminController {
  constructor(private readonly service: DevTodosAdminService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(devTodoListQuerySchema)) query: DevTodoListQueryInput,
  ): Promise<DevTodoListResponse> {
    return this.service.list(query);
  }

  @Get(':id')
  getById(@Param('id', ParseIntPipe) id: number): Promise<DevTodoDetailView> {
    return this.service.getById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(devTodoCreateSchema)) body: DevTodoCreateInput,
  ): Promise<DevTodoDetailView> {
    return this.service.create(actor.userId, body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(devTodoUpdateSchema)) body: DevTodoUpdateInput,
  ): Promise<DevTodoDetailView> {
    return this.service.update(id, body);
  }

  @Post(':id/transition')
  @HttpCode(HttpStatus.OK)
  transition(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(devTodoTransitionSchema)) body: DevTodoTransitionInput,
  ): Promise<DevTodoDetailView> {
    return this.service.transition(id, actor.userId, body);
  }

  @Post(':id/bugs')
  @HttpCode(HttpStatus.CREATED)
  spawnBug(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthPrincipal,
    @Body(new ZodValidationPipe(devTodoSpawnBugSchema)) body: DevTodoSpawnBugInput,
  ): Promise<DevTodoDetailView> {
    return this.service.spawnBug(id, actor.userId, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.service.remove(id);
  }
}
