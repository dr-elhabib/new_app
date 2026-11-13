import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { CommonModule } from '../common/common.module';
import { GradesModule } from '../grades/grades.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { WeekProgramController } from './week-program.controller';
import { WeekProgramService } from './week-program.service';
import { YearProgramController } from './year-program.controller';
import { YearProgramService } from './year-program.service';

@Module({
  imports: [AccessModule, CommonModule, GradesModule],
  controllers: [YearProgramController, TasksController, WeekProgramController],
  providers: [YearProgramService, TasksService, WeekProgramService],
  exports: [YearProgramService, TasksService],
})
export class ProgramsModule {}
