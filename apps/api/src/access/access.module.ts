import { Global, Module } from '@nestjs/common';
import { AccessRepository } from './access.repository';
import { SchoolYearService } from './school-year.service';

/** The global guards themselves are registered in AppModule, in order. */
@Global()
@Module({
  providers: [AccessRepository, SchoolYearService],
  exports: [AccessRepository, SchoolYearService],
})
export class AccessModule {}
