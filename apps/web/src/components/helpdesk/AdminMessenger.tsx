'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type {
  HelpdeskAdminChatListItemView,
  HelpdeskChatMessageView,
  HelpdeskReportListItemView,
} from '@oriachad/shared';
import {
  FileText,
  MessageCircle,
  PanelLeft,
  RefreshCw,
  Search,
  Send,
  User,
  X,
} from 'lucide-react';
import { StatusBadge } from '@/components/helpdesk/StatusBadge';
import { Button } from '@/components/ui/button';
import { usePolling } from '@/hooks/use-polling';
import { formatDayAr, formatTimeAr } from '@/lib/dashboard-format';
import { cn, getInitials } from '@/lib/utils';
import { adminHelpdeskService } from '@/services/admin-helpdesk.service';

const CHAT_QUICK_REPLIES = [
  { label: 'ترحيب', text: 'السلام عليكم، أهلاً بك أستاذ. كيف يمكننا مساعدتك اليوم؟' },
  {
    label: 'طلب لقطة شاشة',
    text: 'يرجى استخدام زر الدعم ← الإبلاغ عن مشكلة لإرسال لقطة شاشة وتفاصيل تقنية للصفحة.',
  },
  {
    label: 'تم الإصلاح (Ctrl+F5)',
    text: 'تم حل المشكلة، يرجى تحديث الصفحة بالضغط على Ctrl+F5 والمحاولة مجدداً.',
  },
  { label: 'ختام لطيف', text: 'على الرحب والسعة أستاذ، بالتوفيق في أعمال التوجيه.' },
] as const;

