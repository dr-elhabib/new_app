import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './auth.guard';
import { CsrfGuard } from './csrf.guard';
import { SchoolYearService } from './school-year.service';

/**
 * Global guards run in registration order: CSRF header first, then auth.
 * (The rate limiter, registered in AppModule before this module, runs first.)
 */
@Global()
@Module({
  providers: [
    SchoolYearService,
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [SchoolYearService],
})
export class AccessModule {}
