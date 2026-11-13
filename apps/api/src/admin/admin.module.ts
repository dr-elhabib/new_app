import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CardsModule } from '../cards/cards.module';
import { CaseworkModule } from '../casework/casework.module';
import { CommonModule } from '../common/common.module';
import { AdminDiagnosesController } from './diagnoses.controller';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { ReferenceCardsController } from './reference-cards.controller';
import { ReferenceCardsService } from './reference-cards.service';
import { SchoolYearsAdminController } from './school-years.controller';
import { SchoolYearsAdminService } from './school-years.service';

@Module({
  imports: [AuthModule, CommonModule, CaseworkModule, CardsModule],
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
  ],
  exports: [MembersService, SchoolYearsAdminService, ReferenceCardsService],
})
export class AdminModule {}


