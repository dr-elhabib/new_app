import { Global, Module, type OnModuleDestroy } from '@nestjs/common';
import { loadEnv } from '../config/env';
import { closeDb, createDb, type Database } from './client';
import { DB } from './token';
import { UnitOfWork } from './unit-of-work';

export { DB } from './token';

@Global()
@Module({
  providers: [
    {
      provide: DB,
      useFactory: (): Database => createDb(loadEnv()).db,
    },
    UnitOfWork,
  ],
  exports: [DB, UnitOfWork],
})
export class DbModule implements OnModuleDestroy {
  async onModuleDestroy(): Promise<void> {
    await closeDb();
  }
}
