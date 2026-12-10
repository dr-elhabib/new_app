'use client';

import { useMemo, useState } from 'react';
import type { HelpdeskSnapshot } from '@oriachad/shared';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Code2,
  Copy,
  Download,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function JsonViewer({
  snapshot,
  downloadName,
}: {
  snapshot: HelpdeskSnapshot;
  downloadName: string;
}) {
  const [tab, setTab] = useState<'summary' | 'raw'>('summary');
  const [copied, setCopied] = useState(false);
  const [search, setSearch] = useState('');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    user: true,
    context: true,
    requests: true,
    errors: true,
  });

  const entries = useMemo(
    () => Object.entries(snapshot) as Array<[string, unknown]>,
    [snapshot],
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(([key, val]) => {
      if (key.toLowerCase().includes(q)) return true;
      try {
        return JSON.stringify(val).toLowerCase().includes(q);
      } catch {
        return false;
      }
    });
  }, [entries, search]);

  const failingRequests = useMemo(
    () =>
      snapshot.requests.filter(
        (req) => (req.status !== null && req.status >= 400) || req.errorCode !== null,
      ),
    [snapshot.requests],
  );

  const toggle = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allExpanded = filteredEntries.every(([key]) => Boolean(openSections[key]));
  const toggleAll = () => {
    const next = !allExpanded;
    const updated: Record<string, boolean> = {};
    for (const [key] of entries) updated[key] = next;
    setOpenSections(updated);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore clipboard error */
    }
  };

  const handleDownload = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = downloadName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Code2 className="size-3.5 text-primary" aria-hidden="true" />
          <span>الحالة التقنية (JSON)</span>
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleCopy}
            className="h-7 gap-1 px-2 text-[11px]"
          >
            {copied ? (
              <Check className="size-3 text-emerald-600" aria-hidden="true" />
            ) : (
              <Copy className="size-3" aria-hidden="true" />
            )}
            <span>{copied ? 'تم النسخ' : 'نسخ JSON'}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleDownload}
            className="h-7 gap-1 px-2 text-[11px]"
          >
            <Download className="size-3" aria-hidden="true" />
            <span>تنزيل JSON</span>
          </Button>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/30 p-1 text-[11px]">
        <button
          type="button"
          onClick={() => setTab('summary')}
          className={cn(
            'rounded-lg py-1.5 font-semibold transition-colors',
            tab === 'summary'
              ? 'bg-card text-foreground shadow-2xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          ملخص تشخيصي
        </button>
        <button
          type="button"
          onClick={() => setTab('raw')}
          className={cn(
            'rounded-lg py-1.5 font-semibold transition-colors',
            tab === 'raw'
              ? 'bg-card text-foreground shadow-2xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          مستعرض JSON الخام
        </button>
      </div>

      {tab === 'summary' ? (
        <div className="space-y-3 text-xs">
          {/* 3 Status Pills */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div
              className={cn(
                'rounded-xl border p-2',
                snapshot.context.online
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                  : 'border-rose-200 bg-rose-50/70 text-rose-800',
              )}
            >
              <span className="block text-[10px] opacity-80">الاتصال</span>
              <span className="font-bold">
                {snapshot.context.online ? 'متصل' : 'غير متصل'}
              </span>
            </div>

            <div
              className={cn(
                'rounded-xl border p-2',
                snapshot.errors.length > 0
                  ? 'border-rose-200 bg-rose-50/70 text-rose-800'
                  : 'border-border bg-muted/30 text-foreground',
              )}
            >
              <span className="block text-[10px] opacity-80">الأخطاء المرصودة</span>
              <span className="font-bold">{snapshot.errors.length} خطأ</span>
            </div>

            <div className="rounded-xl border border-border bg-muted/30 p-2 text-foreground">
              <span className="block text-[10px] text-muted-foreground">طلبات الشبكة</span>
              <span className="font-bold">{snapshot.requests.length} طلبات</span>
            </div>
          </div>

          {/* Failing requests highlight */}
          {failingRequests.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-rose-200/80 bg-rose-50/40 p-2.5">
              <span className="block text-[11px] font-bold text-rose-800">
                الطلبات الفاشلة ({failingRequests.length})
              </span>
              <ul className="space-y-1 font-mono text-[10px]" dir="ltr">
                {failingRequests.map((req, idx) => (
                  <li
                    key={`${req.at}-${idx}`}
                    data-failing="true"
                    className="rounded border border-destructive/40 bg-destructive/10 px-2 py-1 text-destructive"
                  >
                    {req.method} {req.path} → {req.status ?? 'ERR'}
                    {req.errorCode ? ` [${req.errorCode}]` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Context Card */}
          <div className="rounded-xl border border-border bg-muted/15 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-foreground">السياق والمسار (context)</span>
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px]" dir="ltr">
                {snapshot.context.route ?? '—'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg border border-border/70 bg-card p-2">
                <span className="block text-muted-foreground">مفتاح المساعدة</span>
                <span className="font-mono font-semibold" dir="ltr">
                  {snapshot.context.helpScreenKey ?? 'none'}
                </span>
              </div>
              <div className="rounded-lg border border-border/70 bg-card p-2">
                <span className="block text-muted-foreground">السنة الدراسية</span>
                <span className="font-mono font-semibold" dir="ltr">
                  {snapshot.context.selectedSchoolYearId ?? 'null'}
                </span>
              </div>
            </div>
          </div>

          {/* User Card */}
          <div className="rounded-xl border border-border bg-muted/15 p-3 space-y-2">
            <span className="block font-bold text-foreground">
              بيانات المستخدم والمدرسة (user)
            </span>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg border border-border/70 bg-card p-2">
                <span className="block text-muted-foreground">المعرّف والدور</span>
                <span className="font-mono font-semibold" dir="ltr">
                  #{snapshot.user.id} · {snapshot.user.role}
                </span>
              </div>
              <div className="rounded-lg border border-border/70 bg-card p-2">
                <span className="block text-muted-foreground">المؤسسة والطور</span>
                <span className="font-mono font-semibold" dir="ltr">
                  #{snapshot.user.establishmentId ?? '—'} · {snapshot.user.schoolType ?? '—'}
                </span>
              </div>
            </div>
          </div>

          {/* App & Environment Card */}
          <div className="rounded-xl border border-border bg-muted/15 p-3 space-y-2">
            <span className="block font-bold text-foreground">
              البيئة والإصدار (app & environment)
            </span>
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]" dir="ltr">
              <span className="rounded border border-border bg-card px-2 py-0.5">
                v{snapshot.app.version ?? '—'}
              </span>
              <span className="rounded border border-border bg-card px-2 py-0.5">
                {snapshot.environment.viewport.w}×{snapshot.environment.viewport.h}
              </span>
              <span className="rounded border border-border bg-card px-2 py-0.5">
                {snapshot.environment.timeZone}
              </span>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setTab('raw')}
            className="w-full text-xs"
          >
            فحص جميع مفاتيح JSON الخام ({entries.length} قسم)
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث في مفاتيح أو قيم JSON…"
                className="h-8 w-full rounded-lg border border-input bg-background ps-8 pe-2.5 text-xs"
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={toggleAll}
              className="h-8 px-2.5 text-[11px]"
            >
              {allExpanded ? 'طي الكل' : 'توسيع الكل'}
            </Button>
          </div>

          <div className="space-y-2" dir="ltr">
            {filteredEntries.map(([key, value]) => {
              const isOpen = Boolean(openSections[key]);
              return (
                <div
                  key={key}
                  className="rounded-lg border border-border bg-card overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggle(key)}
                    className="flex w-full items-center justify-between bg-muted/30 px-3 py-2 text-start font-mono text-xs font-semibold hover:bg-muted/50"
                  >
                    <span>{key}</span>
                    {isOpen ? (
                      <ChevronDown className="size-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronLeft className="size-3.5" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="p-2.5 text-[11px] font-mono">
                      {key === 'requests' && Array.isArray(value) ? (
                        <ul className="space-y-1.5">
                          {snapshot.requests.map((req, idx) => {
                            const failing =
                              (req.status !== null && req.status >= 400) ||
                              req.errorCode !== null;
                            return (
                              <li
                                key={`${req.at}-${idx}`}
                                data-failing={failing ? 'true' : 'false'}
                                className={cn(
                                  'rounded border p-2 overflow-x-auto',
                                  failing
                                    ? 'border-destructive/40 bg-destructive/10 text-destructive'
                                    : 'border-border bg-muted/20 text-foreground',
                                )}
                              >
                                <div className="font-semibold">
                                  {req.method} {req.path} → {req.status ?? 'ERR'} (
                                  {req.durationMs}ms)
                                  {req.errorCode ? ` [${req.errorCode}]` : ''}
                                </div>
                                {(req.requestBody !== undefined ||
                                  req.responseBody !== undefined) && (
                                  <pre className="mt-1 whitespace-pre-wrap text-[10px]">
                                    {JSON.stringify(
                                      {
                                        ...(req.requestBody !== undefined
                                          ? { requestBody: req.requestBody }
                                          : {}),
                                        ...(req.responseBody !== undefined
                                          ? { responseBody: req.responseBody }
                                          : {}),
                                      },
                                      null,
                                      2,
                                    )}
                                  </pre>
                                )}
                              </li>
                            );
                          })}
                          {snapshot.requests.length === 0 && (
                            <li className="text-muted-foreground">[]</li>
                          )}
                        </ul>
                      ) : (
                        <pre className="overflow-x-auto whitespace-pre-wrap">
                          {JSON.stringify(value, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
