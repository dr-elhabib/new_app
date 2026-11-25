import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { AboutController, AdminHelpController, HelpController } from './help.controller';
import { HelpRepository } from './help.repository';
import { HelpService } from './help.service';

@Module({
  imports: [AccessModule],
  controllers: [HelpController, AdminHelpController, AboutController],
  providers: [HelpRepository, HelpService],
  exports: [HelpRepository, HelpService],
})
export class HelpModule {}
