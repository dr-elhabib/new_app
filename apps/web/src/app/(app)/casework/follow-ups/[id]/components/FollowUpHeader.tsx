'use client';

import Link from 'next/link';
import { ArrowUpLeft, BookOpen, Calendar, CheckCircle2, Share2, Users } from 'lucide-react';
import type { FollowUpRow } from '@oriachad/shared';
import { OdooStatusbar, type OdooStatusbarStage } from '@/components/odoo/inputs';
import { getInitials } from '@/lib/utils';
import { formatArabicDate } from './follow-up-formatters';

function getFollowUpStages(stale?: boolean): OdooStatusbarStage[] {
  return [
    { value: 'OPEN', label: 'مفتوحة', tone: stale ? 'warning' : 'success' },
    { value: 'RESOLVED', label: 'حُلّت', tone: 'success', icon: CheckCircle2 },
    { value: 'REFERRED', label: 'أحيلت', tone: 'info', icon: Share2 },
  ];
}

export function FollowUpHeaderActions({ row }: { row: FollowUpRow | null }) {
  return (
    <div className="space-y-2.5 min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-foreground">
          {row ? `المتابعة رقم ${row.number}` : 'متابعة'}
        </h1>
        {row && (
          <span className="rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
            #{row.number}
          </span>
        )}
        {row?.diagnosisCategory && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
            <BookOpen className="size-3" />
            <span>{row.diagnosisCategory}</span>
          </span>
        )}
        {row?.kind === 'GROUP' && (
          <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-800">
            جماعية
          </span>
        )}
      </div>

      {row && (
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
          {row.kind === 'GROUP' ? (
            <Link
              href={row.groupId ? `/casework/groups/${row.groupId}` : '/casework/groups'}
              className="group inline-flex items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:bg-muted/30"
            >
              <Users className="size-3.5 text-violet-600" />
              <span>{row.groupName}</span>
              <ArrowUpLeft className="size-3 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          ) : (
            <Link
              href={row.studentId ? `/data/students/${row.studentId}` : '/data/students'}
              className="group inline-flex items-center gap-2 rounded-xl border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:border-primary/40 hover:bg-muted/30"
            >
              <span className="flex size-5 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                {getInitials(row.studentName ?? '', false)}
              </span>
              <span>{row.studentName}</span>
              <ArrowUpLeft className="size-3 text-muted-foreground transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          )}

          <span className="text-muted-foreground/50">·</span>

          <span className="inline-flex items-center gap-1.5">
            <Calendar className="size-3.5 text-muted-foreground" />
            <span>فُتحت بتاريخ:</span>
            <span className="font-semibold text-foreground">
              {formatArabicDate(row.openedOn)}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

export function FollowUpStatusBadge({ row }: { row: FollowUpRow | null }) {
  return (
    <div className="flex flex-col items-end gap-1.5">
      <span className="text-[11px] font-medium text-muted-foreground">
        وضعية المتابعة
      </span>
      <OdooStatusbar
        aria-label="حالة المتابعة"
        stages={getFollowUpStages(row?.stale)}
        currentValue={row?.status ?? 'OPEN'}
        readOnly
      />
    </div>
  );
}