export function AdminMessenger({
  initialAdviserId = null,
}: {
  initialAdviserId?: number | null;
}) {
  const [chats, setChats] = useState<HelpdeskAdminChatListItemView[]>([]);
  const [chatsLoading, setChatsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [chatsError, setChatsError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [selectedId, setSelectedId] = useState<number | null>(initialAdviserId);
  const [showInfoPanel, setShowInfoPanel] = useState(true);
  const [messages, setMessages] = useState<HelpdeskChatMessageView[]>([]);
  const [adviserReports, setAdviserReports] = useState<HelpdeskReportListItemView[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadChats = useCallback(async (mode: 'initial' | 'refresh' | 'poll') => {
    if (mode === 'initial') setChatsLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const list = await adminHelpdeskService.listChats();
      setChats(list);
      setChatsError(null);
      setSelectedId((prev) => prev ?? list[0]?.adviserId ?? null);
    } catch (err) {
      setChatsError(err instanceof Error ? err.message : 'تعذّر تحميل المحادثات.');
    } finally {
      if (mode === 'initial') setChatsLoading(false);
      if (mode === 'refresh') setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadChats('initial');
  }, [loadChats]);

  usePolling(() => loadChats('poll'), 30000, true);

  useEffect(() => {
    if (selectedId === null) {
      setMessages([]);
      setAdviserReports([]);
      return;
    }
    let active = true;
    setThreadLoading(true);
    setThreadError(null);
    Promise.all([
      adminHelpdeskService.getChat(selectedId),
      adminHelpdeskService
        .listReports({ adviserId: selectedId, archived: false, page: 1, pageSize: 5 })
        .catch(() => ({ items: [], total: 0 })),
    ])
      .then(([chatRes, reportsRes]) => {
        if (!active) return;
        setMessages(chatRes.messages);
        setAdviserReports(reportsRes.items);
        setChats((prev) =>
          prev.map((c) =>
            c.adviserId === selectedId ? { ...c, unread: false } : c,
          ),
        );
      })
      .catch((err) => {
        if (!active) return;
        setThreadError(err instanceof Error ? err.message : 'تعذّر تحميل المحادثة.');
      })
      .finally(() => {
        if (active) setThreadLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedId]);

  const pollThread = useCallback(async () => {
    if (selectedId === null) return;
    const lastId = messages.at(-1)?.id ?? 0;
    try {
      const newer = await adminHelpdeskService.chatMessagesAfter(selectedId, lastId);
      if (newer.length === 0) return;
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const unique = newer.filter((m) => !seen.has(m.id));
        return unique.length > 0 ? [...prev, ...unique] : prev;
      });
    } catch {
      /* ignore transient poll error */
    }
  }, [selectedId, messages]);

  usePolling(pollThread, 5000, selectedId !== null && !threadLoading);

  const sendMessage = async () => {
    if (selectedId === null || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (trimmed.length > 2000) {
      setSendError('الحد الأقصى للرسالة هو 2000 حرف.');
      return;
    }

    setSending(true);
    setSendError(null);
    try {
      const created = await adminHelpdeskService.postChatMessage(selectedId, trimmed);
      setDraft('');
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created],
      );
      setChats((prev) =>
        prev.map((c) =>
          c.adviserId === selectedId
            ? {
                ...c,
                lastMessagePreview: created.body.slice(0, 120),
                lastMessageAt: created.createdAt,
                unread: false,
              }
            : c,
        ),
      );
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'تعذّر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const filteredChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chats.filter((c) => {
      if (unreadOnly && !c.unread) return false;
      if (!q) return true;
      return (
        c.adviserName.toLowerCase().includes(q) ||
        (c.establishmentName ?? '').toLowerCase().includes(q)
      );
    });
  }, [chats, search, unreadOnly]);

  const activeChat = useMemo(
    () => chats.find((c) => c.adviserId === selectedId) ?? null,
    [chats, selectedId],
  );

  const lastScreenKey = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i]?.helpScreenKey) return messages[i]!.helpScreenKey;
    }
    return null;
  }, [messages]);

  return (
    <div className="mx-auto max-w-7xl space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>الدعم والمساعدة</span>
            <span>/</span>
            <span className="font-medium text-foreground">محادثات الدعم</span>
          </div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-foreground">محادثات الدعم</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span>مباشر • تحديث كل 5 ثوانٍ</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void loadChats('refresh')}
            disabled={refreshing}
            className="gap-1.5 rounded-xl bg-card"
          >
            <RefreshCw
              className={cn('size-3.5', refreshing && 'animate-spin')}
              aria-hidden="true"
            />
            <span>تحديث الآن</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setShowInfoPanel((v) => !v)}
            className="gap-1.5 rounded-xl bg-card"
          >
            <PanelLeft className="size-3.5" aria-hidden="true" />
            <span>ملف المستشار</span>
          </Button>
        </div>
      </div>

      {/* 3-Column Messenger Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-11.5rem)] min-h-[540px] rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
        {/* Column 1: Conversations Sidebar */}
        <aside className="lg:col-span-3 flex flex-col border-b lg:border-b-0 lg:border-e border-border min-h-0">
          <div className="space-y-2.5 border-b border-border/80 p-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن مستشار أو مؤسسة…"
                aria-label="ابحث عن مستشار أو مؤسسة"
                className="h-9 w-full rounded-xl border border-input bg-background ps-9 pe-3 text-xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/30 p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setUnreadOnly(false)}
                className={cn(
                  'rounded-lg py-1 font-semibold transition-colors',
                  !unreadOnly
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                الكل ({chats.length})
              </button>
              <button
                type="button"
                onClick={() => setUnreadOnly(true)}
                className={cn(
                  'rounded-lg py-1 font-semibold transition-colors',
                  unreadOnly
                    ? 'bg-primary text-primary-foreground shadow-2xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                غير مقروءة ({chats.filter((c) => c.unread).length})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border/60">
            {chatsLoading ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                جاري تحميل المحادثات…
              </div>
            ) : chatsError ? (
              <p role="alert" className="p-4 text-xs text-destructive">
                {chatsError}
              </p>
            ) : filteredChats.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground space-y-1.5">
                <MessageCircle className="mx-auto size-5 opacity-60" aria-hidden="true" />
                <p>لا توجد محادثات مطابقة.</p>
              </div>
            ) : (
              filteredChats.map((chat) => {
                const isSelected = chat.adviserId === selectedId;
                return (
                  <button
                    key={chat.adviserId}
                    type="button"
                    onClick={() => setSelectedId(chat.adviserId)}
                    className={cn(
                      'flex w-full items-start gap-2.5 p-3 text-start transition-colors',
                      isSelected ? 'bg-primary/8' : 'hover:bg-muted/40',
                    )}
                  >
                    <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-foreground">
                      {getInitials(chat.adviserName)}
                      {chat.unread && (
                        <span
                          aria-label="غير مقروء"
                          className="absolute -top-0.5 -end-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-card"
                        />
                      )}
                    </span>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-foreground">
                          {chat.adviserName}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {formatDayAr(chat.lastMessageAt.slice(0, 10))}
                        </span>
                      </div>
                      {chat.establishmentName && (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {chat.establishmentName}
                        </p>
                      )}
                      <p className="truncate text-[11px] text-muted-foreground">
                        {chat.lastMessagePreview}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Column 2: Active Conversation */}
        <section
          className={cn(
            'flex flex-col min-h-0 bg-muted/10',
            showInfoPanel ? 'lg:col-span-6' : 'lg:col-span-9',
          )}
        >
          {selectedId === null ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-xs text-muted-foreground space-y-2">
              <MessageCircle className="size-8 opacity-50" aria-hidden="true" />
              <p>اختر محادثة من القائمة لعرض الرسائل والردّ عليها.</p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex items-center justify-between gap-3 border-b border-border/80 bg-card px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {getInitials(activeChat?.adviserName ?? `م${selectedId}`)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-foreground">
                      {activeChat?.adviserName ?? `مستشار #${selectedId}`}
                    </p>
                    {activeChat?.establishmentName && (
                      <p className="truncate text-[11px] text-muted-foreground">
                        {activeChat.establishmentName}
                      </p>
                    )}
                  </div>
                </div>

                <Link
                  href={`/admin/helpdesk/reports?adviserId=${selectedId}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100/70"
                >
                  <FileText className="size-3.5" aria-hidden="true" />
                  <span>بلاغات المستشار</span>
                </Link>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {threadLoading ? (
                  <div className="py-12 text-center text-xs text-muted-foreground">
                    جاري تحميل الرسائل…
                  </div>
                ) : threadError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {threadError}
                  </p>
                ) : messages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-muted-foreground">
                    لا توجد رسائل في هذه المحادثة بعد.
                  </div>
                ) : (
                  messages.map((m) => {
                    const isSupport = m.author === 'SUPPORT';
                    const day = formatDayAr(m.createdAt.slice(0, 10));
                    const time = formatTimeAr(m.createdAt);
                    return (
                      <div
                        key={m.id}
                        className={cn(
                          'flex flex-col',
                          isSupport ? 'items-end' : 'items-start',
                        )}
                      >
                        <div
                          className={cn(
                            'max-w-[82%] rounded-2xl px-4 py-2.5 shadow-2xs space-y-1',
                            isSupport
                              ? 'bg-primary text-primary-foreground rounded-be-sm'
                              : 'border border-border bg-card text-foreground rounded-bs-sm',
                          )}
                        >
                          <div className="flex flex-wrap items-center gap-2 text-[10px] opacity-80">
                            <span className="font-semibold">{m.authorName}</span>
                            {m.helpScreenKey && (
                              <span
                                className={cn(
                                  'rounded px-1.5 py-0.5 font-mono',
                                  isSupport ? 'bg-white/15' : 'bg-muted text-foreground',
                                )}
                              >
                                {m.helpScreenKey}
                              </span>
                            )}
                            <span>{time ? `${day} · ${time}` : day}</span>
                          </div>
                          <p className="whitespace-pre-wrap text-sm leading-relaxed">
                            {m.body}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Quick Replies + Composer */}
              <div className="border-t border-border/80 bg-card p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-muted-foreground">ردود سريعة:</span>
                  {CHAT_QUICK_REPLIES.map((qr) => (
                    <button
                      key={qr.label}
                      type="button"
                      onClick={() => setDraft(qr.text)}
                      className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-[11px] text-foreground hover:bg-muted transition-colors"
                    >
                      {qr.label}
                    </button>
                  ))}
                </div>

                {sendError && (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {sendError}
                  </p>
                )}

                <form onSubmit={handleSubmit} className="flex items-end gap-2">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage();
                      }
                    }}
                    maxLength={2000}
                    rows={2}
                    placeholder="اكتب رسالتك هنا… (Enter للإرسال، Shift+Enter لسطر جديد)"
                    className="flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <Button type="submit" size="sm" disabled={sending} className="h-9 gap-1.5 rounded-xl">
                    <Send className="size-3.5" aria-hidden="true" />
                    <span>{sending ? 'جاري الإرسال…' : 'إرسال'}</span>
                  </Button>
                </form>
              </div>
            </>
          )}
        </section>

        {/* Column 3: Adviser Info Panel */}
        {showInfoPanel && (
          <aside className="hidden lg:flex lg:col-span-3 flex-col border-s border-border bg-card min-h-0 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border/80 px-4 py-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                <User className="size-3.5 text-primary" aria-hidden="true" />
                <span>معلومات المستشار</span>
              </span>
              <button
                type="button"
                aria-label="إغلاق ملف المستشار"
                onClick={() => setShowInfoPanel(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {selectedId === null ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                لم يتم اختيار مستشار.
              </div>
            ) : (
              <div className="p-4 space-y-5 text-xs">
                <div className="flex flex-col items-center text-center space-y-1.5">
                  <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-base font-bold text-foreground">
                    {getInitials(activeChat?.adviserName ?? `م${selectedId}`)}
                  </span>
                  <p className="text-sm font-bold text-foreground">
                    {activeChat?.adviserName ?? `مستشار #${selectedId}`}
                  </p>
                  <p className="text-[11px] text-muted-foreground">مستشار التوجيه المدرسي</p>
                </div>

                <dl className="divide-y divide-border/60 border-y border-border/60">
                  <div className="flex items-center justify-between gap-2 py-2.5">
                    <dt className="text-muted-foreground">المؤسسة</dt>
                    <dd className="font-medium text-foreground truncate max-w-40">
                      {activeChat?.establishmentName ?? '—'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 py-2.5">
                    <dt className="text-muted-foreground">الشاشة الأخيرة</dt>
                    <dd className="font-mono text-[11px] text-foreground" dir="ltr">
                      {lastScreenKey ?? '—'}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-2">
                  <span className="block font-bold text-foreground">
                    البلاغات المفتوحة ({adviserReports.length})
                  </span>
                  {adviserReports.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-3 text-center text-[11px] text-muted-foreground">
                      لا توجد بلاغات مفتوحة
                    </div>
                  ) : (
                    <ul className="space-y-1.5">
                      {adviserReports.map((r) => (
                        <li key={r.id}>
                          <Link
                            href={`/admin/helpdesk/reports/${r.id}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border p-2 hover:bg-muted/40 transition-colors"
                          >
                            <span className="truncate font-medium text-foreground">
                              #{r.id} {r.subject}
                            </span>
                            <StatusBadge status={r.status} archived={r.archived} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
