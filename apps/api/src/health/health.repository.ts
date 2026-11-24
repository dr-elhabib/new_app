import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';

@Injectable()
export class HealthRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async ping(executor: Executor = this.db): Promise<boolean> {
    try {
      await executor.execute(sql`select 1`);
      return true;
    } catch {
      return false;
    }
  }
}
