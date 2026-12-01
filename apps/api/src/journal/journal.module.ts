import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { ProfileModule } from '../profile/profile.module';
import { TypstModule } from '../typst/typst.module';
import { JournalController } from './journal.controller';
import { JournalRepository } from './journal.repository';
import { OfficialReportRepository } from './official-report.repository';
import { OfficialReportService } from './official-report.service';
import { JournalService } from './journal.service';
import { TypstReportService } from './typst-report.service';

@Module({
  imports: [AccessModule, ProfileModule, TypstModule],
  controllers: [JournalController],
  providers: [
    JournalRepository,
    OfficialReportRepository,
    JournalService,
    OfficialReportService,
    TypstReportService,
  ],
  exports: [JournalRepository, JournalService],
})
export class JournalModule {}
