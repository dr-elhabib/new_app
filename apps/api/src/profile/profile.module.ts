import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { StudentsModule } from '../students/students.module';
import { ProfileController } from './profile.controller';
import { ProfileRepository } from './profile.repository';
import { ProfileService } from './profile.service';
import { ProfileSpecialtiesController } from './profile-specialties.controller';
import { StaffController } from './staff.controller';

@Module({
  imports: [AccessModule, StudentsModule],
  controllers: [ProfileController, ProfileSpecialtiesController, StaffController],
  providers: [ProfileRepository, ProfileService],
  exports: [ProfileRepository, ProfileService],
})
export class ProfileModule {}
