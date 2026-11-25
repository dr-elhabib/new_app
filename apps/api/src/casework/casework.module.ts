import { forwardRef, Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AttendanceRepository } from './attendance.repository';
import { DiagnosesController } from './diagnoses.controller';
import { DiagnosesRepository } from './diagnoses.repository';
import { DiagnosesService } from './diagnoses.service';
import { FollowUpsController } from './follow-ups.controller';
import { FollowUpsJob } from './follow-ups.job';
import { FollowUpsRepository } from './follow-ups.repository';
import { FollowUpsService } from './follow-ups.service';
import { GroupsController } from './groups.controller';
import { GroupsRepository } from './groups.repository';
import { GroupsService } from './groups.service';
import { InterviewsController } from './interviews.controller';
import { InterviewsRepository } from './interviews.repository';
import { InterviewsService } from './interviews.service';
import { SupportsController } from './supports.controller';

@Module({
  imports: [NotificationsModule, JobsModule, forwardRef(() => AdminModule)],
  controllers: [DiagnosesController, SupportsController, InterviewsController, FollowUpsController, GroupsController],
  providers: [
    AttendanceRepository,
    InterviewsRepository,
    GroupsRepository,
    FollowUpsRepository,
    DiagnosesRepository,
    DiagnosesService,
    InterviewsService,
    FollowUpsService,
    FollowUpsJob,
    GroupsService,
  ],
  exports: [
    AttendanceRepository,
    InterviewsRepository,
    GroupsRepository,
    FollowUpsRepository,
    DiagnosesRepository,
    DiagnosesService,
    InterviewsService,
    FollowUpsService,
    GroupsService,
  ],
})
export class CaseworkModule {}
