import { Inject, Injectable } from '@nestjs/common';
import type { Database, Transaction } from './client';
import { DB } from './token';

@Injectable()
export class UnitOfWork {
  constructor(@Inject(DB) private readonly database: Database) {}

  /**
   * Run an atomic unit of work inside a single database transaction.
   * Commits all-or-nothing; any throw automatically rolls back.
   */
  async execute<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.database.transaction(work);
  }

  /**
   * Database client for direct non-transactional queries.
   */
  get db(): Database {
    return this.database;
  }
}
