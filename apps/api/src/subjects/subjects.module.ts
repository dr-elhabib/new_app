import { Module } from '@nestjs/common';
import { LevelsController, StreamsController, SubjectsController } from './curriculum.controller';
import { CurriculumRepository } from './curriculum.repository';
import { CurriculumService } from './curriculum.service';
import { AdminSpecialtiesController, SpecialtiesController } from './specialties.controller';
import { SpecialtiesRepository } from './specialties.repository';
import { SpecialtiesService } from './specialties.service';

@Module({
  controllers: [
    SubjectsController,
    LevelsController,
    StreamsController,
    SpecialtiesController,
    AdminSpecialtiesController,
  ],
  providers: [CurriculumRepository, CurriculumService, SpecialtiesRepository, SpecialtiesService],
  exports: [CurriculumRepository, CurriculumService, SpecialtiesRepository, SpecialtiesService],
})
export class SubjectsModule {}
