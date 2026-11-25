import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { files } from '../db/schema/index';

export type FileDbRow = typeof files.$inferSelect;

@Injectable()
export class FilesRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async insert(executor: Executor = this.db, values: typeof files.$inferInsert): Promise<FileDbRow | null> {
    const [row] = await executor.insert(files).values(values).returning();
    return row ?? null;
  }

  async findById(executor: Executor = this.db, id: number): Promise<FileDbRow | null> {
    const [row] = await executor.select().from(files).where(eq(files.id, id)).limit(1);
    return row ?? null;
  }
}
