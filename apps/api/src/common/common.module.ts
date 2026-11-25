import { Global, Module } from '@nestjs/common';
import { AuditRepository } from './audit.repository';
import { AuditService } from './audit.service';
import { AppEvents } from './events.service';
import { StepCheckRegistry } from './step-check-registry';

@Global()
@Module({
  providers: [AppEvents, AuditRepository, AuditService, StepCheckRegistry],
  exports: [AppEvents, AuditRepository, AuditService, StepCheckRegistry],
})
export class CommonModule {}
