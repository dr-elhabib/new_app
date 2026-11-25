import { Injectable } from '@nestjs/common';
import { AppError, ErrorCode, resolveCurrentYear, todayInAlgiers } from '@oriachad/shared';
import { AccessRepository } from './access.repository';

const CACHE_MS = 60_000;

@Injectable()
export class SchoolYearService {
  private cache: { at: number; today: string; id: number | null } | null = null;

  constructor(private readonly repo: AccessRepository) {}

  /** The school year that is current today in Algeria (cached for a minute). */
  async currentYearId(): Promise<number | null> {
    const today = todayInAlgiers();
    if (this.cache && this.cache.today === today && Date.now() - this.cache.at < CACHE_MS) {
      return this.cache.id;
    }
    const years = await this.repo.listYearStarts(this.repo.executor);
    const id = resolveCurrentYear(years, today);
    this.cache = { at: Date.now(), today, id };
    return id;
  }

  /** The published year with the greatest order before the given year's (or current year's) order. */
  async previousYearId(forYearId?: number): Promise<number | null> {
    const targetId = forYearId ?? (await this.currentYearId());
    if (!targetId) return null;

    const order = await this.repo.findYearOrder(this.repo.executor, targetId);
    if (order === null) return null;

    return this.repo.findPreviousPublishedYearId(this.repo.executor, order);
  }

  /** Forget the cached current year (after the admin publishes a year; used by tests). */
  invalidate(): void {
    this.cache = null;
  }

  /**
   * The year a request works on: the `x-school-year` header, or the current
   * year. Any year other than the current one is read-only.
   */
  async resolveRequestedYear(
    header: string | undefined,
  ): Promise<{ yearId: number; readOnly: boolean }> {
    const current = await this.currentYearId();
    if (header === undefined || header === '') {
      if (current === null) throw new AppError(ErrorCode.NO_SCHOOL_YEAR);
      return { yearId: current, readOnly: false };
    }
    const requested = Number(header);
    if (!Number.isInteger(requested) || requested <= 0) throw new AppError(ErrorCode.NOT_FOUND);
    const row = await this.repo.findYearPublished(this.repo.executor, requested);
    if (!row || !row.published) throw new AppError(ErrorCode.NOT_FOUND);
    return { yearId: row.id, readOnly: row.id !== current };
  }
}
