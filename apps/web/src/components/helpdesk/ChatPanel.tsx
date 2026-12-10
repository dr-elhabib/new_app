'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type HelpdeskChatMessageView,
  HELPDESK_SUPPORT_SIGNATURE_AR,
} from '@oriachad/shared';
import { BadgeCheck, CheckCheck, Headphones, MessageCircle, Send } from 'lucide-react';
import { usePolling } from '@/hooks/use-polling';
import { formatDayAr, formatTimeAr } from '@/lib/dashboard-format';
import { cn } from '@/lib/utils';
import { helpdeskService } from '@/services/helpdesk.service';

const ADVISER_QUICK_CHIPS = [
  'مساعدة في النقاط',
  'استفسار التوجيه',
  'تم الحل، شكراً ✓',
] as const;

export function ChatPanel({
  helpScreenKey,
  compact = false,
}: {
  helpScreenKey: string | null;
  compact?: boolean;
}) {
  const [messages, setMessages] = useState<HelpdeskChatMessageView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    helpdeskService
      .getChat()
      .then((res) => {
        if (!active) return;
        setMessages(res.messages);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'تعذّر تحميل المحادثة.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages.length]);

  const poll = useCallback(async () => {
    const lastId = messages.at(-1)?.id ?? 0;
    try {
      const newer = await helpdeskService.chatMessagesAfter(lastId);
      if (newer.length === 0) return;
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const unique = newer.filter((m) => !seen.has(m.id));
        return unique.length > 0 ? [...prev, ...unique] : prev;
      });
    } catch {
      /* ignore transient poll failures */
    }
  }, [messages]);

  usePolling(poll, 5000, !loading);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    if (trimmed.length > 2000) {
      setSendError('الحد الأقصى للرسالة هو 2000 حرف.');
      return;
    }

    setSending(true);
    setSendError(null);
    try {
      const created = await helpdeskService.postChatMessage({
        body: trimmed,
        helpScreenKey,
      });
      setDraft('');
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created],
      );
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'تعذّر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={cn('flex flex-col', compact ? 'h-[360px]' : 'space-y-3')}>
      <div
        className={cn(
          'flex-1 overflow-y-auto p-3 space-y-3',
          compact && 'bg-muted/15',
        )}
      >
        {loading ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            جاري تحميل المحادثة…
          </div>
        ) : error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-5 text-center text-xs text-muted-foreground space-y-1.5">
            <MessageCircle className="mx-auto size-5 text-muted-foreground/70" aria-hidden="true" />
            <p>اطرح سؤالك الأول وسيردّ عليك فريق الدعم في أقرب وقت.</p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {messages.map((m) => {
              const isSupport = m.author === 'SUPPORT';
              const day = formatDayAr(m.createdAt.slice(0, 10));
              const time = formatTimeAr(m.createdAt);
              return (
                <li
                  key={m.id}
                  className={cn(
                    'flex items-end gap-2',
                    isSupport ? 'justify-end' : 'justify-start',
                  )}
                >
                  {isSupport ? (
                    <div className="max-w-[85%] rounded-2xl border border-border bg-card p-3 shadow-2xs space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                        <span>{HELPDESK_SUPPORT_SIGNATURE_AR}</span>
                        <BadgeCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
                      </div>
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                        {m.body}
                      </p>
                      <span className="block text-[10px] text-muted-foreground">
                        {time || day}
                      </span>
                    </div>
                  ) : (
                    <div className="max-w-[85%] rounded-2xl bg-slate-900 px-3.5 py-2.5 text-white shadow-2xs space-y-1">
                      <p className="whitespace-pre-wrap text-xs leading-relaxed">{m.body}</p>
                      <div className="flex items-center justify-end gap-1 text-[10px] text-slate-300">
                        <span>{time || day}</span>
                        <CheckCheck className="size-3 text-emerald-400" aria-hidden="true" />
                      </div>
                    </div>
                  )}

                  {isSupport && (
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
                      <Headphones className="size-3.5" aria-hidden="true" />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick chips + Pill Composer */}
      <div className="border-t border-border/80 bg-card p-3 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {ADVISER_QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setDraft(chip)}
              className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:bg-muted transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        {sendError && (
          <p role="alert" className="text-[11px] font-medium text-destructive">
            {sendError}
          </p>
        )}

        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 rounded-full border border-input bg-background px-3 py-1.5 focus-within:border-primary"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={2000}
            placeholder="اكتب رسالتك هنا…"
            aria-label="اكتب رسالتك هنا"
            className="flex-1 rounded-full bg-transparent px-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          />
          <button
            type="submit"
            disabled={sending}
            aria-label="إرسال"
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            <Send className="size-3.5" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
