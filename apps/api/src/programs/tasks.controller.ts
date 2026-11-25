import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post } from '@nestjs/common';
import {
  type StepDoneInput,
  stepDoneSchema,
  type TaskDoneInput,
  taskDoneSchema,
  type TaskView,
} from '@oriachad/shared';
import { AdviserScoped, AllowPreviousYear, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TasksService } from './tasks.service';

/** A task is a program item being done (2.16); `:id` is the program item id. */
@AdviserScoped()
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get(':id')
  @AllowPreviousYear()
  get(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<TaskView> {
    return this.tasks.get(scope, id);
  }

  @Post(':id/start')
  @HttpCode(HttpStatus.OK)
  start(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<TaskView> {
    return this.tasks.start(scope, id);
  }

  @Post(':id/steps/:position/done')
  @HttpCode(HttpStatus.OK)
  stepDone(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Param('position', ParseIntPipe) position: number,
    @Body(new ZodValidationPipe(stepDoneSchema)) body: StepDoneInput,
  ): Promise<TaskView> {
    return this.tasks.stepDone(scope, id, position, body);
  }

  @Post(':id/steps/:position/undo')
  @HttpCode(HttpStatus.OK)
  stepUndo(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Param('position', ParseIntPipe) position: number,
  ): Promise<TaskView> {
    return this.tasks.stepUndo(scope, id, position);
  }

  @Post(':id/steps/:position/track-download')
  @HttpCode(HttpStatus.OK)
  trackDownload(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Param('position', ParseIntPipe) position: number,
  ): Promise<TaskView> {
    return this.tasks.trackDownload(scope, id, position);
  }

  @Post(':id/done')
  @HttpCode(HttpStatus.OK)
  done(
    @Scope() scope: OwnerScope,
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(taskDoneSchema)) body: TaskDoneInput,
  ): Promise<TaskView> {
    return this.tasks.done(scope, id, body);
  }

  @Post(':id/reopen')
  @HttpCode(HttpStatus.OK)
  reopen(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number): Promise<TaskView> {
    return this.tasks.reopen(scope, id);
  }
}
