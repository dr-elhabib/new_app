import { Injectable } from '@nestjs/common';
import { type AuditLogFilterInput, type AuditLogListResponse } from '@oriachad/shared';
import type { Executor } from '../db/client';
import { type AuditEntryInput, AuditRepository } from './audit.repository';

@Injectable()
export class AuditService {
  constructor(private readonly repo: AuditRepository) {}

  record(executor: Executor | undefined, entry: AuditEntryInput): Promise<void> {
    return this.repo.insert(executor ?? this.repo.executor, entry);
  }

  recordBatch(executor: Executor | undefined, entries: AuditEntryInput[]): Promise<void> {
    return this.repo.insertBatch(executor ?? this.repo.executor, entries);
  }

  list(filter: AuditLogFilterInput): Promise<AuditLogListResponse> {
    return this.repo.list(this.repo.executor, filter);
  }
}
