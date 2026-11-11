import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { AliasesController } from './aliases.controller';
import { AliasesService } from './aliases.service';

@Module({
  imports: [DbModule],
  controllers: [AliasesController],
  providers: [AliasesService],
  exports: [AliasesService],
})
export class AliasesModule {}
