import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { CaseworkModule } from '../casework/casework.module';
import { GradesModule } from '../grades/grades.module';
import { ProgramsModule } from '../programs/programs.module';
import { DashboardController } from './dashboard.controller';
import { DashboardRepository } from './dashboard.repository';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [AccessModule, CaseworkModule, GradesModule, ProgramsModule],
  controllers: [DashboardController],
  providers: [DashboardRepository, DashboardService],
})
export class DashboardModule {}
