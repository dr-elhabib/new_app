import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode, type ImportDefinition, type RowIssue } from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';
import type { AliasesService } from '../aliases/aliases.service';
import type { Database } from '../db/client';

export interface ImportContext {
  scope: OwnerScope;
  aliases: AliasesService;
}

export interface ApiImportDefinition<Row = unknown> extends ImportDefinition<Row> {
  allowPreviousYear?: boolean;
  resolve?(rows: Array<{ row: number; value: Row }>, ctx: ImportContext): Promise<RowIssue[]>;
  commit(rows: Row[], ctx: ImportContext & { tx: Database }): Promise<{ committed: number }>;
}


@Injectable()
export class ImportRegistry {
  private readonly definitions = new Map<string, ApiImportDefinition<unknown>>();

  register(def: ApiImportDefinition<unknown>): void {
    this.definitions.set(def.kind, def);
  }

  get(kind: string): ApiImportDefinition<unknown> {
    const def = this.definitions.get(kind);
    if (!def) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    return def;
  }

  has(kind: string): boolean {
    return this.definitions.has(kind);
  }
}
