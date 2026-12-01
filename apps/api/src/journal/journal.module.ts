import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { JournalController } from './journal.controller';
import { JournalRepository } from './journal.repository';
import { OfficialReportRepository } from './official-report.repository';
import { OfficialReportService } from './official-report.service';
import { JournalService } from './journal.service';

@Module({
  imports: [AccessModule],
  controllers: [JournalController],
  providers: [JournalRepository, OfficialReportRepository, JournalService, OfficialReportService],
  exports: [JournalRepository, JournalService],
})
export class JournalModule {}
