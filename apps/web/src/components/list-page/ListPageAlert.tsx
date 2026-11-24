'use client';

import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ListPageAlertMessage {
  type: 'ok' | 'err';
  text: string;
}

export interface ListPageAlertProps {
  message: ListPageAlertMessage | null;
  onDismiss?: () => void;
  className?: string;
}

/** Dismissible feedback banner with semantic icon and color for list page actions and errors. */
export function ListPageAlert({ message, onDismiss, className }: ListPageAlertProps) {
  if (!message) return null;

  const isOk = message.type === 'ok';

  return (
    <div
      role="alert"
      className={cn(
        'px-4 py-3 rounded-xl text-xs sm:text-sm border flex items-center justify-between gap-3 shadow-2xs',
        isOk
          ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
          : 'bg-red-50/90 border-red-200 text-red-900',
        className,
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isOk ? (
          <CheckCircle2 aria-hidden="true" className="size-4 text-emerald-600 shrink-0" />
        ) : (
          <AlertCircle aria-hidden="true" className="size-4 text-red-600 shrink-0" />
        )}
        <span className="font-medium">{message.text}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="إغلاق التنبيه"
          className="p-1 rounded-lg hover:bg-black/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 shrink-0"
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      )}
    </div>
  );
}
