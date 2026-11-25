import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { AliasesController } from './aliases.controller';
import { AliasesRepository } from './aliases.repository';
import { AliasesService } from './aliases.service';

@Module({
  imports: [DbModule],
  controllers: [AliasesController],
  providers: [AliasesRepository, AliasesService],
  exports: [AliasesRepository, AliasesService],
})
export class AliasesModule {}
