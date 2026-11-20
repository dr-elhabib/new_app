import { Controller, Get, Query } from '@nestjs/common';
import {
  type AuthPrincipal,
  type LevelRow,
  type SchoolType,
  type StreamRow,
  type SubjectRow,
  UserRole,
} from '@oriachad/shared';
import { CurrentUser, Roles } from '../access/decorators';
import { CurriculumService } from './curriculum.service';

@Controller('subjects')
export class SubjectsController {
  constructor(private readonly curriculumService: CurriculumService) {}

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Get()
  async list(
    @CurrentUser() principal: AuthPrincipal,
    @Query('schoolType') schoolType?: SchoolType,
    @Query('level') level?: string,
    @Query('stream') stream?: string,
  ): Promise<SubjectRow[]> {
    const effectiveType = schoolType || (principal.schoolType as SchoolType | undefined);
    return this.curriculumService.listSubjects({
      schoolType: effectiveType,
      level,
      stream,
    });
  }
}

@Controller('levels')
export class LevelsController {
  constructor(private readonly curriculumService: CurriculumService) {}

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Get()
  async list(
    @CurrentUser() principal: AuthPrincipal,
    @Query('schoolType') schoolType?: SchoolType,
  ): Promise<LevelRow[]> {
    const effectiveType = schoolType || (principal.schoolType as SchoolType | undefined);
    return this.curriculumService.listLevels(effectiveType);
  }
}

@Controller('streams')
export class StreamsController {
  constructor(private readonly curriculumService: CurriculumService) {}

  @Roles(UserRole.ADVISER, UserRole.ADMIN)
  @Get()
  async list(
    @CurrentUser() principal: AuthPrincipal,
    @Query('schoolType') schoolType?: SchoolType,
    @Query('level') level?: string,
  ): Promise<StreamRow[]> {
    const effectiveType = schoolType || (principal.schoolType as SchoolType | undefined);
    return this.curriculumService.listStreams({
      schoolType: effectiveType,
      level,
    });
  }
}
