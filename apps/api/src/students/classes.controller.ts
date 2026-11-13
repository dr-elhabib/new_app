import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import type { ClassRow } from '@oriachad/shared';
import { AdviserScoped, Scope } from '../access/decorators';
import type { OwnerScope } from '../access/scope';
import { ClassesService } from './classes.service';

@AdviserScoped()
@Controller('classes')
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}

  @Get()
  async list(@Scope() scope: OwnerScope): Promise<ClassRow[]> {
    return this.classesService.list(scope);
  }

  @Get(':id')
  async get(@Scope() scope: OwnerScope, @Param('id', ParseIntPipe) id: number) {
    return this.classesService.get(scope, id);
  }
}
