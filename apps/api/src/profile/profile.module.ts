import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { ProfileController } from './profile.controller';
import { ProfileRepository } from './profile.repository';
import { ProfileService } from './profile.service';
import { StaffController } from './staff.controller';

@Module({
  imports: [AccessModule],
  controllers: [ProfileController, StaffController],
  providers: [ProfileRepository, ProfileService],
  exports: [ProfileRepository, ProfileService],
})
export class ProfileModule {}
