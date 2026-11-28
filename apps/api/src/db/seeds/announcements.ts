import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { type ChangelogEntry } from '@oriachad/shared';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../client';
import { announcements } from '../schema/index';

function resolveChangelogPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'docs/CHANGELOG.ar.json'),
    path.resolve(process.cwd(), '../../docs/CHANGELOG.ar.json'),
    path.resolve(__dirname, '../../../../../docs/CHANGELOG.ar.json'),
  ];
  return candidates.find((p) => existsSync(p)) ?? null;
}

/**
 * Seeds release announcements from `docs/CHANGELOG.ar.json` idempotently.
 * Only the latest version is marked active by default; older versions are stored as inactive history.
 */
export async function seedAnnouncements(db: Database): Promise<void> {
  const filePath = resolveChangelogPath();
  if (!filePath) {
    console.warn('docs/CHANGELOG.ar.json not found; skipping announcements seed.');
    return;
  }

  const raw = readFileSync(filePath, 'utf-8');
  const entries = JSON.parse(raw) as ChangelogEntry[];

  for (let idx = 0; idx < entries.length; idx++) {
    const entry = entries[idx]!;
    const versionTag = `v${entry.version}`;

    const existing = await db
      .select({ id: announcements.id })
      .from(announcements)
      .where(and(eq(announcements.kind, 'VERSION'), eq(announcements.versionTag, versionTag)))
      .limit(1);

    if (existing.length > 0) continue;

    await db.insert(announcements).values({
      titleAr: `تحديث المنصة — الإصدار ${entry.version}`,
      bodyMd: entry.itemsAr.map((item) => `- ${item}`).join('\n'),
      kind: 'VERSION',
      versionTag,
      targetPlan: 'ALL',
      priority: entries.length - idx,
      isActive: idx === 0,
      startsAt: entry.date ? new Date(`${entry.date}T00:00:00.000Z`) : null,
    });
  }
}
