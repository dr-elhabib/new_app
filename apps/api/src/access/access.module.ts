import { Global, Module } from '@nestjs/common';
import { SchoolYearService } from './school-year.service';

/** The global guards themselves are registered in AppModule, in order. */
@Global()
@Module({
  providers: [SchoolYearService],
  exports: [SchoolYearService],
})
export class AccessModule {}
