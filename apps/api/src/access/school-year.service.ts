import { Inject, Injectable } from '@nestjs/common';
import { AppError, ErrorCode, resolveCurrentYear, todayInAlgiers } from '@oriachad/shared';
import { and, desc, eq, lt } from 'drizzle-orm';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { schoolYears } from '../db/schema/index';

const CACHE_MS = 60_000;

@Injectable()
export class SchoolYearService {
  private cache: { at: number; today: string; id: number | null } | null = null;

  constructor(@Inject(DB) private readonly db: Database) {}

  /** The school year that is current today in Algeria (cached for a minute). */
  async currentYearId(): Promise<number | null> {
    const today = todayInAlgiers();
    if (this.cache && this.cache.today === today && Date.now() - this.cache.at < CACHE_MS) {
      return this.cache.id;
    }
    const years = await this.db
      .select({
        id: schoolYears.id,
        startsOn: schoolYears.startsOn,
        published: schoolYears.published,
      })
      .from(schoolYears);
    const id = resolveCurrentYear(years, today);
    this.cache = { at: Date.now(), today, id };
    return id;
  }

  /** The published year with the greatest endsOn before the current year's startsOn. */
  async previousYearId(): Promise<number | null> {
    const currentId = await this.currentYearId();
    if (!currentId) return null;

    const [current] = await this.db
      .select({ startsOn: schoolYears.startsOn })
      .from(schoolYears)
      .where(eq(schoolYears.id, currentId))
      .limit(1);

    if (!current) return null;

    const [prev] = await this.db
      .select({ id: schoolYears.id })
      .from(schoolYears)
      .where(
        and(
          eq(schoolYears.published, true),
          lt(schoolYears.endsOn, current.startsOn),
        ),
      )
      .orderBy(desc(schoolYears.endsOn))
      .limit(1);

    return prev ? prev.id : null;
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
    const [row] = await this.db
      .select({ id: schoolYears.id, published: schoolYears.published })
      .from(schoolYears)
      .where(eq(schoolYears.id, requested))
      .limit(1);
    if (!row || !row.published) throw new AppError(ErrorCode.NOT_FOUND);
    return { yearId: row.id, readOnly: row.id !== current };
  }
}
