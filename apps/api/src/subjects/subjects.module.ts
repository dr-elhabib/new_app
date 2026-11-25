import { Module } from '@nestjs/common';
import { LevelsController, StreamsController, SubjectsController } from './curriculum.controller';
import { CurriculumRepository } from './curriculum.repository';
import { CurriculumService } from './curriculum.service';

@Module({
  controllers: [SubjectsController, LevelsController, StreamsController],
  providers: [CurriculumRepository, CurriculumService],
  exports: [CurriculumRepository, CurriculumService],
})
export class SubjectsModule {}
