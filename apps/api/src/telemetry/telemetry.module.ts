import { Global, Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { TelemetryAdminController } from './admin.controller';
import { ClientErrorsController } from './client-errors.controller';
import { ErrorsService } from './errors.service';
import { UsageService } from './usage.service';

@Global()
@Module({
  imports: [DbModule],
  controllers: [TelemetryAdminController, ClientErrorsController],
  providers: [UsageService, ErrorsService],
  exports: [UsageService, ErrorsService],
})
export class TelemetryModule {}
