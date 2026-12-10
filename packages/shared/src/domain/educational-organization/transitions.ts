import { parseRowKey, rowKey } from './rows';
import type { OrganizationRow, RowKey } from './types';

const NEXT_LEVEL: Record<string, string | null> = {
  '1AM': '2AM',
  '2AM': '3AM',
  '3AM': '4AM',
  '4AM': null,
  '1AS': '2AS',
  '2AS': '3AS',
  '3AS': null,
};

const SECONDARY_STREAM_TRANSITIONS: Record<string, readonly string[]> = {
  ST: ['SE', 'M', 'GE', 'TM'],
  L: ['LP', 'LE'],
};

export function nextLevelCode(levelCode: string): string | null {
  return NEXT_LEVEL[levelCode] ?? null;
}

export function allowedTargets(source: RowKey, rows: OrganizationRow[]): RowKey[] {
  const { levelCode, streamCode, specialtyCode } = parseRowKey(source);
  const nextLevel = nextLevelCode(levelCode);
  if (!nextLevel || !streamCode) return [];

  if (levelCode === '1AS') {
    const allowedStreams = new Set(SECONDARY_STREAM_TRANSITIONS[streamCode] ?? []);
    if (allowedStreams.size === 0) return [];
    return rows
      .filter((r) => r.levelCode === nextLevel && r.streamCode !== null && allowedStreams.has(r.streamCode))
      .map((r) => r.key);
  }

  if (levelCode === '2AS') {
    const targetKey = rowKey(nextLevel, streamCode, specialtyCode);
    return rows.some((r) => r.key === targetKey) ? [targetKey] : [];
  }

  return [];
}
