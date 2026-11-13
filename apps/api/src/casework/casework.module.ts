import { Module } from '@nestjs/common';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DiagnosesController } from './diagnoses.controller';
import { DiagnosesService } from './diagnoses.service';
import { FollowUpsController } from './follow-ups.controller';
import { FollowUpsJob } from './follow-ups.job';
import { FollowUpsService } from './follow-ups.service';
import { InterviewsController } from './interviews.controller';
import { InterviewsService } from './interviews.service';
import { SupportsController } from './supports.controller';

@Module({
  imports: [NotificationsModule, JobsModule],
  controllers: [DiagnosesController, SupportsController, InterviewsController, FollowUpsController],
  providers: [DiagnosesService, InterviewsService, FollowUpsService, FollowUpsJob],
  exports: [DiagnosesService, InterviewsService, FollowUpsService],
})
export class CaseworkModule {}
