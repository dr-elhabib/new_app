import { Global, Module, type OnModuleDestroy } from '@nestjs/common';
import { loadEnv } from '../config/env';
import { closeDb, createDb, type Database } from './client';

/** DI token for the Drizzle database handle. Inject with `@Inject(DB)`. */
export const DB = Symbol('DB');

@Global()
@Module({
  providers: [
    {
      provide: DB,
      useFactory: (): Database => createDb(loadEnv().DATABASE_URL).db,
    },
  ],
  exports: [DB],
})
export class DbModule implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    await closeDb();
  }
}
