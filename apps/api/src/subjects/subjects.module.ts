import { Module } from '@nestjs/common';
import { CurriculumService } from './curriculum.service';
import { LevelsController, StreamsController, SubjectsController } from './curriculum.controller';

@Module({
  controllers: [SubjectsController, LevelsController, StreamsController],
  providers: [CurriculumService],
  exports: [CurriculumService],
})
export class SubjectsModule {}
