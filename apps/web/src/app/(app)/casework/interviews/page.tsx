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
  FolderClosed,
  LayoutGrid,
  List,
  MoreHorizontal,
  Play,
  Plus,
  Radio,
  Search,
  Sparkles,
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
      const groupMatch = (item.group?.nameAr ?? '').toLowerCase().includes(q);
      const classMatch = (item.student?.classCode ?? '').toLowerCase().includes(q);
      const notesMatch = (item.notes ?? '').toLowerCase().includes(q);
      const diagMatch = (item.diagnosisSnapshot?.titleAr ?? '').toLowerCase().includes(q);
      return numMatch || studentMatch || groupMatch || classMatch || notesMatch || diagMatch;
    });
  }, [interviews, quickFilter, search]);

  return (
    <div className="space-y-5" onClick={() => setActiveMenuId(null)}>
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500 mb-1">
            المتابعة والإرشاد / <span className="text-slate-700">المقابلات الإرشادية</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">المقابلات الإرشادية</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            جدولة، تنفيذ وتوثيق المقابلات الفردية والجماعية مع التلاميذ والأولياء
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
          >
            <Download className="size-3.5 text-slate-500" />
            تصدير السجل
          </button>
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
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
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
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
        {/* Card 1: إجمالي المقابلات (Far Right in RTL) */}
        <div
          onClick={() => setStatusFilter('ALL')}
          className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition-all hover:border-slate-300 ${
            statusFilter === 'ALL' ? 'border-slate-800 ring-1 ring-slate-800/10' : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex flex-col items-start gap-1">
              <span className="text-xs font-medium text-slate-500">إجمالي المقابلات</span>
              <div className="text-3xl font-bold font-mono text-slate-900 mt-1">{totalCount}</div>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-50 border border-slate-200/60 px-2 py-0.5 rounded-md">
                <span className="size-1.5 rounded-full bg-blue-500" />
                الكل
              </span>
              <FolderClosed className="size-4 text-slate-400" />
            </div>
          </div>
        </div>

        {/* Card 2: جارية الآن */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'IN_PROGRESS' ? 'ALL' : 'IN_PROGRESS')}
          className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition-all hover:border-sky-300 ${
            statusFilter === 'IN_PROGRESS' ? 'border-sky-500 ring-1 ring-sky-200 bg-sky-50/20' : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex flex-col items-start gap-1">
              <span className="text-xs font-medium text-slate-500">جارية الآن</span>
              <div className="text-3xl font-bold font-mono text-sky-600 mt-1">{inProgressCount}</div>
            </div>
            <span className="inline-flex items-center justify-center size-8 rounded-lg bg-sky-50 text-sky-500 border border-sky-100">
              <Radio className="size-4" />
            </span>
          </div>
        </div>

        {/* Card 3: مبرمجة */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'SCHEDULED' ? 'ALL' : 'SCHEDULED')}
          className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition-all hover:border-amber-300 ${
            statusFilter === 'SCHEDULED' ? 'border-amber-500 ring-1 ring-amber-200 bg-amber-50/20' : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex flex-col items-start gap-1">
              <span className="text-xs font-medium text-slate-500">مبرمجة</span>
              <div className="text-3xl font-bold font-mono text-amber-600 mt-1">{scheduledCount}</div>
            </div>
            <span className="inline-flex items-center justify-center size-8 rounded-lg bg-amber-50 text-amber-500 border border-amber-100">
              <Calendar className="size-4" />
            </span>
          </div>
        </div>

        {/* Card 4: منجزة وموثقة */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'DONE' ? 'ALL' : 'DONE')}
          className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition-all hover:border-emerald-300 ${
            statusFilter === 'DONE' ? 'border-emerald-500 ring-1 ring-emerald-200 bg-emerald-50/20' : 'border-slate-200/80'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex flex-col items-start gap-1">
              <span className="text-xs font-medium text-slate-500">منجزة وموثقة</span>
              <div className="text-3xl font-bold font-mono text-emerald-600 mt-1">{doneCount}</div>
            </div>
            <span className="inline-flex items-center justify-center size-8 rounded-lg bg-emerald-50 text-emerald-500 border border-emerald-100">
              <CheckCircle2 className="size-4" />
            </span>
          </div>
        </div>
      </div>

      {/* 3. Main Content: Unified Card enclosing Toolbar and Table */}
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
        {/* Toolbar Header inside the card */}
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white">
          {/* Right side: Search & Quick Filter Pills */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-2.5 size-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث برقم المقابلة، التلميذ أو التشخيص..."
                className="w-full rounded-xl border border-slate-200 bg-white pr-9 pl-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute left-2.5 top-2 text-xs text-slate-400 hover:text-slate-700"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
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
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    quickFilter === tab.id
                      ? 'bg-[#1E293B] text-white shadow-xs'
                      : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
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
                className="appearance-none rounded-xl border border-slate-200 bg-white pl-8 pr-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shadow-xs focus:outline-none focus:ring-1 focus:ring-slate-400"
              >
                <option value="newest">الأحدث أولاً</option>
                <option value="oldest">الأقدم أولاً</option>
                <option value="number">حسب الرقم</option>
              </select>
              <ChevronDown className="absolute left-2.5 top-2.5 size-3.5 text-slate-400 pointer-events-none" />
            </div>

            <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => handleViewChange('list')}
                className={`rounded-lg p-1.5 transition-colors ${
                  currentView === 'list' ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-slate-700'
                }`}
                title="عرض الجدول"
              >
                <List className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => handleViewChange('kanban')}
                className={`rounded-lg p-1.5 transition-colors ${
                  currentView === 'kanban' ? 'bg-slate-100 text-slate-900' : 'text-slate-400 hover:text-slate-700'
                }`}
                title="عرض كانبان"
              >
                <LayoutGrid className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Content: Table or Kanban */}
        {currentView === 'kanban' ? (
          <div className="p-4 bg-white">
            <InterviewKanban items={filteredInterviews} onCancel={setCancelTarget} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-white text-[11px] font-semibold text-slate-500">
                  <th className="py-3.5 px-4 text-start font-medium">رقم المقابلة والعنوان</th>
                  <th className="py-3.5 px-4 text-start font-medium">التلميذ / المجموعة</th>
                  <th className="py-3.5 px-4 text-start font-medium">التشخيص</th>
                  <th className="py-3.5 px-4 text-start font-medium">النوع</th>
                  <th className="py-3.5 px-4 text-start font-medium">الموعد</th>
                  <th className="py-3.5 px-4 text-start font-medium">الحالة</th>
                  <th className="py-3.5 px-4 text-start font-medium">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs bg-white">
                {filteredInterviews.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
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
                    let targetName = '—';
                    let targetClass = item.student?.classCode || '';

                    if (isGroup) {
                      if (item.group?.nameAr) {
                        targetName = item.group.nameAr;
                      } else if (item.attendance && item.attendance.length > 0) {
                        const count = item.attendance.length;
                        targetName = targetClass
                          ? `فوج تلاميذ ${targetClass} (${count} ${count > 10 ? 'تلميذ' : 'تلاميذ'})`
                          : `فوج تلاميذ (${count} ${count > 10 ? 'تلميذ' : 'تلاميذ'})`;
                      } else {
                        targetName = item.student?.fullName || 'فوج تلاميذ';
                      }
                    } else {
                      targetName = item.student?.fullName || '—';
                    }

                    const initials = getInitials(targetName, isGroup);

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/70 transition-colors group"
                      >
                        {/* 1. رقم المقابلة والعنوان */}
                        <td className="py-3.5 px-4">
                          <Link
                            href={`/casework/interviews/${item.id}`}
                            className="block font-mono font-bold text-slate-900 text-xs hover:text-blue-600 transition-colors"
                          >
                            {formattedNum}
                          </Link>
                          <div className="text-[11px] text-slate-600 truncate max-w-xs mt-0.5" title={titleText}>
                            {titleText}
                          </div>
                        </td>

                        {/* 2. التلميذ / المجموعة */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <span className="size-8 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                              {initials}
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 truncate max-w-[170px]" title={targetName}>
                                {targetName}
                              </div>
                              {targetClass && (
                                <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                  {targetClass}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* 3. التشخيص */}
                        <td className="py-3.5 px-4">
                          {item.diagnosisSnapshot?.titleAr ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F3E8FF] text-[#7E22CE] border border-[#E9D5FF]">
                              <Sparkles className="size-3 text-[#9333EA] shrink-0" />
                              <span className="truncate max-w-[160px]" title={item.diagnosisSnapshot.titleAr}>
                                {item.diagnosisSnapshot.titleAr}
                              </span>
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">—</span>
                          )}
                        </td>

                        {/* 4. النوع */}
                        <td className="py-3.5 px-4">
                          {isGroup ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
                              جماعية
                            </span>
                          ) : isParent ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
                              مع الولي
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]">
                              فردية
                            </span>
                          )}
                        </td>

                        {/* 5. الموعد */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {item.scheduledAt ? (
                            <span className="text-xs text-slate-700 font-medium">
                              {formatArabicDateTime(item.scheduledAt)}
                            </span>
                          ) : item.conductedAt ? (
                            <span className="text-xs text-slate-700 font-medium">
                              {formatArabicDateTime(item.conductedAt)}
                            </span>
                          ) : (
                            <Link
                              href={`/casework/interviews/${item.id}`}
                              className="inline-flex items-center gap-1 text-[11px] text-[#B45309] bg-[#FEF3C7] border border-dashed border-[#F59E0B] rounded-md px-2 py-0.5 hover:bg-[#FDE68A] transition-colors"
                            >
                              <Calendar className="size-3" />
                              تحديد الموعد
                            </Link>
                          )}
                        </td>

                        {/* 6. الحالة */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {item.status === 'SCHEDULED' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
                              <span className="size-1.5 rounded-full bg-[#F59E0B]" />
                              مبرمجة
                            </span>
                          ) : item.status === 'IN_PROGRESS' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-[#E0F2FE] text-[#0369A1] border border-[#BAE6FD]">
                              <span className="size-1.5 rounded-full bg-[#0284C7] animate-pulse" />
                              جارية الآن
                            </span>
                          ) : item.status === 'DONE' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]">
                              <CheckCircle2 className="size-3 text-[#16A34A]" />
                              منجزة
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-500 border border-slate-200">
                              <span className="size-1.5 rounded-full bg-slate-400" />
                              ملغاة
                            </span>
                          )}
                        </td>

                        {/* 7. الإجراءات */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            {/* Status specific primary action */}
                            {item.status === 'SCHEDULED' ? (
                              <button
                                type="button"
                                onClick={() => handleStartInterview(item.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
                              >
                                <Play className="size-3 text-slate-400 fill-slate-400" />
                                بدء المقابلة
                              </button>
                            ) : item.status === 'IN_PROGRESS' ? (
                              <Link
                                href={`/casework/interviews/${item.id}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] px-3 py-1 text-xs font-semibold text-white shadow-xs transition-colors"
                              >
                                <ArrowUpLeft className="size-3 text-white" />
                                متابعة الجلسة
                              </Link>
                            ) : (
                              <Link
                                href={`/casework/interviews/${item.id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
                              >
                                <FileText className="size-3 text-slate-400" />
                                عرض المحضر
                              </Link>
                            )}

                            {/* More Options Popover Menu */}
                            <div className="relative">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveMenuId(activeMenuId === item.id ? null : item.id);
                                }}
                                className="size-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors"
                                title="خيارات إضافية"
                              >
                                <MoreHorizontal className="size-3.5" />
                              </button>

                              {activeMenuId === item.id && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="absolute left-0 top-8 z-30 w-36 rounded-xl border border-slate-200 bg-white p-1 shadow-lg text-start"
                                >
                                  <Link
                                    href={`/casework/interviews/${item.id}`}
                                    className="block rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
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
                                      className="w-full text-start rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                                    >
                                      إلغاء المقابلة
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-lg font-bold text-slate-900">برمجة مقابلة جديدة</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  سيتم توليد الرقم الترتيبي السنوي للمقابلة تلقائياً.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg px-2 py-1 rounded-md hover:bg-slate-100 transition-colors"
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
                        <label className="block text-xs font-semibold text-slate-800">ربط بمتابعة قائمة</label>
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
                      <label className="block text-xs font-semibold text-slate-800">التلميذ المعني</label>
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
                      <label className="block text-xs font-semibold text-slate-800">الفوج</label>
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
                        <p className="mt-1 text-xs text-slate-400">
                          لا توجد أفواج بعد: أنشئ فوجًا من{' '}
                          <Link href="/casework/groups" className="underline text-blue-600">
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
                    <label className="block text-xs font-semibold text-slate-800">التشخيص (اختياري)</label>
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
                    <label className="block text-xs font-semibold text-slate-800">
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
                    <label className="block text-xs font-semibold text-slate-800">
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

              <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/50 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="inline-flex h-9 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-9 items-center justify-center rounded-md bg-[#1E293B] hover:bg-[#0F172A] px-4 text-xs font-semibold text-white disabled:opacity-50 transition-colors"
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
