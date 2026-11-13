import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { DiagnosesController } from './diagnoses.controller';
import { DiagnosesService } from './diagnoses.service';
import { InterviewsController } from './interviews.controller';
import { InterviewsService } from './interviews.service';
import { SupportsController } from './supports.controller';

@Module({
  imports: [NotificationsModule],
  controllers: [DiagnosesController, SupportsController, InterviewsController],
  providers: [DiagnosesService, InterviewsService],
  exports: [DiagnosesService, InterviewsService],
})
export class CaseworkModule {}
