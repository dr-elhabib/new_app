'use client';

import type { HelpdeskMessageView } from '@oriachad/shared';
import { Headphones } from 'lucide-react';
import { formatDayAr, formatTimeAr } from '@/lib/dashboard-format';
import { cn, getInitials } from '@/lib/utils';

export function ThreadView({
  messages,
  fileUrl,
}: {
  messages: HelpdeskMessageView[];
  fileUrl: (fileId: number) => string;
}) {
  if (messages.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        لا توجد ردود بعد.
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {messages.map((m) => {
        const isSupport = m.author === 'SUPPORT';
        const day = formatDayAr(m.createdAt.slice(0, 10));
        const time = formatTimeAr(m.createdAt);
        return (
          <li
            key={m.id}
            className={cn(
              'flex flex-col',
              isSupport ? 'items-end' : 'items-start',
            )}
          >
            <div
              className={cn(
                'w-full sm:max-w-[85%] rounded-2xl border p-3.5 space-y-2 shadow-2xs',
                isSupport
                  ? 'border-sky-200/80 bg-sky-50/70'
                  : 'border-border bg-card',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                      isSupport
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-foreground',
                    )}
                  >
                    {isSupport ? (
                      <Headphones className="size-3.5" aria-hidden="true" />
                    ) : (
                      getInitials(m.authorName)
                    )}
                  </span>
                  <span className="font-bold text-foreground">{m.authorName}</span>
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[10px] font-medium',
                      isSupport
                        ? 'border border-sky-200 bg-white text-sky-700'
                        : 'text-muted-foreground',
                    )}
                  >
                    {isSupport ? 'الدعم التقني المعتمد' : 'مستشار التوجيه'}
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {time ? `${day} · ${time}` : day}
                </span>
              </div>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {m.body}
              </p>

              {m.fileIds.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {m.fileIds.map((fileId) => (
                    <a
                      key={fileId}
                      href={fileUrl(fileId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-lg border border-border bg-muted/20"
                    >
                      <img
                        src={fileUrl(fileId)}
                        alt="مرفق"
                        className="h-24 w-32 object-cover"
                      />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
