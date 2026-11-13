import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { DiagnosesController } from './diagnoses.controller';
import { DiagnosesService } from './diagnoses.service';
import { SupportsController } from './supports.controller';

@Module({
  imports: [NotificationsModule],
  controllers: [DiagnosesController, SupportsController],
  providers: [DiagnosesService],
  exports: [DiagnosesService],
})
export class CaseworkModule {}
