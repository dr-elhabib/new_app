import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { SchoolYearsAdminController } from './school-years.controller';
import { SchoolYearsAdminService } from './school-years.service';

@Module({
  imports: [AuthModule],
  controllers: [MembersController, SchoolYearsAdminController],
  providers: [MembersService, SchoolYearsAdminService],
  exports: [MembersService, SchoolYearsAdminService],
})
export class AdminModule {}


