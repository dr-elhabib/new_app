import { Module } from '@nestjs/common';
import { OrientationAdminController } from './orientation-admin.controller';
import { OrientationAdminRepository } from './orientation-admin.repository';
import { OrientationAdminService } from './orientation-admin.service';

@Module({
  controllers: [OrientationAdminController],
  providers: [OrientationAdminRepository, OrientationAdminService],
  exports: [OrientationAdminRepository, OrientationAdminService],
})
export class OrientationModule {}
