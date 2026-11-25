import { Global, Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { TelemetryAdminController } from './admin.controller';
import { ClientErrorsController } from './client-errors.controller';
import { ErrorsService } from './errors.service';
import { TelemetryRepository } from './telemetry.repository';
import { UsageService } from './usage.service';

@Global()
@Module({
  imports: [DbModule],
  controllers: [TelemetryAdminController, ClientErrorsController],
  providers: [TelemetryRepository, UsageService, ErrorsService],
  exports: [TelemetryRepository, UsageService, ErrorsService],
})
export class TelemetryModule {}
