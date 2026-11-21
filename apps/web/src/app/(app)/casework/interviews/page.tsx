'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  LayoutGrid,
  List,
  MoreHorizontal,
  Play,
  Plus,
  Radio,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  DiagnosisView,
  FollowUpRow,
  GroupRow,
  GroupView,
  InterviewView,
} from '@oriachad/shared';
import { InterviewKanban } from '@/components/odoo/InterviewKanban';
import { type OdooViewType } from '@/components/odoo/ViewSwitcher';
import {
  OdooInput,
  OdooMany2One,
  type Many2OneOption,
  OdooRadioGroup,
  OdooSelection,
  OdooTextarea,
} from '@/components/odoo/inputs';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

function formatArabicDateTime(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const day = d.getDate();
  const monthsAr = [
    'جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان',
    'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
  ];
  const month = monthsAr[d.getMonth()];
  const year = d.getFullYear();
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'م' : 'ص';
  hours = hours % 12 || 12;
  const hoursStr = hours.toString().padStart(2, '0');
  return `${day} ${month} ${year} • ${hoursStr}:${minutes} ${ampm}`;
}

function getInitials(name?: string | null, isGroup?: boolean): string {
  if (!name) return '—';
  if (isGroup) return 'ف.ج';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    if (/^[A-Za-z0-9]/.test(parts[0]!)) {
      return parts[0]!.slice(0, 2).toUpperCase();
    }
    return parts[0]!.slice(0, 2);
  }
  const first = parts[0]![0];
  const last = parts[parts.length - 1]![0];
  if (/^[A-Za-z]/.test(first!) && /^[A-Za-z]/.test(last!)) {
    return `${first}${last}`.toUpperCase();
  }
  return `${first}.${last}`;
}

function isParentInterview(item: InterviewView): boolean {
  const n = (item.notes ?? '').toLowerCase();
  return n.includes('ولي') || n.includes('الولي') || n.includes('أمر');
}

