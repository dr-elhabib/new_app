import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';

@Module({
  imports: [DbModule],
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService],
})
export class FilesModule {}
