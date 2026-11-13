import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module';
import { YearProgramController } from './year-program.controller';
import { YearProgramService } from './year-program.service';

@Module({
  imports: [AccessModule],
  controllers: [YearProgramController],
  providers: [YearProgramService],
  exports: [YearProgramService],
})
export class ProgramsModule {}
