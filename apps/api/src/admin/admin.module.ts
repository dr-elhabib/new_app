import { forwardRef, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CardsModule } from '../cards/cards.module';
import { CaseworkModule } from '../casework/casework.module';
import { CommonModule } from '../common/common.module';
import { FilesModule } from '../files/files.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminAuditLogController } from './audit-log.controller';
import { AdminDiagnosesController } from './diagnoses.controller';
import { AdminDiagnosesService } from './diagnoses.service';
import { AdminDiagnosisResourcesController } from './diagnosis-resources.controller';
import { DiagnosisResourcesRepository } from './diagnosis-resources.repository';
import { DiagnosisResourcesService } from './diagnosis-resources.service';
import { CardLookupsController } from './card-lookups.controller';
import { CardLookupsRepository } from './card-lookups.repository';
import { CardLookupsService } from './card-lookups.service';
import { MembersController } from './members.controller';
import { MembersRepository } from './members.repository';
import { MembersService } from './members.service';
import { ReferenceCardsController } from './reference-cards.controller';
import { ReferenceCardsRepository } from './reference-cards.repository';
import { ReferenceCardsService } from './reference-cards.service';
import { SchoolYearsAdminController } from './school-years.controller';
import { SchoolYearsAdminRepository } from './school-years.repository';
import { SchoolYearsAdminService } from './school-years.service';
import { AnnouncementsAdminController } from './announcements.controller';
import { AnnouncementsAdminRepository } from './announcements.repository';
import { AnnouncementsAdminService } from './announcements.service';
import { DevTodosAdminController } from './dev-todos.controller';
import { DevTodosAdminRepository } from './dev-todos.repository';
import { DevTodosAdminService } from './dev-todos.service';

@Module({
  imports: [AuthModule, CommonModule, FilesModule, NotificationsModule, forwardRef(() => CaseworkModule), CardsModule],
  controllers: [
    MembersController,
    SchoolYearsAdminController,
    ReferenceCardsController,
    AdminDiagnosesController,
    AdminAuditLogController,
    AdminDiagnosisResourcesController,
    CardLookupsController,
    AnnouncementsAdminController,
    DevTodosAdminController,
  ],
  providers: [
    MembersRepository,
    MembersService,
    SchoolYearsAdminRepository,
    SchoolYearsAdminService,
    ReferenceCardsRepository,
    ReferenceCardsService,
    AdminDiagnosesService,
    DiagnosisResourcesRepository,
    DiagnosisResourcesService,
    CardLookupsRepository,
    CardLookupsService,
    AnnouncementsAdminRepository,
    AnnouncementsAdminService,
    DevTodosAdminRepository,
    DevTodosAdminService,
  ],
  exports: [
    MembersService,
    SchoolYearsAdminService,
    ReferenceCardsService,
    AdminDiagnosesService,
    DiagnosisResourcesService,
    CardLookupsRepository,
    CardLookupsService,
    AnnouncementsAdminRepository,
    AnnouncementsAdminService,
    DevTodosAdminRepository,
    DevTodosAdminService,
  ],
})
export class AdminModule {}


