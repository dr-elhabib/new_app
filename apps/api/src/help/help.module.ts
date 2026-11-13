import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { AboutController, AdminHelpController, HelpController } from './help.controller';
import { HelpService } from './help.service';

@Module({
  imports: [AccessModule],
  controllers: [HelpController, AdminHelpController, AboutController],
  providers: [HelpService],
  exports: [HelpService],
})
export class HelpModule {}
