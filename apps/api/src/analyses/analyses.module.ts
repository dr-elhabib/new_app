import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { CaseworkModule } from '../casework/casework.module';
import { PastSchoolingController } from './past-schooling/past-schooling.controller';
import { PastSchoolingService } from './past-schooling/past-schooling.service';
import { RulesController } from './rules.controller';
import { RulesService } from './rules.service';

@Module({
  imports: [AccessModule, CaseworkModule],
  controllers: [RulesController, PastSchoolingController],
  providers: [RulesService, PastSchoolingService],
  exports: [RulesService],
})
export class AnalysesModule {}
