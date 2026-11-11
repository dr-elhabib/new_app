import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode, type RunWarning, type Term } from '@oriachad/shared';
import type { z } from 'zod';
import type { OwnerScope } from '../access/scope';
import type { Database } from '../db/client';

export interface RunContext<I = unknown> {
  runId: number;
  scope: OwnerScope;
  term: Term | null;
  inputs: I;
  tx: Database;
  reportProgress(pct: number): Promise<void>;
}

export interface Analysis<I = unknown, R = unknown> {
  code: string;
  inputSchema: z.ZodType<I>;
  run(ctx: RunContext<I>): Promise<{ results: R; warnings: RunWarning[] }>;
}

@Injectable()
export class AnalysisRegistry {
  private readonly analyses = new Map<string, Analysis<unknown, unknown>>();

  register(analysis: Analysis<unknown, unknown>): void {
    this.analyses.set(analysis.code, analysis);
  }

  get(code: string): Analysis<unknown, unknown> {
    const a = this.analyses.get(code);
    if (!a) {
      throw new AppError(ErrorCode.NOT_FOUND);
    }
    return a;
  }

  has(code: string): boolean {
    return this.analyses.has(code);
  }
}
