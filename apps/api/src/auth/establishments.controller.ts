import { Controller, Get, Inject, Query } from '@nestjs/common';
import { type SchoolType } from '@oriachad/shared';
import { and, eq } from 'drizzle-orm';
import { Public } from '../access/decorators';
import type { Database } from '../db/client';
import { DB } from '../db/db.module';
import { establishments } from '../db/schema/index';

@Controller('establishments')
export class EstablishmentsController {
  constructor(@Inject(DB) private readonly db: Database) {}

  @Public()
  @Get('wilayas')
  async getWilayas(): Promise<string[]> {
    const rows = await this.db.selectDistinct({ wilaya: establishments.wilaya }).from(establishments);
    return rows
      .map((r) => r.wilaya)
      .filter((w): w is string => typeof w === 'string' && w.length > 0)
      .sort((a, b) => a.localeCompare(b, 'ar'));
  }

  @Public()
  @Get('communes')
  async getCommunes(@Query('wilaya') wilaya?: string): Promise<string[]> {
    if (!wilaya) return [];
    const rows = await this.db
      .selectDistinct({ commune: establishments.commune })
      .from(establishments)
      .where(eq(establishments.wilaya, wilaya));
    return rows
      .map((r) => r.commune)
      .filter((c): c is string => typeof c === 'string' && c.length > 0)
      .sort((a, b) => a.localeCompare(b, 'ar'));
  }

  @Public()
  @Get()
  async getEstablishments(
    @Query('wilaya') wilaya?: string,
    @Query('commune') commune?: string,
    @Query('schoolType') schoolType?: SchoolType,
  ): Promise<{ id: number; name: string; schoolType: SchoolType }[]> {
    const conditions = [];
    if (wilaya) conditions.push(eq(establishments.wilaya, wilaya));
    if (commune) conditions.push(eq(establishments.commune, commune));
    if (schoolType) conditions.push(eq(establishments.schoolType, schoolType));

    const rows = await this.db
      .select({
        id: establishments.id,
        name: establishments.name,
        schoolType: establishments.schoolType,
      })
      .from(establishments)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return rows.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }
}
