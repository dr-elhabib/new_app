import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Database, Executor } from '../db/client';
import { DB } from '../db/db.module';
import { authCodes, establishments, files, refreshTokens, users } from '../db/schema/index';

export type AuthUserRow = typeof users.$inferSelect;
export type RefreshTokenRow = typeof refreshTokens.$inferSelect;
export type AuthCodeRow = typeof authCodes.$inferSelect;

@Injectable()
export class AuthRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  get executor(): Database {
    return this.db;
  }

  async findUserByEmail(executor: Executor = this.db, email: string): Promise<AuthUserRow | null> {
    const [user] = await executor.select().from(users).where(eq(users.email, email)).limit(1);
    return user ?? null;
  }

  async findUserById(executor: Executor = this.db, id: number): Promise<AuthUserRow | null> {
    const [user] = await executor.select().from(users).where(eq(users.id, id)).limit(1);
    return user ?? null;
  }

  async insertUser(executor: Executor, values: typeof users.$inferInsert): Promise<AuthUserRow | null> {
    const [row] = await executor.insert(users).values(values).returning();
    return row ?? null;
  }

  async updateUser(
    executor: Executor,
    userId: number,
    values: Partial<typeof users.$inferInsert>,
  ): Promise<void> {
    await executor.update(users).set(values).where(eq(users.id, userId));
  }

  async findRefreshTokenByHash(
    executor: Executor = this.db,
    tokenHash: string,
  ): Promise<RefreshTokenRow | null> {
    const [row] = await executor
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);
    return row ?? null;
  }

  async rotateRefreshToken(executor: Executor, id: number, now: Date): Promise<RefreshTokenRow[]> {
    return executor
      .update(refreshTokens)
      .set({ revokedAt: now, replacedAt: now })
      .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.revokedAt)))
      .returning();
  }

  async insertRefreshToken(executor: Executor, values: typeof refreshTokens.$inferInsert): Promise<void> {
    await executor.insert(refreshTokens).values(values);
  }

  async revokeAllForUser(executor: Executor = this.db, userId: number): Promise<void> {
    await executor
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  }

  async revokeFamily(executor: Executor = this.db, familyId: string): Promise<void> {
    await executor
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
  }

  async findLatestAuthCode(
    executor: Executor = this.db,
    userId: number,
    purpose: string,
    unconsumedOnly = false,
  ): Promise<AuthCodeRow | null> {
    const conditions = [eq(authCodes.userId, userId), eq(authCodes.purpose, purpose)];
    if (unconsumedOnly) conditions.push(isNull(authCodes.consumedAt));
    const [row] = await executor
      .select()
      .from(authCodes)
      .where(and(...conditions))
      .orderBy(desc(authCodes.createdAt), desc(authCodes.id))
      .limit(1);
    return row ?? null;
  }

  async consumePendingAuthCodes(
    executor: Executor,
    userId: number,
    purpose: string,
    now: Date,
  ): Promise<void> {
    await executor
      .update(authCodes)
      .set({ consumedAt: now })
      .where(
        and(eq(authCodes.userId, userId), eq(authCodes.purpose, purpose), isNull(authCodes.consumedAt)),
      );
  }

  async insertAuthCode(executor: Executor, values: typeof authCodes.$inferInsert): Promise<void> {
    await executor.insert(authCodes).values(values);
  }

  async updateAuthCode(
    executor: Executor,
    id: number,
    values: Partial<typeof authCodes.$inferInsert>,
  ): Promise<void> {
    await executor.update(authCodes).set(values).where(eq(authCodes.id, id));
  }

  async findEstablishmentById(executor: Executor = this.db, id: number) {
    const [est] = await executor.select().from(establishments).where(eq(establishments.id, id)).limit(1);
    return est ?? null;
  }

  async findOwnedAttestationFile(executor: Executor = this.db, fileId: number, ownerUserId: number) {
    const [file] = await executor
      .select()
      .from(files)
      .where(
        and(eq(files.id, fileId), eq(files.ownerUserId, ownerUserId), eq(files.kind, 'ATTESTATION')),
      )
      .limit(1);
    return file ?? null;
  }
}
