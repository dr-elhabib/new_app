'use client';

import { Calendar, TrendingUp, Users } from 'lucide-react';
import type { GroupView } from '@oriachad/shared';
import { OdooStatButton } from '@/components/odoo/inputs';
import { OdooSheet } from '@/components/odoo/layout';
import { computeOverallAttendancePct } from './group-attendance-utils';

export function GroupHeaderCard({ group }: { group: GroupView }) {
  const overallPct = computeOverallAttendancePct(group.sessions);

  return (
    <OdooSheet>
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex size-11 items-center justify-center rounded-2xl border border-violet-200 bg-violet-50 text-violet-700 shrink-0">
            <Users className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-foreground">{group.nameAr}</h2>
              <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 tabular-nums">
                {group.membersCount} عضو
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              متابعة أعضاء الفوج ومقابلات الإرشاد المنجزة وسجل الحضور والغياب
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <OdooStatButton
            icon={Users}
            count={group.membersCount}
            label="تلاميذ الفوج"
            variant="primary"
          />
          <OdooStatButton
            icon={Calendar}
            count={group.sessionsCount}
            label="مقابلات منجزة"
            variant="default"
          />
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2">
            <div className="text-start">
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <span>نسبة الحضور</span>
                <TrendingUp className="size-3" />
              </div>
              <div className="text-lg font-extrabold text-emerald-700 tabular-nums leading-tight">
                {overallPct !== null ? `${overallPct}%` : '—'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </OdooSheet>
  );
}
