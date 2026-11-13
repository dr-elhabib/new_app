import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CaseworkModule } from '../casework/casework.module';
import { CommonModule } from '../common/common.module';
import { AdminDiagnosesController } from './diagnoses.controller';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { ReferenceCardsController } from './reference-cards.controller';
import { CARD_DISTRIBUTOR, ReferenceCardsService } from './reference-cards.service';
import { SchoolYearsAdminController } from './school-years.controller';
import { SchoolYearsAdminService } from './school-years.service';

@Module({
  imports: [AuthModule, CommonModule, CaseworkModule],
  controllers: [
    MembersController,
    SchoolYearsAdminController,
    ReferenceCardsController,
    AdminDiagnosesController,
  ],
  providers: [
    MembersService,
    SchoolYearsAdminService,
    ReferenceCardsService,
    {
      provide: CARD_DISTRIBUTOR,
      useValue: {
        distribute: async () => ({ copied: 0, notified: 0, skipped: 0 }),
      },
    },
  ],
  exports: [MembersService, SchoolYearsAdminService, ReferenceCardsService, CARD_DISTRIBUTOR],
})
export class AdminModule {}


