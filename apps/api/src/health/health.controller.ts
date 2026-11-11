import { Controller, Get, Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { Public } from '../access/decorators';
import { DB } from '../db/db.module';
import type { Database } from '../db/client';

@Controller('health')
export class HealthController {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Liveness + database reachability, for load balancers and CI smoke tests. */
  @Public()
  @Get()
  async check(): Promise<{ status: 'ok'; db: boolean; at: string }> {
    let dbOk = false;
    try {
      await this.db.execute(sql`select 1`);
      dbOk = true;
    } catch {
      dbOk = false;
    }
    return { status: 'ok', db: dbOk, at: new Date().toISOString() };
  }
}
