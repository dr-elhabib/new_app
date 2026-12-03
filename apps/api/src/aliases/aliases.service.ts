import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode, normalizeArabic } from '@oriachad/shared';
import { AuditService } from '../common/audit.service';
import type { Executor } from '../db/client';
import { UnitOfWork } from '../db/unit-of-work';
import { cleanSubjectHeader } from '../subjects/subject-resolver';
import { AliasesRepository } from './aliases.repository';

export interface CreateAliasInput {
  kind: string;
  raw: string;
  canonical: string;
}

@Injectable()
export class AliasesService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: AliasesRepository,
    private readonly audit: AuditService,
  ) {}

  async resolve(
    adviserId: number,
    kind: string,
    raw: string,
    executor: Executor = this.repo.executor,
  ): Promise<string | null> {
    const rows = await this.repo.findMatchingAliases(
      executor,
      adviserId,
      kind,
      normalizeArabic(raw),
    );
    const personal = rows.find((r) => r.adviserId === adviserId);
    if (personal) return personal.canonical;
    const global = rows.find((r) => r.adviserId === null);
    return global ? global.canonical : null;
  }

  async resolveMany(
    adviserId: number,
    kind: string,
    raws: string[],
    executor: Executor = this.repo.executor,
  ): Promise<Map<string, string>> {
    const result = new Map<string, string>();
    if (raws.length === 0) return result;

    const normMap = new Map<string, string[]>();
    for (const raw of raws) {
      const norm = normalizeArabic(raw);
      const list = normMap.get(norm) ?? [];
      list.push(raw);
      normMap.set(norm, list);
    }

    const rows = await this.repo.findMatchingAliasesBatch(
      executor,
      adviserId,
      kind,
      Array.from(normMap.keys()),
    );

    const byNorm = new Map<string, typeof rows>();
    for (const row of rows) {
      const list = byNorm.get(row.rawNormalized) ?? [];
      list.push(row);
      byNorm.set(row.rawNormalized, list);
    }

    for (const [norm, rawList] of normMap.entries()) {
      const candidates = byNorm.get(norm) ?? [];
      const chosen =
        candidates.find((c) => c.adviserId === adviserId) ??
        candidates.find((c) => c.adviserId === null);
      if (chosen) {
        for (const raw of rawList) result.set(raw, chosen.canonical);
      }
    }

    return result;
  }

  async create(adviserId: number | null, input: CreateAliasInput) {
    const rawForNorm =
      input.kind === 'SUBJECT' ? cleanSubjectHeader(input.raw) || input.raw : input.raw;
    const rawNormalized = normalizeArabic(rawForNorm);
    try {
      const row = await this.repo.insert(this.repo.executor, {
        kind: input.kind,
        rawNormalized,
        canonical: input.canonical.trim(),
        adviserId,
      });
      if (!row) throw new AppError(ErrorCode.UNKNOWN);
      return row;
    } catch (err: unknown) {
      const errorObj = err as { code?: string; message?: string } | null;
      if (
        errorObj?.code === '23505' ||
        errorObj?.message?.includes('label_aliases_unique') ||
        errorObj?.message?.includes('unique')
      ) {
        throw new AppError(ErrorCode.CONFLICT);
      }
      throw err;
    }
  }

  list(adviserId: number, kind?: string) {
    return this.repo.listForAdviser(this.repo.executor, adviserId, kind);
  }

  listAdmin(kind?: string) {
    return this.repo.listAdmin(this.repo.executor, kind);
  }

  async delete(adviserId: number, id: number): Promise<void> {
    const target = await this.repo.findById(this.repo.executor, id);
    if (!target || target.adviserId !== adviserId) throw new AppError(ErrorCode.NOT_FOUND);
    await this.repo.deleteById(this.repo.executor, id);
  }

  async promote(id: number): Promise<void> {
    await this.uow.execute(async (tx) => {
      const source = await this.repo.findById(tx, id);
      if (!source) throw new AppError(ErrorCode.NOT_FOUND);

      const existingGlobal = await this.repo.findGlobal(tx, source.kind, source.rawNormalized);
      if (existingGlobal) {
        await this.repo.updateCanonical(tx, existingGlobal.id, source.canonical);
      } else {
        await this.repo.insert(tx, {
          kind: source.kind,
          rawNormalized: source.rawNormalized,
          canonical: source.canonical,
          adviserId: null,
        });
      }

      await this.audit.record(tx, {
        actorUserId: null,
        action: 'ALIAS_PROMOTED',
        targetType: 'label_alias',
        targetId: String(id),
        meta: JSON.stringify({ kind: source.kind }),
      });
    });
  }
}