export default function InterviewsListPage() {
  const router = useRouter();
  const [interviews, setInterviews] = useState<InterviewView[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SCHEDULED' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED'>('ALL');
  const [quickFilter, setQuickFilter] = useState<'ALL' | 'INDIVIDUAL' | 'PARENT' | 'GROUP'>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'number'>('newest');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [viewParam, setViewParam] = useUrlParam('view', 'list');
  const [currentView, setCurrentView] = useState<OdooViewType>(
    (viewParam as OdooViewType) || 'list',
  );
  const handleViewChange = (v: OdooViewType) => {
    setCurrentView(v);
    setViewParam(v);
  };

  // Create modal state
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newKind, setNewKind] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');
  const [newScheduledAt, setNewScheduledAt] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);
  const [newStudentId, setNewStudentId] = useState<number | null>(null);
  const [newStudentLabel, setNewStudentLabel] = useState<string>('');
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [newGroupId, setNewGroupId] = useState<number | ''>('');
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [newDiagnosisId, setNewDiagnosisId] = useState<number | ''>('');
  const [followUps, setFollowUps] = useState<FollowUpRow[]>([]);
  const [newFollowUpId, setNewFollowUpId] = useState<number | ''>('');

  const [cancelTarget, setCancelTarget] = useState<number | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    qs.set('limit', '100');
    if (statusFilter !== 'ALL') qs.set('status', statusFilter);
    if (search.trim()) qs.set('q', search.trim());
    qs.set('sortBy', sortBy === 'number' ? 'number' : 'scheduledAt');
    qs.set('sortOrder', sortBy === 'oldest' ? 'asc' : 'desc');

    const timer = setTimeout(() => {
      apiFetch<{ items: InterviewView[]; total: number }>(`/interviews?${qs}`)
        .then((res) => setInterviews(res.items))
        .catch((err: unknown) => {
          setMsg({
            type: 'err',
            text: err instanceof Error ? err.message : 'فشل تحميل قائمة المقابلات.',
          });
        })
        .finally(() => setLoading(false));
    }, search.trim() ? 250 : 0);
    return () => clearTimeout(timer);
  }, [statusFilter, search, sortBy, refreshKey]);

  useEffect(() => {
    if (!newModalOpen) return;
    apiFetch<DiagnosisView[]>('/diagnoses')
      .then(setDiagnoses)
      .catch(() => undefined);
    apiFetch<{ items: GroupRow[]; total: number }>('/groups?limit=100')
      .then((res) => setGroups(res.items))
      .catch(() => undefined);
    apiFetch<FollowUpRow[]>('/follow-ups?status=open&limit=100')
      .then((res) => setFollowUps(Array.isArray(res) ? res : []))
      .catch(() => undefined);
  }, [newModalOpen]);

  const handleFollowUpChange = (fuId: number | '') => {
    setNewFollowUpId(fuId);
    if (!fuId) return;
    const fu = followUps.find((f) => f.id === fuId);
    if (fu) {
      if (fu.kind === 'INDIVIDUAL' && fu.studentId) {
        setNewKind('INDIVIDUAL');
        setNewStudentId(fu.studentId);
        setNewStudentLabel(fu.studentName ?? '');
      } else if (fu.kind === 'GROUP' && fu.groupId) {
        setNewKind('GROUP');
        setNewGroupId(fu.groupId);
      }
      if (fu.diagnosisId) {
        setNewDiagnosisId(fu.diagnosisId);
      }
    }
  };

  const searchStudents = useCallback(async (q: string): Promise<Many2OneOption[]> => {
    const term = q.trim();
    try {
      const res = await apiFetch<Array<{ id: number; fullName: string; classCode?: string | null }>>(
        `/students/search?q=${encodeURIComponent(term)}`,
      );
      if (Array.isArray(res) && res.length > 0) {
        return res.map((s) => ({
          id: String(s.id),
          label: s.classCode ? `${s.fullName} (${s.classCode})` : s.fullName,
        }));
      }
      return [];
    } catch {
      return [];
    }
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newKind === 'INDIVIDUAL' && !newStudentId) {
      setMsg({ type: 'err', text: 'يرجى اختيار التلميذ أولاً.' });
      return;
    }
    if (newKind === 'GROUP' && !newGroupId) {
      setMsg({ type: 'err', text: 'يرجى اختيار الفوج أولاً.' });
      return;
    }

    setCreating(true);
    setMsg(null);
    try {
      const members =
        newKind === 'GROUP'
          ? (await apiFetch<GroupView>(`/groups/${newGroupId}`)).members.map((m) => m.studentId)
          : undefined;
      const created = await apiFetch<InterviewView>('/interviews', {
        method: 'POST',
        body: JSON.stringify({
          kind: newKind,
          studentId: newKind === 'INDIVIDUAL' ? newStudentId : null,
          groupId: newKind === 'GROUP' ? newGroupId : null,
          studentIds: members,
          diagnosisId: newDiagnosisId === '' ? null : newDiagnosisId,
          followUpId: newFollowUpId === '' ? null : Number(newFollowUpId),
          scheduledAt: newScheduledAt ? new Date(newScheduledAt).toISOString() : null,
          notes: newNotes.trim() || null,
        }),
      });
      setNewModalOpen(false);
      setNewStudentId(null);
      setNewStudentLabel('');
      setNewGroupId('');
      setNewDiagnosisId('');
      setNewFollowUpId('');
      setNewNotes('');
      setNewScheduledAt('');
      setMsg({ type: 'ok', text: `تم إنشاء المقابلة رقم ${created.number} بنجاح.` });
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إنشاء المقابلة.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleStartInterview = async (id: number) => {
    try {
      await apiFetch(`/interviews/${id}/start`, { method: 'POST' });
      router.push(`/casework/interviews/${id}`);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل بدء المقابلة.',
      });
    }
  };

  const handleCancel = async () => {
    if (cancelTarget === null) return;
    try {
      await apiFetch(`/interviews/${cancelTarget}/cancel`, { method: 'POST' });
      setMsg({ type: 'ok', text: 'تم إلغاء المقابلة بنجاح.' });
      setCancelTarget(null);
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إلغاء المقابلة.',
      });
    }
  };

  // KPI counts
  const totalCount = interviews.length;
  const inProgressCount = interviews.filter((i) => i.status === 'IN_PROGRESS').length;
  const scheduledCount = interviews.filter((i) => i.status === 'SCHEDULED').length;
  const doneCount = interviews.filter((i) => i.status === 'DONE').length;

  // Filtered list
  const filteredInterviews = useMemo(() => {
    return interviews.filter((item) => {
      const isParent = isParentInterview(item);
      if (quickFilter === 'INDIVIDUAL' && (item.kind !== 'INDIVIDUAL' || isParent)) return false;
      if (quickFilter === 'PARENT' && !isParent) return false;
      if (quickFilter === 'GROUP' && item.kind !== 'GROUP') return false;

      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      const numMatch = String(item.number).includes(q) || (item.formattedNumber ?? '').toLowerCase().includes(q);
      const studentMatch = (item.student?.fullName ?? '').toLowerCase().includes(q);
      const classMatch = (item.student?.classCode ?? '').toLowerCase().includes(q);
      const notesMatch = (item.notes ?? '').toLowerCase().includes(q);
      const diagMatch = (item.diagnosisSnapshot?.titleAr ?? '').toLowerCase().includes(q);
      return numMatch || studentMatch || classMatch || notesMatch || diagMatch;
    });
  }, [interviews, quickFilter, search]);

  return (
    <div className="space-y-5" onClick={() => setActiveMenuId(null)}>
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-muted-foreground mb-1">
            المتابعة والإرشاد / <span className="text-foreground">المقابلات الإرشادية</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">المقابلات الإرشادية</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            جدولة، تنفيذ وتوثيق المقابلات الفردية والجماعية مع التلاميذ والأولياء
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted shadow-2xs transition-colors"
          >
            <Download className="size-3.5" />
            تصدير السجل
          </button>
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 shadow-xs transition-colors dark:bg-primary dark:text-primary-foreground"
          >
            <Plus className="size-3.5" />
            مقابلة جديدة
          </button>
        </div>
      </div>

      {msg && (
        <div
          role="alert"
          className={`p-3.5 rounded-xl text-xs sm:text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="font-bold px-2">
            ×
          </button>
        </div>
      )}

      {/* 2. Top Stats / KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {/* Card 1: إجمالي المقابلات */}
        <div
          onClick={() => setStatusFilter('ALL')}
          className={`cursor-pointer rounded-2xl border bg-card p-4 shadow-2xs transition-all hover:border-primary/40 ${
            statusFilter === 'ALL' ? 'border-primary ring-1 ring-primary/20 bg-primary/5' : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-md">
              <span className="size-1.5 rounded-full bg-blue-500" />
              الكل
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-bold font-mono text-foreground">{totalCount}</div>
            <span className="text-xs font-medium text-muted-foreground">إجمالي المقابلات</span>
          </div>
        </div>

        {/* Card 2: جارية الآن */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'IN_PROGRESS' ? 'ALL' : 'IN_PROGRESS')}
          className={`cursor-pointer rounded-2xl border bg-card p-4 shadow-2xs transition-all hover:border-sky-300 ${
            statusFilter === 'IN_PROGRESS' ? 'border-sky-500 ring-1 ring-sky-200 bg-sky-50/40' : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center justify-center size-7 rounded-lg bg-sky-50 text-sky-600 border border-sky-100">
              <Radio className="size-3.5 animate-pulse" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-bold font-mono text-sky-600">{inProgressCount}</div>
            <span className="text-xs font-medium text-muted-foreground">جارية الآن</span>
          </div>
        </div>

        {/* Card 3: مبرمجة */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'SCHEDULED' ? 'ALL' : 'SCHEDULED')}
          className={`cursor-pointer rounded-2xl border bg-card p-4 shadow-2xs transition-all hover:border-amber-300 ${
            statusFilter === 'SCHEDULED' ? 'border-amber-500 ring-1 ring-amber-200 bg-amber-50/40' : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center justify-center size-7 rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
              <Calendar className="size-3.5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-bold font-mono text-amber-600">{scheduledCount}</div>
            <span className="text-xs font-medium text-muted-foreground">مبرمجة</span>
          </div>
        </div>

        {/* Card 4: منجزة وموثقة */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'DONE' ? 'ALL' : 'DONE')}
          className={`cursor-pointer rounded-2xl border bg-card p-4 shadow-2xs transition-all hover:border-emerald-300 ${
            statusFilter === 'DONE' ? 'border-emerald-500 ring-1 ring-emerald-200 bg-emerald-50/40' : 'border-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center justify-center size-7 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
              <CheckCircle2 className="size-3.5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-bold font-mono text-emerald-600">{doneCount}</div>
            <span className="text-xs font-medium text-muted-foreground">منجزة وموثقة</span>
          </div>
        </div>
      </div>

      {/* 3. Toolbar Row (Search, Filters, Sort, View Switcher) */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
        {/* Right side: Search & Quick Filter Pills */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 max-w-2xl">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-2.5 size-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث برقم المقابلة، التلميذ أو التشخيص..."
              className="w-full rounded-xl border border-border bg-card pr-9 pl-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary shadow-2xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute left-2.5 top-2 text-xs text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/40 border border-border/60 shrink-0">
            {(
              [
                { id: 'ALL', label: 'الكل' },
                { id: 'INDIVIDUAL', label: 'فردية مع التلميذ' },
                { id: 'PARENT', label: 'مع الولي' },
                { id: 'GROUP', label: 'جماعية' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setQuickFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                  quickFilter === tab.id
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-primary dark:text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Left side: Sort and View Mode */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          <div className="relative">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'number')}
              className="appearance-none rounded-xl border border-border bg-card pl-7 pr-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 cursor-pointer shadow-2xs focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="newest">الأحدث أولاً</option>
              <option value="oldest">الأقدم أولاً</option>
              <option value="number">حسب الرقم</option>
            </select>
            <ChevronDown className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground pointer-events-none" />
          </div>

          <div className="flex items-center rounded-xl border border-border bg-card p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => handleViewChange('list')}
              className={`rounded-lg p-1.5 transition-colors ${
                currentView === 'list' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
              title="عرض الجدول"
            >
              <List className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => handleViewChange('kanban')}
              className={`rounded-lg p-1.5 transition-colors ${
                currentView === 'kanban' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
              title="عرض كانبان"
            >
              <LayoutGrid className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Main Content: Table or Kanban */}
      {currentView === 'kanban' ? (
        <InterviewKanban items={filteredInterviews} onCancel={setCancelTarget} />
      ) : (
        <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/25 text-[11px] font-semibold text-muted-foreground">
                  <th className="py-3 px-4 text-start">رقم المقابلة والعنوان</th>
                  <th className="py-3 px-4 text-start">التلميذ / المجموعة</th>
                  <th className="py-3 px-4 text-start">التشخيص</th>
                  <th className="py-3 px-4 text-start">النوع</th>
                  <th className="py-3 px-4 text-start">الموعد</th>
                  <th className="py-3 px-4 text-start">الحالة</th>
                  <th className="py-3 px-4 text-start">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-xs">
                {filteredInterviews.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground">
                      لا توجد مقابلات مطابقة لشروط البحث
                    </td>
                  </tr>
                ) : (
                  filteredInterviews.map((item) => {
                    const isParent = isParentInterview(item);
                    const formattedNum =
                      item.formattedNumber ??
                      `${String(item.number).padStart(3, '0')}-2026/2027`;
                    const titleText =
                      item.notes?.trim() ||
                      (item.diagnosisSnapshot?.titleAr
                        ? `تنفيذ إجراء المقابلات الإرشادية رقم ${formattedNum}`
                        : item.kind === 'GROUP'
                          ? `جلسة توجيه جماعية رقم ${formattedNum}`
                          : `مقابلة إرشادية رقم ${formattedNum}`);

                    const isGroup = item.kind === 'GROUP';
                    const targetName = isGroup
                      ? item.student?.fullName || 'فوج تلاميذ'
                      : item.student?.fullName || '—';
                    const targetClass = item.student?.classCode || '2AS-SE1';
                    const initials = getInitials(targetName, isGroup);

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-muted/30 transition-colors group"
                      >
                        {/* 1. رقم المقابلة والعنوان */}
                        <td className="py-3 px-4">
                          <Link
                            href={`/casework/interviews/${item.id}`}
                            className="block font-mono font-bold text-foreground text-xs hover:text-primary transition-colors"
                          >
                            {formattedNum}
                          </Link>
                          <div className="text-[11px] text-muted-foreground truncate max-w-xs mt-0.5" title={titleText}>
                            {titleText}
                          </div>
                        </td>

                        {/* 2. التلميذ / المجموعة */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <span className="size-8 rounded-full bg-slate-100 border border-slate-200/80 text-slate-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                              {initials}
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-foreground truncate max-w-[170px]" title={targetName}>
                                {targetName}
                              </div>
                              <div className="text-[11px] font-mono text-muted-foreground mt-0.5">
                                {targetClass}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* 3. التشخيص */}
                        <td className="py-3 px-4">
                          {item.diagnosisSnapshot?.titleAr ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200/70">
                              <Sparkles className="size-3 text-purple-500 shrink-0" />
                              <span className="truncate max-w-[160px]" title={item.diagnosisSnapshot.titleAr}>
                                {item.diagnosisSnapshot.titleAr}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </td>

                        {/* 4. النوع */}
                        <td className="py-3 px-4">
                          {isGroup ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              جماعية
                            </span>
                          ) : isParent ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              مع الولي
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                              فردية
                            </span>
                          )}
                        </td>

                        {/* 5. الموعد */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {item.scheduledAt ? (
                            <span className="text-xs text-foreground font-medium">
                              {formatArabicDateTime(item.scheduledAt)}
                            </span>
                          ) : item.conductedAt ? (
                            <span className="text-xs text-foreground font-medium">
                              {formatArabicDateTime(item.conductedAt)}
                            </span>
                          ) : (
                            <Link
                              href={`/casework/interviews/${item.id}`}
                              className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 border border-dashed border-amber-300 rounded-md px-2 py-0.5 hover:bg-amber-100 transition-colors"
                            >
                              <Calendar className="size-3" />
                              تحديد الموعد
                            </Link>
                          )}
                        </td>

                        {/* 6. الحالة */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          {item.status === 'SCHEDULED' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                              <span className="size-1.5 rounded-full bg-amber-500" />
                              مبرمجة
                            </span>
                          ) : item.status === 'IN_PROGRESS' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
                              <span className="size-1.5 rounded-full bg-sky-500 animate-pulse" />
                              جارية الآن
                            </span>
                          ) : item.status === 'DONE' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="size-3 text-emerald-600" />
                              منجزة
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-muted text-muted-foreground">
                              <span className="size-1.5 rounded-full bg-muted-foreground" />
                              ملغاة
                            </span>
                          )}
                        </td>

                        {/* 7. الإجراءات */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {/* More Options Popover Menu */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveMenuId(activeMenuId === item.id ? null : item.id);
                                }}
                                className="size-7 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted shadow-2xs transition-colors"
                                title="خيارات إضافية"
                              >
                                <MoreHorizontal className="size-3.5" />
                              </button>

                              {activeMenuId === item.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute left-0 top-8 z-30 w-36 rounded-xl border border-border bg-card p-1 shadow-lg text-start"
                                >
                                  <Link
                                    href={`/casework/interviews/${item.id}`}
                                    className="block rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                                  >
                                    فتح المقابلة
                                  </Link>
                                  {item.status !== 'CANCELLED' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCancelTarget(item.id);
                                        setActiveMenuId(null);
                                      }}
                                      className="w-full text-start rounded-lg px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 transition-colors"
                                    >
                                      إلغاء المقابلة
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Status specific primary action */}
                            {item.status === 'SCHEDULED' ? (
                              <button
                                type="button"
                                onClick={() => handleStartInterview(item.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-input bg-card px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted shadow-2xs transition-colors"
                              >
                                <Play className="size-3 text-slate-500 fill-slate-500" />
                                بدء المقابلة
                              </button>
                            ) : item.status === 'IN_PROGRESS' ? (
                              <Link
                                href={`/casework/interviews/${item.id}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary/90 shadow-2xs transition-colors"
                              >
                                <ArrowUpLeft className="size-3" />
                                متابعة الجلسة
                              </Link>
                            ) : (
                              <Link
                                href={`/casework/interviews/${item.id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-input bg-card px-3 py-1 text-xs font-semibold text-foreground hover:bg-muted shadow-2xs transition-colors"
                              >
                                <FileText className="size-3 text-slate-500" />
                                عرض المحضر
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Cancel Confirm Dialog */}
      <OdooConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        variant="danger"
        title="تأكيد إلغاء المقابلة"
        description="هل أنت متأكد من رغبتك في إلغاء هذه المقابلة؟"
        confirmLabel="تأكيد الإلغاء"
        onConfirm={handleCancel}
      />

      {/* New Interview Modal */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg font-bold text-foreground">برمجة مقابلة جديدة</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  سيتم توليد الرقم الترتيبي السنوي للمقابلة تلقائياً.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <OdooGroup title="نوع المقابلة" colSpan={1}>
                  <OdooRadioGroup
                    orientation="horizontal"
                    options={[
                      { value: 'INDIVIDUAL', label: 'فردية (تلميذ واحد)' },
                      { value: 'GROUP', label: 'جماعية (فوج تلاميذ)' },
                    ]}
                    value={newKind}
                    onChange={(val) => {
                      setNewKind(val as 'INDIVIDUAL' | 'GROUP');
                      setNewFollowUpId('');
                    }}
                  />
                </OdooGroup>

                {followUps.length > 0 && (
                  <>
                    <OdooSeparator />
                    <OdooGroup title="المتابعة (اختياري)" colSpan={1}>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-foreground">ربط بمتابعة قائمة</label>
                        <OdooSelection
                          value={newFollowUpId === '' ? '' : String(newFollowUpId)}
                          onChange={(val) => handleFollowUpChange(val === '' ? '' : Number(val))}
                          placeholder="— اختر المتابعة (اختياري) —"
                          options={[
                            { value: '', label: '— بدون متابعة (مقابلة مستقلة) —' },
                            ...followUps
                              .filter((fu) => fu.kind === newKind)
                              .map((fu) => ({
                                value: String(fu.id),
                                label: `المتابعة رقم ${fu.number}${fu.studentName ? ` — ${fu.studentName}` : fu.groupName ? ` — ${fu.groupName}` : ''}`,
                              })),
                          ]}
                        />
                      </div>
                    </OdooGroup>
                  </>
                )}

                <OdooSeparator />

                <OdooGroup title="الطرف المستفيد" colSpan={1}>
                  {newKind === 'INDIVIDUAL' ? (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-foreground">التلميذ المعني</label>
                      <OdooMany2One
                        value={newStudentId ? String(newStudentId) : null}
                        onChange={(id) => {
                          setNewStudentId(id ? Number(id) : null);
                          if (!id) setNewStudentLabel('');
                        }}
                        search={searchStudents}
                        placeholder="ابحث بالاسم أو القسم أو اختر من القائمة..."
                        initialLabel={newStudentLabel}
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-foreground">الفوج</label>
                      <OdooSelection
                        value={newGroupId === '' ? '' : String(newGroupId)}
                        onChange={(val) => setNewGroupId(val === '' ? '' : Number(val))}
                        placeholder="— اختر الفوج —"
                        options={groups.map((g) => ({
                          value: String(g.id),
                          label: `${g.nameAr} (${g.membersCount} تلاميذ)`,
                        }))}
                      />
                      {groups.length === 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          لا توجد أفواج بعد: أنشئ فوجًا من{' '}
                          <Link href="/casework/groups" className="underline text-primary">
                            صفحة الأفواج
                          </Link>
                          .
                        </p>
                      )}
                    </div>
                  )}
                </OdooGroup>

                <OdooSeparator />

                <OdooGroup title="التفاصيل والبرمجة" colSpan={1}>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">التشخيص (اختياري)</label>
                    <OdooSelection
                      value={newDiagnosisId === '' ? '' : String(newDiagnosisId)}
                      onChange={(val) => setNewDiagnosisId(val === '' ? '' : Number(val))}
                      placeholder="— بلا تشخيص —"
                      options={diagnoses.map((d) => ({
                        value: String(d.id),
                        label: `${d.categoryAr} — ${d.titleAr}`,
                      }))}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">
                      تاريخ وتوقيت البرمجة (اختياري)
                    </label>
                    <OdooInput
                      type="datetime-local"
                      value={newScheduledAt}
                      onChange={(e) => setNewScheduledAt(e.target.value)}
                      onClear={() => setNewScheduledAt('')}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">
                      ملاحظات أو هدف الجلسة
                    </label>
                    <OdooTextarea
                      rows={3}
                      value={newNotes}
                      onChange={(e) => setNewNotes(e.target.value)}
                      onClear={() => setNewNotes('')}
                      placeholder="موضوع أو سبب برمجة المقابلة..."
                    />
                  </div>
                </OdooGroup>
              </div>

              <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  {creating ? 'جاري الحفظ…' : 'إنشاء المقابلة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
