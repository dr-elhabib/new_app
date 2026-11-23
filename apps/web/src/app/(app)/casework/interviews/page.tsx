'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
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
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  ClassRow,
  DiagnosisView,
  FollowUpRow,
  GroupRow,
  GroupView,
  InterviewView,
  StudentSearchResult,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SearchSelection, type SearchSelectionOption } from '@/components/ui/form/search-selection';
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
  const [withParent, setWithParent] = useState(false);
  const [startImmediately, setStartImmediately] = useState(false);
  const [newScheduledDate, setNewScheduledDate] = useState('');
  const [newScheduledTime, setNewScheduledTime] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);

  // Student selection
  const [newStudentId, setNewStudentId] = useState<number | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentSearchResult | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [studentsList, setStudentsList] = useState<StudentSearchResult[]>([]);

  // Group / Class selection
  const [newGroupId, setNewGroupId] = useState<number | ''>('');
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [selectedGroupTitle, setSelectedGroupTitle] = useState('');
  const [groupSearch, setGroupSearch] = useState('');
  const [groupDropdownOpen, setGroupDropdownOpen] = useState(false);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [classesList, setClassesList] = useState<ClassRow[]>([]);

  // Diagnosis & Followup
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [newDiagnosisCategory, setNewDiagnosisCategory] = useState<string>('');
  const [newDiagnosisId, setNewDiagnosisId] = useState<number | ''>('');
  const [newDiagnosisIds, setNewDiagnosisIds] = useState<number[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpRow[]>([]);
  const [newFollowUpId, setNewFollowUpId] = useState<number | ''>('');

  const [cancelTarget, setCancelTarget] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const nextFormattedNum = useMemo(() => {
    const maxNumber = interviews.reduce((max, item) => Math.max(max, item.number), 0);
    return `${String(maxNumber + 1).padStart(3, '0')}-2026/2027`;
  }, [interviews]);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    qs.set('limit', '100');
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
  }, [search, sortBy, refreshKey]);

  useEffect(() => {
    if (!newModalOpen) return;
    apiFetch<DiagnosisView[]>('/diagnoses')
      .then(setDiagnoses)
      .catch(() => undefined);
    apiFetch<{ items: GroupRow[]; total: number }>('/groups?limit=100')
      .then((res) => setGroups(res.items))
      .catch(() => undefined);
    apiFetch<ClassRow[]>('/classes')
      .then(setClassesList)
      .catch(() => undefined);
    apiFetch<StudentSearchResult[]>('/students/search?q=')
      .then((res) => setStudentsList(Array.isArray(res) ? res : []))
      .catch(() => undefined);
    apiFetch<FollowUpRow[]>('/follow-ups?status=open&limit=100')
      .then((res) => setFollowUps(Array.isArray(res) ? res : []))
      .catch(() => undefined);
  }, [newModalOpen]);

  useEffect(() => {
    if (!newModalOpen) return;
    const timer = setTimeout(() => {
      apiFetch<StudentSearchResult[]>(`/students/search?q=${encodeURIComponent(studentSearch.trim())}`)
        .then((res) => setStudentsList(Array.isArray(res) ? res : []))
        .catch(() => undefined);
    }, 200);
    return () => clearTimeout(timer);
  }, [studentSearch, newModalOpen]);

  const availableGroupsAndClasses = useMemo(() => {
    const items: Array<{
      id: string;
      type: 'GROUP' | 'CLASS';
      rawId: number;
      title: string;
      subtitle: string;
      badge: string;
      initials: string;
    }> = [];

    classesList.forEach((c, idx) => {
      items.push({
        id: `class-${c.id}`,
        type: 'CLASS',
        rawId: c.id,
        title: `فوج تلاميذ ${c.code} (${c.headcount} ${c.headcount > 10 ? 'تلميذ' : 'تلاميذ'})`,
        subtitle: `${c.levelNameAr} ${c.specialtyNameAr || ''}`,
        badge: c.code,
        initials: `ف.${idx + 1}`,
      });
    });

    groups.forEach((g, idx) => {
      items.push({
        id: `group-${g.id}`,
        type: 'GROUP',
        rawId: g.id,
        title: g.nameAr,
        subtitle: 'فوج إرشادي',
        badge: 'فوج',
        initials: `ب.${idx + 1}`,
      });
    });

    if (!groupSearch.trim()) return items;
    const q = groupSearch.trim().toLowerCase();
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.badge.toLowerCase().includes(q),
    );
  }, [classesList, groups, groupSearch]);

  const diagnosisCategories = useMemo(() => {
    return Array.from(new Set(diagnoses.map((d) => d.categoryAr).filter(Boolean)));
  }, [diagnoses]);

  const diagnosisCategoryOptions: SearchSelectionOption[] = useMemo(() => {
    return diagnosisCategories.map((cat) => ({
      value: cat,
      label: cat,
      icon: <Stethoscope className="size-4 text-blue-600 shrink-0" />,
    }));
  }, [diagnosisCategories]);

  const filteredManifestationOptions: SearchSelectionOption[] = useMemo(() => {
    const list = newDiagnosisCategory
      ? diagnoses.filter((d) => d.categoryAr === newDiagnosisCategory)
      : diagnoses;

    return list.map((d) => ({
      value: d.id,
      label: d.titleAr,
      description: d.descriptionAr ?? d.categoryAr,
      badge: d.categoryAr,
      badgeTone: 'purple' as const,
      icon: <Stethoscope className="size-4 text-purple-600 shrink-0" />,
      raw: d,
    }));
  }, [diagnoses, newDiagnosisCategory]);

  const handleFollowUpChange = (fuId: number | '') => {
    setNewFollowUpId(fuId);
    if (!fuId) return;
    const fu = followUps.find((f) => f.id === fuId);
    if (fu) {
      if (fu.kind === 'INDIVIDUAL' && fu.studentId) {
        setNewKind('INDIVIDUAL');
        setNewStudentId(fu.studentId);
        setSelectedStudent({
          id: fu.studentId,
          fullName: fu.studentName ?? '',
          classId: null,
          classCode: null,
          status: 'ACTIVE',
        });
      } else if (fu.kind === 'GROUP' && fu.groupId) {
        setNewKind('GROUP');
        setNewGroupId(fu.groupId);
        setSelectedGroupTitle(fu.groupName ?? '');
      }
      if (fu.diagnosisId) {
        setNewDiagnosisId(fu.diagnosisId);
        setNewDiagnosisIds([fu.diagnosisId]);
        const matchedDiag = diagnoses.find((d) => d.id === fu.diagnosisId);
        if (matchedDiag) setNewDiagnosisCategory(matchedDiag.categoryAr);
      }
    }
  };

  const resetModal = () => {
    setNewModalOpen(false);
    setNewKind('INDIVIDUAL');
    setWithParent(false);
    setStartImmediately(false);
    setNewScheduledDate('');
    setNewScheduledTime('');
    setNewNotes('');
    setNewStudentId(null);
    setSelectedStudent(null);
    setStudentSearch('');
    setStudentDropdownOpen(false);
    setNewGroupId('');
    setSelectedClassId(null);
    setSelectedGroupTitle('');
    setGroupSearch('');
    setGroupDropdownOpen(false);
    setNewDiagnosisCategory('');
    setNewDiagnosisId('');
    setNewDiagnosisIds([]);
    setNewFollowUpId('');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newKind === 'INDIVIDUAL' && !newStudentId) {
      setMsg({ type: 'err', text: 'يرجى اختيار التلميذ أولاً.' });
      return;
    }
    if (newKind === 'GROUP' && !newGroupId && !selectedClassId) {
      setMsg({ type: 'err', text: 'يرجى اختيار الفوج أو القسم أولاً.' });
      return;
    }

    setCreating(true);
    setMsg(null);
    try {
      let members: number[] | undefined;
      let finalGroupId: number | null = null;

      if (newKind === 'GROUP') {
        if (newGroupId) {
          finalGroupId = Number(newGroupId);
          const gView = await apiFetch<GroupView>(`/groups/${newGroupId}`);
          members = gView.members.map((m) => m.studentId);
        } else if (selectedClassId) {
          const classStudents = await apiFetch<{ items: Array<{ id: number }> }>(
            `/students?classId=${selectedClassId}&limit=100`,
          );
          members = classStudents.items.map((s) => s.id);
        }
      }

      const scheduledAtIso =
        newScheduledDate
          ? new Date(`${newScheduledDate}T${newScheduledTime || '09:00'}`).toISOString()
          : null;

      const notesToSave = withParent
        ? (newNotes.trim() ? `[مقابلة مع ولي الأمر] ${newNotes.trim()}` : 'مقابلة مع ولي الأمر')
        : newNotes.trim() || null;

      const created = await apiFetch<InterviewView>('/interviews', {
        method: 'POST',
        body: JSON.stringify({
          kind: newKind,
          studentId: newKind === 'INDIVIDUAL' ? newStudentId : null,
          groupId: finalGroupId,
          studentIds: members,
          diagnosisId:
            newDiagnosisIds.length > 0
              ? newDiagnosisIds[0]!
              : newDiagnosisId === ''
                ? null
                : newDiagnosisId,
          diagnosisIds: newDiagnosisIds,
          followUpId: newFollowUpId === '' ? null : Number(newFollowUpId),
          scheduledAt: scheduledAtIso,
          notes: notesToSave,
        }),
      });

      if (startImmediately) {
        await apiFetch(`/interviews/${created.id}/start`, { method: 'POST' });
        router.push(`/casework/interviews/${created.id}`);
        return;
      }

      resetModal();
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
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;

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
  }, [interviews, statusFilter, quickFilter, search]);

  return (
    <div className="space-y-5">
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
          className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition-colors hover:border-slate-300 ${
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
          className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition-colors hover:border-sky-300 ${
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
          className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition-colors hover:border-amber-300 ${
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
          className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-xs transition-colors hover:border-emerald-300 ${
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
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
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

                            {/* More Options Popover Menu via Portal to prevent clipping/scrollbars */}
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  className="size-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors"
                                  title="خيارات إضافية"
                                >
                                  <MoreHorizontal className="size-3.5" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="w-36 rounded-xl border border-slate-200 bg-white p-1 shadow-lg text-start z-50"
                              >
                                <DropdownMenuItem asChild>
                                  <Link
                                    href={`/casework/interviews/${item.id}`}
                                    className="w-full block rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                                  >
                                    فتح المقابلة
                                  </Link>
                                </DropdownMenuItem>
                                {item.status !== 'CANCELLED' && (
                                  <DropdownMenuItem
                                    onClick={() => setCancelTarget(item.id)}
                                    className="w-full text-start rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                                  >
                                    إلغاء المقابلة
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
          onClick={() => {
            setStudentDropdownOpen(false);
            setGroupDropdownOpen(false);
          }}
        >
          <div
            className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold text-slate-900">برمجة مقابلة جديدة</h2>
                  <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 font-mono text-xs font-bold text-[#1D4ED8]">
                    {nextFormattedNum}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  سيتم توليد الرقم الترتيبي السنوي للمقابلة تلقائياً عند الإنشاء.
                </p>
              </div>
              <button
                type="button"
                onClick={resetModal}
                className="text-slate-400 hover:text-slate-700 size-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors"
                title="إغلاق"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-5">
                {/* 1. نوع المقابلة */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-800">
                    نوع المقابلة <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3.5">
                    {/* فردية */}
                    <div
                      onClick={() => {
                        setNewKind('INDIVIDUAL');
                        setNewFollowUpId('');
                      }}
                      className={`cursor-pointer rounded-2xl border p-3.5 transition-colors flex items-center justify-between ${
                        newKind === 'INDIVIDUAL'
                          ? 'border-[#1E293B] bg-white ring-1 ring-[#1E293B] shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`size-4 rounded-full border flex items-center justify-center shrink-0 ${
                            newKind === 'INDIVIDUAL'
                              ? 'border-[#1E293B]'
                              : 'border-slate-300'
                          }`}
                        >
                          {newKind === 'INDIVIDUAL' && (
                            <div className="size-2 rounded-full bg-[#1E293B]" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900">فردية (تلميذ واحد)</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">جلسة استماع ومتابعة فردية</div>
                        </div>
                      </div>
                      <span className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <User className="size-4.5" />
                      </span>
                    </div>

                    {/* جماعية */}
                    <div
                      onClick={() => {
                        setNewKind('GROUP');
                        setNewFollowUpId('');
                      }}
                      className={`cursor-pointer rounded-2xl border p-3.5 transition-colors flex items-center justify-between ${
                        newKind === 'GROUP'
                          ? 'border-[#1E293B] bg-white ring-1 ring-[#1E293B] shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`size-4 rounded-full border flex items-center justify-center shrink-0 ${
                            newKind === 'GROUP'
                              ? 'border-[#1E293B]'
                              : 'border-slate-300'
                          }`}
                        >
                          {newKind === 'GROUP' && (
                            <div className="size-2 rounded-full bg-[#1E293B]" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900">جماعية (فوج تلاميذ)</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">حصة توجيه أو مرافقة لفوج/قسم</div>
                        </div>
                      </div>
                      <span className="size-9 rounded-xl bg-[#1E293B] text-white flex items-center justify-center shrink-0">
                        <Users className="size-4.5" />
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. الطرف المستفيد */}
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <span className="text-blue-600 text-sm">•</span> الطرف المستفيد
                  </div>

                  {newKind === 'INDIVIDUAL' ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700">
                          التلميذ المعني <span className="text-red-500">*</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 hover:text-slate-900 select-none">
                          <input
                            type="checkbox"
                            checked={withParent}
                            onChange={(e) => setWithParent(e.target.checked)}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          بحضور ولي الأمر
                        </label>
                      </div>

                      {/* Custom Student Searchable Dropdown */}
                      <div className="relative">
                        <div
                          onClick={() => {
                            setStudentDropdownOpen(!studentDropdownOpen);
                            setGroupDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between rounded-xl border bg-white px-3.5 py-2 text-xs transition-colors cursor-pointer shadow-xs ${
                            studentDropdownOpen ? 'border-slate-800 ring-1 ring-slate-800' : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {selectedStudent ? (
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <span className="size-6 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                                {getInitials(selectedStudent.fullName, false)}
                              </span>
                              <span className="font-bold text-slate-900 truncate">
                                {selectedStudent.fullName}
                              </span>
                              {selectedStudent.classCode && (
                                <span className="rounded bg-slate-100 text-slate-600 px-2 py-0.5 font-mono text-[10px]">
                                  {selectedStudent.classCode}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 flex-1 text-slate-400">
                              <Search className="size-3.5 text-slate-400 shrink-0" />
                              <span>ابحث بالاسم أو القسم أو اختر من القائمة...</span>
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 shrink-0 mr-2">
                            {selectedStudent && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedStudent(null);
                                  setNewStudentId(null);
                                  setStudentSearch('');
                                }}
                                className="text-slate-400 hover:text-slate-700 text-xs p-0.5 rounded"
                              >
                                ✕
                              </button>
                            )}
                            <ChevronDown className="size-3.5 text-slate-400" />
                          </div>
                        </div>

                        {/* Dropdown Menu */}
                        {studentDropdownOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute top-full right-0 left-0 mt-1 z-40 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden text-start"
                          >
                            <div className="p-2 border-b border-slate-100 bg-slate-50/50">
                              <div className="relative">
                                <Search className="absolute right-3 top-2.5 size-3.5 text-slate-400 pointer-events-none" />
                                <input
                                  type="text"
                                  autoFocus
                                  value={studentSearch}
                                  onChange={(e) => setStudentSearch(e.target.value)}
                                  placeholder="ابحث بالاسم أو القسم..."
                                  className="w-full rounded-lg border border-slate-200 bg-white pr-8 pl-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400"
                                />
                              </div>
                            </div>

                            <div className="max-h-56 overflow-y-auto p-1 divide-y divide-slate-50">
                              {studentsList.length === 0 ? (
                                <div className="py-6 text-center text-xs text-slate-400">
                                  لا توجد نتائج مطابقة
                                </div>
                              ) : (
                                studentsList.map((st) => (
                                  <div
                                    key={st.id}
                                    onClick={() => {
                                      setSelectedStudent(st);
                                      setNewStudentId(st.id);
                                      setStudentDropdownOpen(false);
                                    }}
                                    className={`p-2 rounded-lg flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors ${
                                      newStudentId === st.id ? 'bg-blue-50/40' : ''
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="size-7 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                                        {getInitials(st.fullName, false)}
                                      </span>
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-slate-800 truncate">
                                          {st.fullName}
                                        </div>
                                        <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                                          {st.classCode ? `قسم ${st.classCode}` : 'متمدرس'}
                                        </div>
                                      </div>
                                    </div>

                                    {st.classCode && (
                                      <span className="rounded bg-slate-100 text-slate-600 px-2 py-0.5 font-mono text-[10px] shrink-0">
                                        {st.classCode}
                                      </span>
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        الفوج أو القسم المعني <span className="text-red-500">*</span>
                      </label>

                      {/* Custom Group / Class Searchable Dropdown */}
                      <div className="relative">
                        <div
                          onClick={() => {
                            setGroupDropdownOpen(!groupDropdownOpen);
                            setStudentDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between rounded-xl border bg-white px-3.5 py-2 text-xs transition-colors cursor-pointer shadow-xs ${
                            groupDropdownOpen ? 'border-slate-800 ring-1 ring-slate-800' : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {selectedGroupTitle ? (
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <span className="size-6 rounded-full bg-purple-50 border border-purple-100 text-purple-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                                ف.ج
                              </span>
                              <span className="font-bold text-slate-900 truncate">
                                {selectedGroupTitle}
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 flex-1 text-slate-400">
                              <Search className="size-3.5 text-slate-400 shrink-0" />
                              <span>ابحث عن فوج أو قسم تربوي...</span>
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 shrink-0 mr-2">
                            {selectedGroupTitle && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedGroupTitle('');
                                  setNewGroupId('');
                                  setSelectedClassId(null);
                                  setGroupSearch('');
                                }}
                                className="text-slate-400 hover:text-slate-700 text-xs p-0.5 rounded"
                              >
                                ✕
                              </button>
                            )}
                            <ChevronDown className="size-3.5 text-slate-400" />
                          </div>
                        </div>

                        {/* Dropdown Menu */}
                        {groupDropdownOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute top-full right-0 left-0 mt-1 z-40 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden text-start"
                          >
                            <div className="p-2 border-b border-slate-100 bg-slate-50/50">
                              <div className="relative">
                                <Search className="absolute right-3 top-2.5 size-3.5 text-slate-400 pointer-events-none" />
                                <input
                                  type="text"
                                  autoFocus
                                  value={groupSearch}
                                  onChange={(e) => setGroupSearch(e.target.value)}
                                  placeholder="ابحث باسم القسم أو الفوج..."
                                  className="w-full rounded-lg border border-slate-200 bg-white pr-8 pl-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400"
                                />
                              </div>
                            </div>

                            <div className="max-h-56 overflow-y-auto p-1 divide-y divide-slate-50">
                              {availableGroupsAndClasses.length === 0 ? (
                                <div className="py-6 text-center text-xs text-slate-400">
                                  لا توجد أقسام أو أفواج مطابقة
                                </div>
                              ) : (
                                availableGroupsAndClasses.map((item) => (
                                  <div
                                    key={item.id}
                                    onClick={() => {
                                      setSelectedGroupTitle(item.title);
                                      if (item.type === 'GROUP') {
                                        setNewGroupId(item.rawId);
                                        setSelectedClassId(null);
                                      } else {
                                        setSelectedClassId(item.rawId);
                                        setNewGroupId('');
                                      }
                                      setGroupDropdownOpen(false);
                                    }}
                                    className="p-2 rounded-lg flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="size-7 rounded-full bg-blue-50 border border-blue-100 text-blue-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                                        {item.initials}
                                      </span>
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-slate-800 truncate">
                                          {item.title}
                                        </div>
                                        <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                                          {item.subtitle}
                                        </div>
                                      </div>
                                    </div>

                                    <span className="rounded bg-slate-100 text-slate-600 px-2 py-0.5 font-mono text-[10px] shrink-0">
                                      {item.badge}
                                    </span>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. التفاصيل والبرمجة */}
                <div className="space-y-3 pt-1">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <span className="text-blue-600 text-sm">•</span> التفاصيل والبرمجة
                  </div>

                  {/* 1. اختيار التشخيص (المجال) */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">التشخيص (المجال)</label>
                    <SearchSelection
                      mode="single"
                      variant="dropdown"
                      value={newDiagnosisCategory}
                      onChange={(val) => {
                        const cat = val ? String(val) : '';
                        setNewDiagnosisCategory(cat);
                        const validIds = newDiagnosisIds.filter((id) => {
                          const d = diagnoses.find((item) => item.id === id);
                          return d && d.categoryAr === cat;
                        });
                        setNewDiagnosisIds(validIds);
                        setNewDiagnosisId(validIds.length > 0 ? validIds[0]! : '');
                      }}
                      options={diagnosisCategoryOptions}
                      placeholder="ابحث واختر التشخيص..."
                      searchPlaceholder="ابحث في قائمة التشخيصات..."
                      clearable={true}
                      emptyText="لا توجد تشخيصات متاحة"
                      noResultsText="لا توجد نتائج مطابقة للبحث"
                    />
                  </div>

                  {/* 2. مظاهر التشخيص المتفرعة منه */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      مظاهر التشخيص المتفرعة منه (اختياري)
                    </label>
                    <SearchSelection
                      mode="multiple"
                      variant="dropdown"
                      value={newDiagnosisIds}
                      onChange={(vals: (string | number)[]) => {
                        const ids = Array.isArray(vals) ? vals.map(Number) : [];
                        setNewDiagnosisIds(ids);
                        setNewDiagnosisId(ids.length > 0 ? ids[0]! : '');
                        if (!newDiagnosisCategory && ids.length > 0) {
                          const firstDiag = diagnoses.find((d) => d.id === ids[0]);
                          if (firstDiag) setNewDiagnosisCategory(firstDiag.categoryAr);
                        }
                      }}
                      options={filteredManifestationOptions}
                      placeholder={
                        newDiagnosisCategory
                          ? `اختر مظاهر التشخيص الخاصة بـ (${newDiagnosisCategory})...`
                          : 'اختر التشخيص أولاً أو ابحث مباشرة...'
                      }
                      searchPlaceholder={
                        newDiagnosisCategory
                          ? `ابحث في مظاهر ${newDiagnosisCategory}...`
                          : 'ابحث في مظاهر التشخيص...'
                      }
                      clearable={true}
                      emptyText={
                        newDiagnosisCategory
                          ? `لا توجد مظاهر مسجلة لـ ${newDiagnosisCategory}`
                          : 'لا توجد مظاهر تشخيص متاحة'
                      }
                      noResultsText="لا توجد نتائج مطابقة للبحث"
                    />
                  </div>

                  {/* تاريخ وتوقيت البرمجة */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      تاريخ وتوقيت البرمجة (اختياري)
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="relative">
                        <input
                          type="date"
                          value={newScheduledDate}
                          onChange={(e) => setNewScheduledDate(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                        />
                      </div>
                      <div className="relative">
                        <input
                          type="time"
                          value={newScheduledTime}
                          onChange={(e) => setNewScheduledTime(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* ملاحظات أو هدف الجلسة */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">ملاحظات أو هدف الجلسة</label>
                    <textarea
                      rows={3}
                      value={newNotes}
                      onChange={(e) => setNewNotes(e.target.value)}
                      placeholder="موضوع أو سبب برمجة المقابلة..."
                      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400 resize-none shadow-xs"
                    />
                  </div>
                </div>

                {/* 4. بدء المقابلة فوراً بعد الإنشاء */}
                <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-800">بدء المقابلة فوراً بعد الإنشاء</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      تفعيل حالة "جارية الآن" والانتقال المباشر لوضع العرض النشط
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={startImmediately}
                    onClick={() => setStartImmediately(!startImmediately)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-slate-400 ${
                      startImmediately ? 'bg-blue-600' : 'bg-slate-200'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block size-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        startImmediately ? '-translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-3.5 border-t border-slate-100 bg-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>الحالة عند الإنشاء:</span>
                  {startImmediately ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                      <span className="size-1.5 rounded-full bg-sky-500" />
                      جارية الآن
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      <span className="size-1.5 rounded-full bg-amber-500" />
                      مبرمجة
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={resetModal}
                    className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] px-4 text-xs font-semibold text-white shadow-xs disabled:opacity-50 transition-colors"
                  >
                    <Calendar className="size-3.5" />
                    {creating ? 'جاري الحفظ…' : 'إنشاء المقابلة'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
