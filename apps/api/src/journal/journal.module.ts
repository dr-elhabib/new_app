import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { JournalController } from './journal.controller';
import { JournalRepository } from './journal.repository';
import { OfficialReportRepository } from './official-report.repository';
import { JournalService } from './journal.service';

@Module({
  imports: [AccessModule],
  controllers: [JournalController],
  providers: [JournalRepository, OfficialReportRepository, JournalService],
  exports: [JournalRepository, JournalService],
})
export class JournalModule {}
