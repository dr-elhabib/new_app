'use client';

import Link from 'next/link';
import { Users } from 'lucide-react';
import type { StudentRow } from '@oriachad/shared';
import { StatusBadge } from '@/components/ui/status-badge';

export function StudentKanbanCard({ student }: { student: StudentRow }) {
  return (
    <div
      data-testid="student-kanban-card"
      className="group relative flex flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-2xs transition-colors hover:border-primary/40 hover:shadow-xs focus-within:ring-2 focus-within:ring-ring"
    >
      {/* Top: Avatar & Name + Status */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-xs">
            {student.fullName ? student.fullName.charAt(0) : <Users className="size-4" />}
          </div>
          <div className="min-w-0">
            <Link
              href={`/students/${student.id}`}
              className="font-bold text-sm text-foreground hover:text-primary transition-colors truncate block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              {student.fullName}
            </Link>
            <span className="font-mono text-[11px] text-muted-foreground block">
              {student.matricule || 'بدون رقم'}
            </span>
          </div>
        </div>

        <StatusBadge
          status={
            student.status === 'ACTIVE'
              ? 'success'
              : student.status === 'TRANSFERRED'
                ? 'info'
                : 'danger'
          }
        >
          {student.status === 'ACTIVE'
            ? 'نشط'
            : student.status === 'TRANSFERRED'
              ? 'محول'
              : 'مشطوب'}
        </StatusBadge>
      </div>

      {/* Middle: Badges / Attributes */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="rounded-md bg-secondary px-2 py-0.5 font-semibold text-secondary-foreground text-[11px]">
          {student.classCode || 'بدون قسم'}
        </span>

        <span
          className={`rounded-md px-2 py-0.5 font-medium text-[11px] ${
            student.sex === 'M' ? 'bg-blue-50 text-blue-700' : 'bg-pink-50 text-pink-700'
          }`}
        >
          {student.sex === 'M' ? 'ذكر' : 'أنثى'}
        </span>

        {student.repeating && (
          <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-700 text-[11px]">
            معيد
          </span>
        )}
      </div>

      {/* Bottom: Date & Link */}
      <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-2.5 text-xs">
        <span className="text-[11px] text-muted-foreground tabular-nums">
          الميلاد: {student.birthDate}
        </span>
        <Link
          href={`/students/${student.id}`}
          className="text-xs font-semibold text-primary hover:underline"
        >
          عرض الاستمارة ←
        </Link>
      </div>
    </div>
  );
}
