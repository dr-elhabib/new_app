import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
import { StaffController } from './staff.controller';

@Module({
  imports: [AccessModule],
  controllers: [ProfileController, StaffController],
  providers: [ProfileService],
  exports: [ProfileService],
})
export class ProfileModule {}
