import { HelpdeskReportStatus } from '@oriachad/shared';
import { cn } from '@/lib/utils';

const STATUS_META: Record<
  HelpdeskReportStatus,
  { labelAr: string; className: string }
> = {
  [HelpdeskReportStatus.OPEN]: {
    labelAr: 'مفتوح',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  [HelpdeskReportStatus.ANSWERED]: {
    labelAr: 'تم الرد',
    className: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  [HelpdeskReportStatus.SOLVED]: {
    labelAr: 'محلول',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
};

export function StatusBadge({
  status,
  archived,
}: {
  status: HelpdeskReportStatus;
  archived: boolean;
}) {
  const meta = STATUS_META[status];
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={cn(
          'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold',
          meta.className,
        )}
      >
        {meta.labelAr}
      </span>
      {archived && (
        <span className="inline-flex items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          مؤرشف
        </span>
      )}
    </span>
  );
}
