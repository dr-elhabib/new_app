import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppErrorFilter } from './common/app-error.filter';
import type { Env } from './config/env';
import { ErrorsService } from './telemetry/errors.service';

/**
 * Wiring shared by main.ts and the test harness, so tests run the app exactly
 * as production does.
 */
export function configureApp(app: INestApplication, env: Env): void {
  app.use(cookieParser());
  app.setGlobalPrefix('api');

  let errorsService: ErrorsService | undefined;
  try {
    errorsService = app.get(ErrorsService);
  } catch {
    // ErrorsService not registered
  }

  app.useGlobalFilters(new AppErrorFilter(errorsService));
  app.enableCors({ origin: env.CORS_ORIGINS, credentials: true });
}
