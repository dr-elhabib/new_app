'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { getSelectedYearId, setSelectedYearId } from '@/lib/session';

interface Year {
  id: number;
  label: string;
}

export function YearSelector({ currentYearId }: { currentYearId: number | null }) {
  const [years, setYears] = useState<Year[]>([]);
  const selected = getSelectedYearId() ?? currentYearId;

  useEffect(() => {
    apiFetch<Year[]>('/school-years')
      .then(setYears)
      .catch(() => setYears([]));
  }, []);

  if (years.length === 0) return null;
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="hidden sm:inline">السنة الدراسية</span>
      <select
        aria-label="السنة الدراسية"
        value={selected ?? ''}
        onChange={(e) => {
          const id = Number(e.target.value);
          setSelectedYearId(id === currentYearId ? null : id);
          window.location.reload();
        }}
        className="rounded-md border border-slate-300 bg-white px-2 py-1"
      >
        {years.map((y) => (
          <option key={y.id} value={y.id}>
            {y.label}
          </option>
        ))}
      </select>
    </label>
  );
}
