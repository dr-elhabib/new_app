import type { OrganizationRow, RowKey } from './types';

export function rowKey(
  levelCode: string,
  streamCode: string | null,
  specialtyCode: string | null,
): RowKey {
  return `${levelCode}|${streamCode ?? ''}|${specialtyCode ?? ''}`;
}

export function parseRowKey(key: RowKey): {
  levelCode: string;
  streamCode: string | null;
  specialtyCode: string | null;
} {
  const [levelCode = '', stream = '', specialty = ''] = key.split('|');
  return {
    levelCode,
    streamCode: stream.length > 0 ? stream : null,
    specialtyCode: specialty.length > 0 ? specialty : null,
  };
}

const ONE_AS_STREAMS = ['ST', 'L'] as const;
const UPPER_AS_STREAMS = ['SE', 'M', 'GE', 'LP', 'TM', 'LE'] as const;
const SPECIALTY_STREAMS = new Set(['TM', 'LE']);

export function buildOrganizationRows(params: {
  schoolType: 'MIDDLE' | 'SECONDARY';
  levels: Array<{ code: string; orderIndex: number; nameAr: string }>;
  streams: Array<{ code: string; nameAr: string }>;
  specialties: Array<{ code: string; streamCode: string; nameAr: string; orderIndex: number }>;
  classes: Array<{ levelCode: string; streamCode: string | null; specialtyCode: string | null }>;
  offeredSpecialtyCodes: string[];
  extraRows: RowKey[];
}): OrganizationRow[] {
  const sortedLevels = [...params.levels].sort((a, b) => a.orderIndex - b.orderIndex);
  const classKeys = new Set(
    params.classes.map((c) => rowKey(c.levelCode, c.streamCode, c.specialtyCode)),
  );
  const extraKeySet = new Set(params.extraRows);
  const offeredSet = new Set(params.offeredSpecialtyCodes);
  const streamByCode = new Map(params.streams.map((s) => [s.code, s]));
  const specialtiesByStream = new Map<string, typeof params.specialties>();
  for (const sp of [...params.specialties].sort((a, b) => a.orderIndex - b.orderIndex)) {
    const list = specialtiesByStream.get(sp.streamCode) ?? [];
    list.push(sp);
    specialtiesByStream.set(sp.streamCode, list);
  }

  const rows: OrganizationRow[] = [];
  const minOrder = sortedLevels[0]?.orderIndex ?? 1;
  const maxOrder = sortedLevels[sortedLevels.length - 1]?.orderIndex ?? 1;

  for (const level of sortedLevels) {
    const isEntryLevel = level.orderIndex === minOrder;
    const isTopLevel = level.orderIndex === maxOrder;

    if (params.schoolType === 'MIDDLE') {
      const key = rowKey(level.code, null, null);
      rows.push({
        key,
        levelCode: level.code,
        streamCode: null,
        specialtyCode: null,
        labelAr: level.nameAr,
        levelOrder: level.orderIndex,
        order: 1,
        isEntryLevel,
        isTopLevel,
        hasClassToday: classKeys.has(key),
      });
      continue;
    }

    const streamOrder = level.code === '1AS' ? ONE_AS_STREAMS : UPPER_AS_STREAMS;
    let order = 1;
    for (const streamCode of streamOrder) {
      const streamName = streamByCode.get(streamCode)?.nameAr ?? streamCode;
      if (!SPECIALTY_STREAMS.has(streamCode)) {
        const key = rowKey(level.code, streamCode, null);
        rows.push({
          key,
          levelCode: level.code,
          streamCode,
          specialtyCode: null,
          labelAr: streamName,
          levelOrder: level.orderIndex,
          order: order++,
          isEntryLevel,
          isTopLevel,
          hasClassToday: classKeys.has(key),
        });
        continue;
      }

      const streamSpecs = specialtiesByStream.get(streamCode) ?? [];
      for (const sp of streamSpecs) {
        const key = rowKey(level.code, streamCode, sp.code);
        const hasClassToday = classKeys.has(key);
        if (!offeredSet.has(sp.code) && !hasClassToday && !extraKeySet.has(key)) {
          continue;
        }
        rows.push({
          key,
          levelCode: level.code,
          streamCode,
          specialtyCode: sp.code,
          labelAr: `${sp.nameAr} — تابعة لشعبة ${streamName}`,
          levelOrder: level.orderIndex,
          order: order++,
          isEntryLevel,
          isTopLevel,
          hasClassToday,
        });
      }
    }
  }

  return rows;
}
