import * as React from 'react';
import { Check, CheckCircle2, Clock, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OdooAvatar } from '../widgets/OdooAvatar';

export interface OdooApprover {
  name: string;
  role?: string;
  avatar?: string;
}

export interface OdooApprovalProps {
  approver: OdooApprover;
  status: 'pending' | 'approved' | 'rejected';
  timestamp?: string;
  onApprove?: () => void;
  onReject?: () => void;
  readOnly?: boolean;
  className?: string;
}

export const OdooApproval: React.FC<OdooApprovalProps> = ({
  approver,
  status,
  timestamp,
  onApprove,
  onReject,
  readOnly = false,
  className,
}) => {
  const statusConfig = {
    pending: {
      label: 'قيد الانتظار',
      icon: Clock,
      classes: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
    },
    approved: {
      label: 'معتمد',
      icon: CheckCircle2,
      classes: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    },
    rejected: {
      label: 'مرفوض',
      icon: XCircle,
      classes: 'bg-destructive/10 text-destructive border-destructive/20',
    },
  }[status];

  const StatusIcon = statusConfig.icon;

  return (
    <div
      className={cn(
        'w-full flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-card text-card-foreground shadow-sm text-start',
        className
      )}
    >
      <div className="flex items-center gap-3">
        <OdooAvatar name={approver.name} src={approver.avatar} size="md" />
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-foreground">
            {approver.name}
          </span>
          {approver.role && (
            <span className="text-xs text-muted-foreground">{approver.role}</span>
          )}
          {timestamp && (
            <span className="text-[11px] text-muted-foreground/75 mt-0.5">
              {timestamp}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
            statusConfig.classes
          )}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          <span>{statusConfig.label}</span>
        </span>

        {status === 'pending' && !readOnly && (
          <div className="flex items-center gap-1.5 ms-2">
            {onApprove && (
              <button
                type="button"
                onClick={onApprove}
                aria-label="موافقة"
                className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 transition-colors shadow-sm"
              >
                <Check className="h-3.5 w-3.5" />
                <span>موافقة</span>
              </button>
            )}

            {onReject && (
              <button
                type="button"
                onClick={onReject}
                aria-label="رفض"
                className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-destructive text-destructive text-xs font-medium hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                <span>رفض</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
