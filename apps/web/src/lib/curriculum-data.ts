'use client';

import { useEffect, useState } from 'react';
import type { LevelRow, SchoolType, StreamRow, SubjectRow } from '@oriachad/shared';
import { apiFetch } from './api';

export interface CurriculumFilterOptions {
  schoolType?: SchoolType | null;
  level?: string;
  stream?: string;
}

export async function fetchLevels(schoolType?: SchoolType | null): Promise<LevelRow[]> {
  try {
    const qs = schoolType ? `?schoolType=${encodeURIComponent(schoolType)}` : '';
    const res = await apiFetch<LevelRow[]>(`/levels${qs}`);
    return Array.isArray(res) ? res : [];
  } catch {
    return [];
  }
}

export async function fetchStreams(options?: { schoolType?: SchoolType | null; level?: string }): Promise<StreamRow[]> {
  try {
    const params = new URLSearchParams();
    if (options?.schoolType) params.set('schoolType', options.schoolType);
    if (options?.level) params.set('level', options.level);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch<StreamRow[]>(`/streams${qs}`);
    return Array.isArray(res) ? res : [];
  } catch {
    return [];
  }
}

export async function fetchSubjects(options?: CurriculumFilterOptions): Promise<SubjectRow[]> {
  try {
    const params = new URLSearchParams();
    if (options?.schoolType) params.set('schoolType', options.schoolType);
    if (options?.level) params.set('level', options.level);
    if (options?.stream) params.set('stream', options.stream);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch<SubjectRow[]>(`/subjects${qs}`);
    return Array.isArray(res) ? res : [];
  } catch {
    return [];
  }
}

export function useCurriculumData(options?: CurriculumFilterOptions) {
  const [levels, setLevels] = useState<LevelRow[]>([]);
  const [streams, setStreams] = useState<StreamRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const schoolType = options?.schoolType;
  const level = options?.level;
  const stream = options?.stream;

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([
      fetchLevels(schoolType),
      fetchStreams({ schoolType, level }),
      fetchSubjects({ schoolType, level, stream }),
    ])
      .then(([lvls, strms, sbjts]) => {
        if (!mounted) return;
        setLevels(Array.isArray(lvls) ? lvls : []);
        setStreams(Array.isArray(strms) ? strms : []);
        setSubjects(Array.isArray(sbjts) ? sbjts : []);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'فشل تحميل بيانات المنهاج والمستويات');
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [schoolType, level, stream]);

  return { levels, streams, subjects, loading, error };
}

export function useSubjects(options?: CurriculumFilterOptions) {
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const schoolType = options?.schoolType;
  const level = options?.level;
  const stream = options?.stream;

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchSubjects({ schoolType, level, stream })
      .then((res) => {
        if (!mounted) return;
        setSubjects(Array.isArray(res) ? res : []);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'فشل تحميل قائمة المواد');
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [schoolType, level, stream]);

  return { subjects, loading, error };
}
