import { Global, Module } from '@nestjs/common';
import { AuditRepository } from './audit.repository';
import { AuditService } from './audit.service';
import { AppEvents } from './events.service';

@Global()
@Module({
  providers: [AppEvents, AuditRepository, AuditService],
  exports: [AppEvents, AuditRepository, AuditService],
})
export class CommonModule {}
