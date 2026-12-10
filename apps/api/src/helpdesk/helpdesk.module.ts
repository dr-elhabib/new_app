import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { FilesModule } from '../files/files.module';
import { JobsModule } from '../jobs/jobs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { HelpdeskAdminChatController } from './admin-chat.controller';
import { HelpdeskAdminReportsController } from './admin-reports.controller';
import { HelpdeskChatController } from './chat.controller';
import { HelpdeskChatRepository } from './chat.repository';
import { HelpdeskChatService } from './chat.service';
import { HelpdeskConfig } from './helpdesk-config';
import { HelpdeskFilesService } from './helpdesk-files.service';
import { HelpdeskJobs } from './helpdesk.jobs';
import { HelpdeskReportsController } from './reports.controller';
import { HelpdeskReportsRepository } from './reports.repository';
import { HelpdeskReportsService } from './reports.service';

@Module({
  imports: [FilesModule, NotificationsModule, AdminModule, JobsModule],
  controllers: [
    HelpdeskReportsController,
    HelpdeskAdminReportsController,
    HelpdeskChatController,
    HelpdeskAdminChatController,
  ],
  providers: [
    HelpdeskConfig,
    HelpdeskFilesService,
    HelpdeskReportsRepository,
    HelpdeskReportsService,
    HelpdeskChatRepository,
    HelpdeskChatService,
    HelpdeskJobs,
  ],
})
export class HelpdeskModule {}
