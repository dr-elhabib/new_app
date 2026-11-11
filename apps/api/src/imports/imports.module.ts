import { Module } from '@nestjs/common';
import { AliasesModule } from '../aliases/aliases.module';
import { DbModule } from '../db/db.module';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';
import { ImportRegistry } from './registry';

@Module({
  imports: [DbModule, AliasesModule],
  controllers: [ImportsController],
  providers: [ImportRegistry, ImportsService],
  exports: [ImportRegistry, ImportsService],
})
export class ImportsModule {}
