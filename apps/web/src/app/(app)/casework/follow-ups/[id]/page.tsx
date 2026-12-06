'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, Pencil, Plus, Printer } from 'lucide-react';
import type { FollowUpRow, TimelineEntry } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooSheet } from '@/components/odoo/OdooSheet';
import { Chatter } from '@/components/odoo/Chatter';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { FollowUpFormModal } from '@/components/follow-ups/FollowUpFormModal';
import { Button } from '@/components/ui/button';
import { studioUrl } from '@/lib/studio-url';
import { followUpsService } from '@/services/follow-ups.service';
import {
  buildChatterActivities,
  parseIndicators,
} from './components/follow-up-formatters';
import {
  FollowUpHeaderActions,
  FollowUpStatusBadge,
} from './components/FollowUpHeader';
import { FollowUpIndicatorsSection } from './components/FollowUpIndicatorsSection';
import { FollowUpWorkspaceTabs } from './components/FollowUpWorkspaceTabs';
import { FollowUpCloseDialog } from './components/FollowUpCloseDialog';

export default function FollowUpDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [row, setRow] = useState<FollowUpRow | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [newInterviewConfirmOpen, setNewInterviewConfirmOpen] = useState(false);

  const followUpId = Number(id);

  const load = useCallback(() => {
    // A follow-up that isn't found (or isn't the caller's) leaves `row` empty, as before;
    // a real load failure still surfaces through the timeline request below.
    followUpsService
      .getById(followUpId)
      .then(setRow)
      .catch(() => undefined);

    followUpsService
      .timeline(followUpId)
      .then(setTimeline)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
  }, [followUpId]);

  useEffect(load, [load]);

  const newInterview = async () => {
    try {
      const iv = await followUpsService.newInterview(followUpId);
      router.push(`/casework/interviews/${iv.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّر إنشاء المقابلة.');
    }
  };

  const handleCloseConfirm = async (payload: {
    status: 'RESOLVED' | 'REFERRED';
    closeSummary: string;
  }) => {
    try {
      await followUpsService.close(followUpId, payload);
      setClosing(false);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذّر الإغلاق.');
    }
  };

  const trend = timeline
    .filter((e): e is Extract<TimelineEntry, { kind: 'TERM_AVERAGE' }> => e.kind === 'TERM_AVERAGE')
    .map((e) => ({ term: e.term, average: e.average }))
    .sort((a, b) => a.term.localeCompare(b.term));

  const interviews = timeline.filter(
    (e): e is Extract<TimelineEntry, { kind: 'INTERVIEW' }> => e.kind === 'INTERVIEW',
  );

  const closedEntry = timeline.find(
    (e): e is Extract<TimelineEntry, { kind: 'CLOSED' }> => e.kind === 'CLOSED',
  );

  const chatterActivities = buildChatterActivities(timeline);
  const indicators = parseIndicators(row);

  return (
    <div className="space-y-4">
      <ControlPanel
        breadcrumbs={[
          { label: 'المتابعات', href: '/casework/follow-ups' },
          { label: row ? `المتابعة رقم ${row.number}` : 'متابعة' },
        ]}
        primaryAction={
          row?.status === 'OPEN'
            ? {
                label: 'مقابلة جديدة',
                icon: <Plus className="size-3.5" />,
                onClick: () => setNewInterviewConfirmOpen(true),
              }
            : undefined
        }
        secondaryActions={
          row ? (
            <div className="flex items-center gap-2">
              <Button
                asChild
                size="sm"
                variant="outline"
                className="h-9 gap-1.5 rounded-lg text-xs font-semibold print:hidden"
              >
                <Link
                  href={studioUrl(
                    'follow-up-detail',
                    `/follow-ups/${followUpId}`,
                    `بطاقة المتابعة #${row.number}`,
                    `/casework/follow-ups/${followUpId}`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Printer className="size-3.5 text-muted-foreground" />
                  <span>طباعة</span>
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setEditOpen(true)}
                className="h-9 gap-1.5 rounded-lg text-xs font-semibold"
              >
                <Pencil className="size-3.5 text-muted-foreground" />
                <span>تعديل</span>
              </Button>
              {row.status === 'OPEN' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setClosing(true)}
                  className="h-9 gap-1.5 rounded-lg border-emerald-200 bg-emerald-50/40 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>إغلاق المتابعة</span>
                </Button>
              )}
            </div>
          ) : undefined
        }
      />

      {error && (
        <div className="p-3.5 rounded-xl text-xs font-medium border border-destructive/30 bg-destructive/10 text-destructive">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-4 lg:flex-row items-start">
        <div className="flex-1 w-full min-w-0 space-y-4">
          <OdooSheet
            ribbon={row?.stale ? { text: 'متوقفة / بحاجة تدخل', variant: 'danger' } : undefined}
            headerActions={<FollowUpHeaderActions row={row} />}
            statusBadge={<FollowUpStatusBadge row={row} />}
          >
            <FollowUpIndicatorsSection indicators={indicators} />
          </OdooSheet>

          <FollowUpWorkspaceTabs
            row={row}
            interviews={interviews}
            trend={trend}
            closedEntry={closedEntry}
            onAddInterview={() => setNewInterviewConfirmOpen(true)}
          />
        </div>

        <Chatter activities={chatterActivities} />
      </div>

      <FollowUpCloseDialog
        open={closing}
        onOpenChange={setClosing}
        onConfirm={handleCloseConfirm}
      />

      <FollowUpFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        followUp={row}
        onSuccess={() => load()}
      />

      <OdooConfirmDialog
        open={newInterviewConfirmOpen}
        onOpenChange={setNewInterviewConfirmOpen}
        variant="primary"
        title="إنشاء مقابلة جديدة"
        description="هل أنت متأكد من رغبتك في إنشاء مقابلة جديدة مرتبطة بهذه المتابعة؟"
        confirmLabel="تأكيد الإنشاء"
        onConfirm={newInterview}
      />
    </div>
  );
}
