import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { CommonModule } from '../common/common.module';
import { GradesModule } from '../grades/grades.module';
import { TasksController } from './tasks.controller';
import { TasksRepository } from './tasks.repository';
import { TasksService } from './tasks.service';
import { StepAutomationListener } from './step-automation.listener';
import { WeekProgramController } from './week-program.controller';
import { WeekProgramRepository } from './week-program.repository';
import { WeekProgramService } from './week-program.service';
import { YearProgramController } from './year-program.controller';
import { YearProgramRepository } from './year-program.repository';
import { YearProgramService } from './year-program.service';

@Module({
  imports: [AccessModule, CommonModule, GradesModule],
  controllers: [YearProgramController, TasksController, WeekProgramController],
  providers: [
    YearProgramRepository,
    YearProgramService,
    TasksRepository,
    TasksService,
    StepAutomationListener,
    WeekProgramRepository,
    WeekProgramService,
  ],
  exports: [YearProgramService, TasksService],
})
export class ProgramsModule {}
