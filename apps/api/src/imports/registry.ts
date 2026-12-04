import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode, type ImportDefinition, type RowIssue, type SpecialtyNotice } from '@oriachad/shared';
import type { ZodType } from 'zod';
import type { OwnerScope } from '../access/scope';
import type { AliasesService } from '../aliases/aliases.service';
import type { Database } from '../db/client';

export interface ImportContext<Options = unknown> {
  scope: OwnerScope;
  aliases: AliasesService;
  options?: Options;
}

export interface ApiImportDefinition<Row = unknown, Options = unknown>
  extends ImportDefinition<Row> {
  allowPreviousYear?: boolean;
  optionsSchema?: ZodType<Options>;
  resolve?(
    rows: Array<{ row: number; value: Row }>,
    ctx: ImportContext<Options>,
  ): Promise<RowIssue[]>;
  commit(
    rows: Row[],
    ctx: ImportContext<Options> & { tx: Database },
  ): Promise<{ committed: number; notices?: SpecialtyNotice[] }>;
}

@Injectable()
export class ImportRegistry {
  private readonly definitions = new Map<string, ApiImportDefinition<unknown, unknown>>();

  register(def: ApiImportDefinition<unknown, unknown>): void {
    this.definitions.set(def.kind, def);
  }

  get(kind: string): ApiImportDefinition<unknown, unknown> {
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
