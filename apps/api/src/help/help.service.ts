import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  type AboutInfo,
  AppError,
  type ChangelogEntry,
  ErrorCode,
  type HelpArticleInput,
  type HelpArticleView,
  normalizeArabic,
} from '@oriachad/shared';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AuditService } from '../common/audit.service';
import { UnitOfWork } from '../db/unit-of-work';
import { HelpRepository, toHelpArticleView } from './help.repository';

/**
 * Where the changelog lives: CHANGELOG_PATH, else docs/CHANGELOG.ar.json in the
 * repository (apps/api/{src,dist}/help → four levels up). A missing file means
 * no entries, never an error.
 */
function loadChangelog(): ChangelogEntry[] {
  const path = process.env.CHANGELOG_PATH ?? resolve(__dirname, '../../../../docs/CHANGELOG.ar.json');
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as ChangelogEntry[];
  } catch {
    return [];
  }
}

function loadVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8')) as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

@Injectable()
export class HelpService implements OnModuleInit {
  private changelog: ChangelogEntry[] = [];
  private version = '0.0.0';

  constructor(
    private readonly uow: UnitOfWork,
    private readonly repo: HelpRepository,
    private readonly audit: AuditService,
  ) {}

  onModuleInit(): void {
    this.changelog = loadChangelog();
    this.version = loadVersion();
  }

  about(): AboutInfo {
    return { version: this.version, builtAt: process.env.BUILD_TIME ?? null, changelog: this.changelog };
  }

  async byScreenKey(screenKey: string): Promise<HelpArticleView> {
    const row = await this.repo.findByScreenKey(this.repo.executor, screenKey);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return toHelpArticleView(row);
  }

  /** Title, body and keywords, compared after Arabic normalisation (alef, hamza, diacritics). */
  async search(q: string, category?: string): Promise<HelpArticleView[]> {
    const needle = normalizeArabic(q);
    if (!needle) return [];
    const rows = await this.repo.listAll(this.repo.executor, category);
    const scored = rows
      .map((r) => {
        const title = normalizeArabic(r.titleAr);
        const keywords = normalizeArabic(r.keywords.join(' '));
        const body = normalizeArabic(r.bodyMd);
        const score =
          (title.includes(needle) ? 3 : 0) +
          (keywords.includes(needle) ? 2 : 0) +
          (body.includes(needle) ? 1 : 0);
        return { r, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    return scored.map((x) => toHelpArticleView(x.r));
  }

  async list(category?: string): Promise<HelpArticleView[]> {
    const rows = await this.repo.listAll(this.repo.executor, category);
    return rows.map(toHelpArticleView);
  }

  async adminList(
    q?: string,
    type?: string,
    sortBy?: string,
    sortOrder?: 'asc' | 'desc',
  ): Promise<HelpArticleView[]> {
    const rows = await this.repo.adminList(this.repo.executor, q, type, sortBy, sortOrder);
    return rows.map(toHelpArticleView);
  }

  async create(input: HelpArticleInput): Promise<HelpArticleView> {
    await this.assertFree(input);
    const row = await this.uow.execute(async (tx) => {
      const created = await this.repo.insert(tx, {
        ...input,
        screenKey: input.screenKey ?? null,
        supportUrl: input.supportUrl?.trim() || null,
      });
      await this.audit.record(tx, {
        actorUserId: null,
        action: 'HELP_ARTICLE_CREATED',
        targetType: 'help_article',
        targetId: String(created.id),
      });
      return created;
    });
    return toHelpArticleView(row);
  }

  async update(id: number, input: HelpArticleInput): Promise<HelpArticleView> {
    await this.find(id);
    await this.assertFree(input, id);
    const row = await this.uow.execute(async (tx) => {
      const updated = await this.repo.update(tx, id, {
        ...input,
        screenKey: input.screenKey ?? null,
        supportUrl: input.supportUrl?.trim() || null,
      });
      await this.audit.record(tx, {
        actorUserId: null,
        action: 'HELP_ARTICLE_UPDATED',
        targetType: 'help_article',
        targetId: String(id),
      });
      return updated;
    });
    return toHelpArticleView(row);
  }

  async remove(id: number): Promise<void> {
    await this.find(id);
    await this.uow.execute(async (tx) => {
      await this.repo.remove(tx, id);
      await this.audit.record(tx, {
        actorUserId: null,
        action: 'HELP_ARTICLE_DELETED',
        targetType: 'help_article',
        targetId: String(id),
      });
    });
  }

  private async find(id: number) {
    const row = await this.repo.findById(this.repo.executor, id);
    if (!row) throw new AppError(ErrorCode.NOT_FOUND);
    return row;
  }

  /** slug and screenKey are unique; a clash is a 409, not a database error. */
  private async assertFree(input: HelpArticleInput, selfId?: number): Promise<void> {
    const clash = (await this.repo.listAll(this.repo.executor)).find(
      (r) =>
        r.id !== selfId &&
        (r.slug === input.slug || (input.screenKey != null && r.screenKey === input.screenKey)),
    );
    if (clash) throw new AppError(ErrorCode.CONFLICT);
  }
}
