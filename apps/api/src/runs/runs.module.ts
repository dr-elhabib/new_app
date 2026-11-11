import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AnalysisRegistry } from './registry';
import { RunsController } from './runs.controller';
import { RunsService } from './runs.service';

@Module({
  imports: [DbModule, JobsModule, NotificationsModule],
  controllers: [RunsController],
  providers: [AnalysisRegistry, RunsService],
  exports: [AnalysisRegistry, RunsService],
})
export class RunsModule {}
