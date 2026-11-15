import { forwardRef, Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DiagnosesController } from './diagnoses.controller';
import { DiagnosesService } from './diagnoses.service';
import { FollowUpsController } from './follow-ups.controller';
import { FollowUpsJob } from './follow-ups.job';
import { FollowUpsService } from './follow-ups.service';
import { GroupsController } from './groups.controller';
import { GroupsService } from './groups.service';
import { InterviewsController } from './interviews.controller';
import { InterviewsService } from './interviews.service';
import { SupportsController } from './supports.controller';

@Module({
  imports: [NotificationsModule, JobsModule, forwardRef(() => AdminModule)],
  controllers: [DiagnosesController, SupportsController, InterviewsController, FollowUpsController, GroupsController],
  providers: [DiagnosesService, InterviewsService, FollowUpsService, FollowUpsJob, GroupsService],
  exports: [DiagnosesService, InterviewsService, FollowUpsService, GroupsService],
})
export class CaseworkModule {}
