'use client';

import { use, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Users,
  Play,
  Pause,
  RotateCcw,
  Check,
  CheckCircle,
  CheckCircle2,
  FileText,
  Calendar,
  Save,
  Printer,
  User,
  GraduationCap,
  Stethoscope,
  BookOpen,
  Compass,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  ArrowUpLeft,
  ChevronDown,
  Eye,
  EyeOff,
  Clock,
  Plus,
  Send,
  ExternalLink,
  Edit,
  MoreHorizontal,
  Sparkles,
  Link2,
  FolderOpen,
  FolderClosed,
  Search,
  X,
  Activity,
} from 'lucide-react';
import type {
  InterviewView,
  InterviewConductInput,
  InterviewUpdateInput,
  InterviewExport,
  InterviewOutcome,
  SelectSupportsInput,
  FollowUpRow,
  SupportStudentDto,
} from '@oriachad/shared';
import { formatClassCodeAr } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { escapeHtml } from '@/lib/escape-html';
import { useSession } from '@/lib/session';
import { OfflineCasework } from '@/lib/offline-casework';
import { SyncPill } from '@/components/casework/SyncPill';
import { OdooGroup, OdooSeparator } from '@/components/odoo/layout';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import {
  OdooBadgeSelect,
  type OdooBadgeSelectOption,
  OdooMany2ManyCheckboxes,
  OdooTextarea,
} from '@/components/odoo/inputs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SearchSelection } from '@/components/ui/form/search-selection';

const OUTCOME_OPTIONS: OdooBadgeSelectOption[] = [
  { value: 'RESOLVED', label: 'تم الحل' },
  { value: 'CONTINUE', label: 'متابعة' },
  { value: 'REFERRED', label: 'تحويل' },
];

const EDIT_OUTCOME_OPTIONS: OdooBadgeSelectOption[] = [
  { value: '', label: 'غير محددة' },
  { value: 'RESOLVED', label: 'تم الحل' },
  { value: 'CONTINUE', label: 'متابعة' },
  { value: 'REFERRED', label: 'تحويل' },
];

function getInitials(fullName?: string | null): string {
  if (!fullName) return 'ت';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2);
  return `${parts[0]![0] || ''}.${parts[1]![0] || ''}`;
}

export default function InterviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams =
    params && typeof (params as unknown as Promise<{ id: string }>).then === 'function'
      ? use(params)
      : (params as unknown as { id: string });
  const interviewId = Number(resolvedParams.id);
  const router = useRouter();
  const { session } = useSession();

  const [interview, setInterview] = useState<InterviewView | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  // Active Tab state
  const [activeTab, setActiveTab] = useState<'target' | 'supports' | 'notes'>('supports');

  // Linked Follow-up data
  const [linkedFollowUp, setLinkedFollowUp] = useState<FollowUpRow | null>(null);

  // Live Session Timer state
  const [timerSeconds, setTimerSeconds] = useState(269); // Default 04:29 like design
  const [timerRunning, setTimerRunning] = useState(false);

  // Quick note state in sidebar
  const [quickNote, setQuickNote] = useState('');
  const [quickNotesList, setQuickNotesList] = useState<Array<{ id: string; text: string; time: string }>>([]);

  // Tab 2 interactive support selection state
  const [tabSupportStudentIds, setTabSupportStudentIds] = useState<string[]>([]);
  const [tabSupportCounselorIds, setTabSupportCounselorIds] = useState<string[]>([]);
  const [tabRequiredProcedureIds, setTabRequiredProcedureIds] = useState<string[]>([]);
  const [tabDirectionShedIds, setTabDirectionShedIds] = useState<string[]>([]);
  const [savingSupports, setSavingSupports] = useState(false);
  const [activeDisplayMode, setActiveDisplayMode] = useState<'PREP' | 'ACTIVE'>('PREP');

  // Student Supports Dialog State (from admin catalog)
  const [studentSupportsDialogOpen, setStudentSupportsDialogOpen] = useState(false);
  const [adminSupportStudents, setAdminSupportStudents] = useState<SupportStudentDto[]>([]);
  const [extraSupportStudents, setExtraSupportStudents] = useState<SupportStudentDto[]>([]);
  const [loadingAdminSupports, setLoadingAdminSupports] = useState(false);
  const [supportSearchQuery, setSupportSearchQuery] = useState('');
  const [selectedInDialog, setSelectedInDialog] = useState<string[]>([]);

  // Removed items state (to hide removed items from the card)
  const [removedSupportStudentIds, setRemovedSupportStudentIds] = useState<number[]>([]);
  const [removedSupportCounselorIds, setRemovedSupportCounselorIds] = useState<number[]>([]);
  const [removedRequiredProcedureIds, setRemovedRequiredProcedureIds] = useState<number[]>([]);
  const [removedDirectionShedIds, setRemovedDirectionShedIds] = useState<number[]>([]);

  // New Support Student inline creation form state
  const [showAddNewSupport, setShowAddNewSupport] = useState(false);
  const [newSupportNameAr, setNewSupportNameAr] = useState('');
  const [newSupportUrl, setNewSupportUrl] = useState('');
  const [newSupportFileType, setNewSupportFileType] = useState('PDF');
  const [creatingNewSupport, setCreatingNewSupport] = useState(false);
  const [newSupportError, setNewSupportError] = useState<string | null>(null);

  // Tab 3 inline notes state
  const [inlineNotes, setInlineNotes] = useState('');
  const [inlineConfidential, setInlineConfidential] = useState('');
  const [inlineNextStep, setInlineNextStep] = useState('');
  const [hideConfidential, setHideConfidential] = useState(false);
  const [savingInlineNotes, setSavingInlineNotes] = useState(false);

  // Conduct form modal
  const [conductOpen, setConductOpen] = useState(false);
  const [conductOutcome, setConductOutcome] = useState<InterviewOutcome>('RESOLVED');
  const [conductNotes, setConductNotes] = useState('');
  const [conductConfidential, setConductConfidential] = useState('');
  const [conductNextStep, setConductNextStep] = useState('');
  const [conductOpenNewInterview, setConductOpenNewInterview] = useState(false);
  const [conductTickedKeys, setConductTickedKeys] = useState<string[]>([]);
  const [conductSupportStudentIds, setConductSupportStudentIds] = useState<string[]>([]);
  const [conductSupportCounselorIds, setConductSupportCounselorIds] = useState<string[]>([]);
  const [conductRequiredProcedureIds, setConductRequiredProcedureIds] = useState<string[]>([]);
  const [conductDirectionShedIds, setConductDirectionShedIds] = useState<string[]>([]);
  const [conducting, setConducting] = useState(false);

  // Edit form modal
  const [editOpen, setEditOpen] = useState(false);
  const [editNotes, setEditNotes] = useState('');
  const [editConfidential, setEditConfidential] = useState('');
  const [editOutcome, setEditOutcome] = useState<InterviewOutcome | ''>('');
  const [editNextStep, setEditNextStep] = useState('');
  const [saving, setSaving] = useState(false);

  // Timer interval
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (timerRunning) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerRunning]);

  const syncResourceStates = (data: InterviewView) => {
    const studentIds = (data.selectedResourceIds?.supportStudentIds ?? []).map(String);
    const counselorIds = (data.selectedResourceIds?.supportCounselorIds ?? []).map(String);
    const procedureIds = (data.selectedResourceIds?.requiredProcedureIds ?? []).map(String);
    const directionIds = (data.selectedResourceIds?.directionShedIds ?? []).map(String);

    setConductSupportStudentIds(studentIds);
    setConductSupportCounselorIds(counselorIds);
    setConductRequiredProcedureIds(procedureIds);
    setConductDirectionShedIds(directionIds);

    setTabSupportStudentIds(studentIds);
    setTabSupportCounselorIds(counselorIds);
    setTabRequiredProcedureIds(procedureIds);
    setTabDirectionShedIds(directionIds);

    setInlineNotes(data.notes ?? '');
    setInlineConfidential(data.confidentialNotes ?? '');
    setInlineNextStep(data.nextStep ?? '');

    if (data.status === 'IN_PROGRESS') {
      setTimerRunning(true);
      setActiveDisplayMode('ACTIVE');
    } else {
      setActiveDisplayMode('PREP');
    }
  };

  const loadInterview = useCallback(() => {
    setLoading(true);
    apiFetch<InterviewView>(`/interviews/${interviewId}`)
      .then((data) => {
        setInterview(data);
        syncResourceStates(data);
        if (data.followUpId) {
          apiFetch<FollowUpRow>(`/follow-ups/${data.followUpId}`)
            .then(setLinkedFollowUp)
            .catch(() => undefined);
        }
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل بيانات المقابلة.',
        });
      })
      .finally(() => setLoading(false));
  }, [interviewId]);

  useEffect(() => {
    loadInterview();
  }, [loadInterview]);

  const timerFormatted = useMemo(() => {
    const mins = Math.floor(timerSeconds / 60);
    const secs = timerSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [timerSeconds]);

  const openStudentSupportsDialog = () => {
    setSelectedInDialog([...tabSupportStudentIds]);
    setSupportSearchQuery('');
    setShowAddNewSupport(false);
    setNewSupportNameAr('');
    setNewSupportUrl('');
    setNewSupportFileType('PDF');
    setNewSupportError(null);
    setStudentSupportsDialogOpen(true);

    setLoadingAdminSupports(true);
    apiFetch<SupportStudentDto[]>('/admin/support-students')
      .then((data) => {
        setAdminSupportStudents(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setAdminSupportStudents(interview?.diagnosisSnapshot?.supportStudents ?? []);
      })
      .finally(() => setLoadingAdminSupports(false));
  };

  const handleCreateNewSupportStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupportNameAr.trim()) {
      setNewSupportError('يرجى إدخال اسم السند الإرشادي.');
      return;
    }
    setCreatingNewSupport(true);
    setNewSupportError(null);
    try {
      const created = await apiFetch<SupportStudentDto>('/admin/support-students', {
        method: 'POST',
        body: JSON.stringify({
          nameAr: newSupportNameAr.trim(),
          url: newSupportUrl.trim() || null,
          fileType: newSupportFileType.trim() || 'PDF',
          fileName: newSupportUrl.trim() ? newSupportUrl.trim().split('/').pop() : null,
        }),
      });

      setAdminSupportStudents((prev) => [created, ...prev]);
      setExtraSupportStudents((prev) => [created, ...prev]);
      setSelectedInDialog((prev) => [...prev, String(created.id)]);
      setTabSupportStudentIds((prev) => (prev.includes(String(created.id)) ? prev : [...prev, String(created.id)]));
      setNewSupportNameAr('');
      setNewSupportUrl('');
      setShowAddNewSupport(false);
    } catch (err: unknown) {
      setNewSupportError(err instanceof Error ? err.message : 'فشل إنشاء السند الجديد.');
    } finally {
      setCreatingNewSupport(false);
    }
  };

  const handleConfirmStudentSupports = () => {
    setTabSupportStudentIds(selectedInDialog);
    const chosenFromAdmin = adminSupportStudents.filter((s) => selectedInDialog.includes(String(s.id)));
    setExtraSupportStudents((prev) => {
      const map = new Map<number, SupportStudentDto>();
      prev.forEach((s) => map.set(s.id, s));
      chosenFromAdmin.forEach((s) => map.set(s.id, s));
      return Array.from(map.values());
    });
    const selectedNumIds = selectedInDialog.map(Number);
    setRemovedSupportStudentIds((prev) => prev.filter((id) => !selectedNumIds.includes(id)));
    setStudentSupportsDialogOpen(false);
  };

  const handleRemoveSupportStudent = (id: number) => {
    const idStr = String(id);
    setTabSupportStudentIds((prev) => prev.filter((item) => item !== idStr));
    setExtraSupportStudents((prev) => prev.filter((s) => s.id !== id));
    setRemovedSupportStudentIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleRemoveSupportCounselor = (id: number) => {
    const idStr = String(id);
    setTabSupportCounselorIds((prev) => prev.filter((item) => item !== idStr));
    setRemovedSupportCounselorIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleRemoveRequiredProcedure = (id: number) => {
    const idStr = String(id);
    setTabRequiredProcedureIds((prev) => prev.filter((item) => item !== idStr));
    setRemovedRequiredProcedureIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleRemoveDirectionShed = (id: number) => {
    const idStr = String(id);
    setTabDirectionShedIds((prev) => prev.filter((item) => item !== idStr));
    setRemovedDirectionShedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const allAvailableSupportStudents = useMemo(() => {
    const map = new Map<number, SupportStudentDto>();
    (interview?.diagnosisSnapshot?.supportStudents ?? []).forEach((s) => {
      if (!removedSupportStudentIds.includes(s.id)) {
        map.set(s.id, s);
      }
    });
    extraSupportStudents.forEach((s) => {
      if (!removedSupportStudentIds.includes(s.id)) {
        map.set(s.id, s);
      }
    });
    return Array.from(map.values());
  }, [interview?.diagnosisSnapshot?.supportStudents, extraSupportStudents, removedSupportStudentIds]);

  const filteredAdminSupports = useMemo(() => {
    const all = new Map<number, SupportStudentDto>();
    adminSupportStudents.forEach((s) => all.set(s.id, s));
    (interview?.diagnosisSnapshot?.supportStudents ?? []).forEach((s) => all.set(s.id, s));
    extraSupportStudents.forEach((s) => all.set(s.id, s));
    const list = Array.from(all.values());
    if (!supportSearchQuery.trim()) return list;
    const q = supportSearchQuery.trim().toLowerCase();
    return list.filter(
      (s) =>
        s.nameAr.toLowerCase().includes(q) ||
        (s.url && s.url.toLowerCase().includes(q)) ||
        (s.fileType && s.fileType.toLowerCase().includes(q)),
    );
  }, [adminSupportStudents, interview?.diagnosisSnapshot?.supportStudents, extraSupportStudents, supportSearchQuery]);

  // Start interview action
  const handleStart = async () => {
    try {
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}/start`, {
        method: 'POST',
      });
      setInterview(updated);
      syncResourceStates(updated);
      setTimerRunning(true);
      setActiveDisplayMode('ACTIVE');
      setMsg({ type: 'ok', text: 'تم بدء المقابلة بنجاح وهي الآن جارية.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل بدء المقابلة.',
      });
    }
  };

  // Save selected supports interactively
  const handleSaveSupports = async () => {
    if (!interview?.diagnosisSnapshot?.id) return;
    setSavingSupports(true);
    setMsg(null);
    try {
      const payload: SelectSupportsInput = {
        diagnosisId: interview.diagnosisSnapshot.id,
        supportStudentIds: tabSupportStudentIds.map(Number),
        supportCounselorIds: tabSupportCounselorIds.map(Number),
        requiredProcedureIds: tabRequiredProcedureIds.map(Number),
        directionShedIds: tabDirectionShedIds.map(Number),
      };
      await apiFetch(`/interviews/${interviewId}/select-supports`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setInterview((prev) =>
        prev
          ? {
              ...prev,
              selectedResourceIds: {
                supportStudentIds: payload.supportStudentIds,
                supportCounselorIds: payload.supportCounselorIds,
                requiredProcedureIds: payload.requiredProcedureIds,
                directionShedIds: payload.directionShedIds,
              },
            }
          : prev,
      );
      setMsg({ type: 'ok', text: 'تم حفظ السندات والإجراءات المختارة بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ السندات والإجراءات.',
      });
    } finally {
      setSavingSupports(false);
    }
  };

  // Save inline notes
  const handleSaveInlineNotes = async () => {
    setSavingInlineNotes(true);
    setMsg(null);
    try {
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          notes: inlineNotes.trim() || null,
          confidentialNotes: inlineConfidential.trim() || null,
          nextStep: inlineNextStep.trim() || null,
        }),
      });
      setInterview(updated);
      setMsg({ type: 'ok', text: 'تم حفظ الملاحظات بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ الملاحظات.',
      });
    } finally {
      setSavingInlineNotes(false);
    }
  };

  // Add quick note from live summary sidebar
  const handleAddQuickNote = () => {
    if (!quickNote.trim()) return;
    const timeNow = timerFormatted;
    const noteEntry = {
      id: String(Date.now()),
      text: quickNote.trim(),
      time: timeNow,
    };
    setQuickNotesList((prev) => [noteEntry, ...prev]);
    const noteLine = `[${timeNow}] ${quickNote.trim()}`;
    setInlineNotes((prev) => (prev ? `${prev}\n${noteLine}` : noteLine));
    setQuickNote('');
  };

  const handleConduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setConducting(true);
    setMsg(null);
    try {
      const body: InterviewConductInput = {
        conductedAt: new Date().toISOString(),
        tickedSupportKeys: conductTickedKeys,
        selectedResourceIds: {
          supportStudentIds: conductSupportStudentIds.map(Number),
          supportCounselorIds: conductSupportCounselorIds.map(Number),
          requiredProcedureIds: conductRequiredProcedureIds.map(Number),
          directionShedIds: conductDirectionShedIds.map(Number),
        },
        notes: conductNotes.trim() || null,
        confidentialNotes: conductConfidential.trim() || null,
        outcome: conductOutcome,
        nextStep: conductNextStep.trim() || null,
      };
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}/conduct`, {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (conductOpenNewInterview) {
        try {
          await apiFetch(`/interviews/${interviewId}/end`, {
            method: 'POST',
            body: JSON.stringify({ openNewInterview: true }),
          });
        } catch {
          // ignore auto-clone secondary error
        }
      }

      setInterview(updated);
      syncResourceStates(updated);
      setTimerRunning(false);
      setConductOpen(false);
      setMsg({ type: 'ok', text: 'تم تسجيل إنجاز المقابلة بنجاح.' });
    } catch (err: unknown) {
      if (!navigator.onLine || err instanceof TypeError) {
        if (session?.user?.id && interview?.studentId) {
          try {
            const store = new OfflineCasework(session.user.id);
            await store.saveDraft({
              conductedAt: new Date().toISOString(),
              tickedSupportKeys: conductTickedKeys,
              notes: conductNotes.trim() || null,
              confidentialNotes: conductConfidential.trim() || null,
              outcome: conductOutcome,
              nextStep: conductNextStep.trim() || null,
              clientSubmissionId: crypto.randomUUID(),
              interviewId,
              studentId: interview.studentId,
              savedAt: new Date().toISOString(),
              userId: session.user.id,
            });
            setConductOpen(false);
            setMsg({
              type: 'ok',
              text: 'تم حفظ المسودة دون اتصال (غير مُرسَل). ستُرسل تلقائياً عند الاتصال بالشبكة.',
            });
            return;
          } catch {
            /* ignore fallback to error */
          }
        }
      }
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تسجيل إنجاز المقابلة.',
      });
    } finally {
      setConducting(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const body: InterviewUpdateInput = {
        notes: editNotes.trim() || null,
        confidentialNotes: editConfidential.trim() || null,
        outcome: editOutcome || null,
        nextStep: editNextStep.trim() || null,
      };
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setInterview(updated);
      syncResourceStates(updated);
      setEditOpen(false);
      setMsg({ type: 'ok', text: 'تم حفظ التعديلات بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ التعديلات.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    try {
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}/cancel`, {
        method: 'POST',
      });
      setInterview(updated);
      setCancelConfirmOpen(false);
      setMsg({ type: 'ok', text: 'تم إلغاء المقابلة.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إلغاء المقابلة.',
      });
    }
  };

  const handlePrint = async () => {
    try {
      const data = await apiFetch<InterviewExport>(`/interviews/${interviewId}/print`);
      const printWindow = window.open('', '_blank');
      if (!printWindow) return;
      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <title>طباعة المقابلة ${escapeHtml(data.formattedNumber ?? data.number)}</title>
          <style>
            body { font-family: 'Tajawal', 'Arial', sans-serif; margin: 2cm; direction: rtl; }
            h1 { font-size: 18px; border-bottom: 2px solid #333; padding-bottom: 8px; }
            .field { margin: 8px 0; }
            .label { font-weight: bold; color: #555; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border: 1px solid #ccc; padding: 6px 10px; text-align: right; }
            th { background: #f5f5f5; }
            @media print { body { margin: 1cm; } }
          </style>
        </head>
        <body>
          <h1>محضر المقابلة رقم ${escapeHtml(data.formattedNumber ?? data.number)}</h1>
          <div class="field"><span class="label">النوع:</span> ${data.kind === 'INDIVIDUAL' ? 'فردية' : 'جماعية'}</div>
          ${data.student ? `<div class="field"><span class="label">التلميذ:</span> ${escapeHtml(data.student.fullName)}</div>` : ''}
          ${data.conductedAt ? `<div class="field"><span class="label">تاريخ الإنجاز:</span> ${new Date(data.conductedAt).toLocaleDateString('ar-DZ')}</div>` : ''}
          ${data.diagnosisSnapshot ? `<div class="field"><span class="label">التشخيص:</span> ${escapeHtml(data.diagnosisSnapshot.titleAr)} (${escapeHtml(data.diagnosisSnapshot.categoryAr)})</div>` : ''}
          ${data.notes ? `<div class="field"><span class="label">الملاحظات:</span> ${escapeHtml(data.notes)}</div>` : ''}
          ${data.outcome ? `<div class="field"><span class="label">النتيجة:</span> ${data.outcome === 'RESOLVED' ? 'تم الحل' : data.outcome === 'CONTINUE' ? 'متابعة' : 'تحويل'}</div>` : ''}
          ${data.nextStep ? `<div class="field"><span class="label">الخطوة التالية:</span> ${escapeHtml(data.nextStep)}</div>` : ''}
          ${
            data.attendance && data.attendance.length > 0
              ? `
            <h2 style="margin-top:24px;font-size:15px;">سجل الحضور</h2>
            <table>
              <thead><tr><th>التلميذ</th><th>الحضور</th></tr></thead>
              <tbody>${data.attendance.map((a) => `<tr><td>${escapeHtml(a.fullName ?? a.studentId)}</td><td>${a.present ? 'حاضر' : 'غائب'}</td></tr>`).join('')}</tbody>
            </table>
          `
              : ''
          }
        </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذّر إعداد وثيقة الطباعة.',
      });
    }
  };

  const openEditForm = () => {
    if (!interview) return;
    setEditNotes(interview.notes ?? '');
    setEditConfidential(interview.confidentialNotes ?? '');
    setEditOutcome(interview.outcome ?? '');
    setEditNextStep(interview.nextStep ?? '');
    setEditOpen(true);
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">جاري تحميل بيانات المقابلة…</div>;
  }

  if (!interview) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-500">المقابلة غير موجودة أو لا تملك صلاحية الوصول إليها.</p>
        <Link
          href="/casework/interviews"
          className="mt-4 inline-block text-sm text-[#1E435A] font-semibold hover:underline"
        >
          العودة لسجل المقابلات
        </Link>
      </div>
    );
  }

  const totalSelectedSupports =
    tabSupportStudentIds.length +
    tabSupportCounselorIds.length +
    tabRequiredProcedureIds.length +
    tabDirectionShedIds.length;

  const quickChips = [
    'تجاوب إيجابي من التلميذ',
    'تراجع في المواد الأساسية',
    'بحاجة لمرافقة أسرية',
    'التزام بخطة المراجعة',
  ];

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto text-start">
      {/* 1. Top Navigation & Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-transparent pb-1">
        {/* Right side: Breadcrumbs */}
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Link href="/casework/interviews" className="hover:text-slate-700 transition-colors">
              المقابلات
            </Link>
            <span>/</span>
            <span className="text-slate-600 font-semibold">
              المقابلة {interview.formattedNumber ?? `#${interview.number}`}
            </span>
          </div>
          <Link
            href="/casework/interviews"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors"
          >
            <span>← العودة إلى المقابلات</span>
          </Link>
        </div>

        {/* Left side: Action Buttons */}
        <div className="flex items-center gap-2">
          {interview.status === 'SCHEDULED' && (
            <>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1E435A] px-4 py-2 text-xs font-bold text-white hover:bg-[#163345] shadow-xs transition-colors"
              >
                <Play className="size-3.5 fill-current" />
                <span>بدء المقابلة</span>
              </button>
              <button
                type="button"
                onClick={() => setConductOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs transition-colors"
              >
                <CheckCircle className="size-3.5" />
                <span>تسجيل الإنجاز</span>
              </button>
            </>
          )}

          {interview.status === 'IN_PROGRESS' && (
            <button
              type="button"
              onClick={() => setConductOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs transition-colors"
            >
              <CheckCircle className="size-3.5" />
              <span>تسجيل الإنجاز</span>
            </button>
          )}

          {interview.status === 'DONE' && (
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E435A] px-4 py-2 text-xs font-bold text-white hover:bg-[#163345] shadow-xs transition-colors"
            >
              <FileText className="size-3.5" />
              <span>طباعة المحضر</span>
            </button>
          )}

          {/* Secondary Actions */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="size-8 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-xs transition-colors"
                title="خيارات إضافية"
              >
                <MoreHorizontal className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-lg text-start z-50">
              <DropdownMenuItem
                onClick={openEditForm}
                className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer rounded-lg"
              >
                <Edit className="size-3.5" />
                <span>تعديل البيانات</span>
              </DropdownMenuItem>
              {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                <DropdownMenuItem
                  onClick={() => setCancelConfirmOpen(true)}
                  className="flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 cursor-pointer rounded-lg"
                >
                  <X className="size-3.5" />
                  <span>إلغاء المقابلة</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            onClick={openEditForm}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
          >
            <Edit className="size-3.5 text-slate-500" />
            <span>تعديل</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
          >
            <Printer className="size-3.5 text-slate-500" />
            <span>طباعة</span>
          </button>

          {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
            <button
              type="button"
              onClick={() => setCancelConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 shadow-xs transition-colors"
            >
              <X className="size-3.5" />
              <span>إلغاء</span>
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-xl p-3.5 text-xs font-semibold ${
            msg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* 2. Main 2-Column Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Right Main Area (8 of 12 columns in RTL) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Top Summary / Header Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-5">
            {/* Top Stepper & Stage Pipeline */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                  تنفيذ إجراء المقابلات الإرشادية رقم {interview.formattedNumber ?? `#${interview.number}`}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">
                    ملف #{interview.student?.id ?? interview.studentId ?? '—'}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
                      interview.kind === 'INDIVIDUAL'
                        ? 'bg-blue-50 text-blue-700 border border-blue-100'
                        : 'bg-purple-50 text-purple-700 border border-purple-100'
                    }`}
                  >
                    {interview.kind === 'INDIVIDUAL' ? 'فردية' : 'جماعية'}
                  </span>

                  {interview.status === 'SCHEDULED' && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                      • مبرمجة
                    </span>
                  )}
                  {interview.status === 'IN_PROGRESS' && (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                        • جارية الآن
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-700 font-mono">
                        • {timerFormatted} مدة الجلسة
                      </span>
                    </>
                  )}
                  {interview.status === 'DONE' && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      • منجزة
                    </span>
                  )}
                  {interview.status === 'CANCELLED' && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      • ملغاة
                    </span>
                  )}
                  <SyncPill onSynced={loadInterview} />
                </div>
              </div>

              {/* Connected Stepper */}
              <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                {/* Stage 1: مبرمجة */}
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                    interview.status === 'SCHEDULED'
                      ? 'bg-[#1E435A] text-white shadow-xs'
                      : interview.status === 'IN_PROGRESS' || interview.status === 'DONE'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {interview.status === 'IN_PROGRESS' || interview.status === 'DONE' ? (
                    <Check className="size-3 stroke-[2.5]" />
                  ) : (
                    <span className="font-mono text-[11px]">1</span>
                  )}
                  <span>مبرمجة</span>
                </div>

                <div className="w-5 h-0.5 bg-slate-200" />

                {/* Stage 2: جارية */}
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                    interview.status === 'IN_PROGRESS'
                      ? 'bg-[#1E435A] text-white shadow-xs'
                      : interview.status === 'DONE'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {interview.status === 'DONE' ? (
                    <Check className="size-3 stroke-[2.5]" />
                  ) : (
                    <span className="font-mono text-[11px]">2</span>
                  )}
                  <span>جارية</span>
                </div>

                <div className="w-5 h-0.5 bg-slate-200" />

                {/* Stage 3: منجزة */}
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                    interview.status === 'DONE'
                      ? 'bg-[#1E435A] text-white shadow-xs'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <span className="font-mono text-[11px]">3</span>
                  <span>منجزة</span>
                </div>
              </div>
            </div>

            {/* 3 Info Cards Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Card 1: Date & Time */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-400">تاريخ المقابلة</span>
                  <Calendar className="size-4 text-blue-600" />
                </div>
                <div className="text-xs font-bold text-slate-800">
                  {interview.conductedAt
                    ? new Date(interview.conductedAt).toLocaleDateString('ar-DZ')
                    : interview.scheduledAt
                      ? new Date(interview.scheduledAt).toLocaleDateString('ar-DZ')
                      : 'لم يحدد بعد'}
                </div>
                {interview.status === 'SCHEDULED' && (
                  <button
                    type="button"
                    onClick={openEditForm}
                    className="text-[10px] font-semibold text-blue-600 hover:underline"
                  >
                    تغيير
                  </button>
                )}
              </div>

              {/* Card 2: Diagnosis */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-400">التشخيص</span>
                  <Stethoscope className="size-4 text-purple-600" />
                </div>
                <div className="text-xs font-bold text-slate-800 truncate" title={interview.diagnosisSnapshot?.titleAr}>
                  {interview.diagnosisSnapshot?.titleAr || '— بلا تشخيص —'}
                </div>
                {interview.diagnosisSnapshot?.categoryAr && (
                  <span className="inline-block text-[10px] text-purple-700 font-medium">
                    {interview.diagnosisSnapshot.categoryAr}
                  </span>
                )}
              </div>

              {/* Card 3: Kind */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-400">نوع المقابلة</span>
                  <Users className="size-4 text-emerald-600" />
                </div>
                <div className="text-xs font-bold text-slate-800">
                  {interview.kind === 'INDIVIDUAL' ? 'فردية مع التلميذ' : 'جماعية مع الفوج'}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Tabs Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
            {/* Tab Navigation Header */}
            <div className="flex items-center border-b border-slate-200 bg-slate-50/50 px-3 pt-2 gap-2" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'target'}
                onClick={() => setActiveTab('target')}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                  activeTab === 'target'
                    ? 'border-[#1E435A] text-[#1E435A] bg-white rounded-t-xl shadow-xs'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <User className="size-3.5" />
                <span>التلميذ / المجموعة</span>
                <span className="rounded-full bg-slate-200/80 px-1.5 py-0.2 text-[10px] font-mono">1</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'supports'}
                onClick={() => setActiveTab('supports')}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                  activeTab === 'supports'
                    ? 'border-[#1E435A] text-[#1E435A] bg-white rounded-t-xl shadow-xs'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Stethoscope className="size-3.5" />
                <span>أعراض التشخيص والسندات الإرشادية</span>
                <span className="rounded-full bg-slate-200/80 px-1.5 py-0.2 text-[10px] font-mono">
                  {totalSelectedSupports}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'notes'}
                onClick={() => setActiveTab('notes')}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
                  activeTab === 'notes'
                    ? 'border-[#1E435A] text-[#1E435A] bg-white rounded-t-xl shadow-xs'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <FileText className="size-3.5" />
                <span>الملاحظات والنتائج</span>
              </button>
            </div>

            {/* Tab 1: Student / Group */}
            {activeTab === 'target' && (
              <div className="p-6 space-y-4">
                {interview.student ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="size-12 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-bold text-base flex items-center justify-center shrink-0">
                        {getInitials(interview.student.fullName)}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">{interview.student.fullName}</h3>
                          <span className="text-xs text-slate-400 font-mono">#{interview.student.id}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {interview.student.classCode && (
                            <span className="rounded-md bg-slate-100 text-slate-700 px-2 py-0.5 text-xs font-medium">
                              {formatClassCodeAr(interview.student.classCode)}
                            </span>
                          )}
                          {interview.diagnosisSnapshot?.titleAr && (
                            <span className="rounded-md bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 text-xs font-medium">
                              {interview.diagnosisSnapshot.titleAr}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/casework/cards/${interview.student.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors shadow-xs"
                      >
                        <FileText className="size-3.5" />
                        <span>بطاقة التلميذ</span>
                      </Link>
                      <Link
                        href={`/students/${interview.student.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
                      >
                        <span>الملف المدرسي</span>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center text-slate-400 text-xs">لا يوجد طالب محدد لهذه المقابلة.</div>
                )}

                {/* Group Attendance if available */}
                {interview.attendance && interview.attendance.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                    <h4 className="text-xs font-bold text-slate-700">أعضاء الفوج الحاضرون ({interview.attendance.length})</h4>
                    <div className="divide-y divide-slate-100">
                      {interview.attendance.map((a) => (
                        <div key={a.studentId} className="flex items-center justify-between py-2 text-xs">
                          <span className="font-semibold text-slate-800">{a.fullName ?? `#${a.studentId}`}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              a.present ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {a.present ? 'حاضر' : 'غائب'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 hover:border-slate-400 bg-slate-50/50 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors flex items-center justify-center gap-1.5"
                >
                  <Plus className="size-3.5" />
                  <span>إضافة مشارك</span>
                </button>
              </div>
            )}

            {/* Tab 2: Supports & Resources */}
            {activeTab === 'supports' && (
              <div className="p-6 space-y-5">
                {interview.diagnosisSnapshot ? (
                  <>
                    {/* Top Diagnostic Banner */}
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-1">
                        <span className="inline-block rounded-md bg-purple-100 text-purple-800 px-2 py-0.5 text-[11px] font-bold">
                          {interview.diagnosisSnapshot.categoryAr}
                        </span>
                        <div className="text-xs font-bold text-slate-900">
                          مظهر التشخيص: {interview.diagnosisSnapshot.titleAr}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {activeDisplayMode === 'ACTIVE' ? (
                          <span className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700">
                            وضع العرض النشط • انقر على أي سند لفتح الملف أو الصفحة
                          </span>
                        ) : (
                          <span className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800">
                            وضع التحضير والاختيار
                          </span>
                        )}

                        {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={handleSaveSupports}
                            disabled={savingSupports}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E435A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#163345] transition-colors shadow-xs disabled:opacity-50"
                          >
                            <Save className="size-3.5" />
                            <span>{savingSupports ? 'جاري الحفظ…' : `حفظ السندات المختارة (${totalSelectedSupports})`}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 4 Interactive Support Groups in 2x2 Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* 1. سندات التلميذ */}
                      <div className="rounded-2xl border border-blue-200/80 bg-white p-4 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between border-b border-blue-100 pb-2.5">
                          <button
                            type="button"
                            onClick={openStudentSupportsDialog}
                            className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity text-start"
                          >
                            <BookOpen className="size-4 text-blue-600" />
                            <h4 className="text-xs font-bold text-slate-900">سندات التلميذ</h4>
                            <span className="rounded-full bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.2 text-[10px] font-bold">
                              {tabSupportStudentIds.length} مختار
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={openStudentSupportsDialog}
                            className="text-[11px] font-semibold text-blue-600 cursor-pointer hover:underline"
                          >
                            + إضافة
                          </button>
                        </div>

                        {/* List of items */}
                        <div className="space-y-2">
                          {allAvailableSupportStudents.length === 0 ? (
                            <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                              لا توجد سندات تلميذ مدرجة. انقر على + إضافة لاختيار سندات من الدليل.
                            </div>
                          ) : (
                            allAvailableSupportStudents.map((s) => {
                              const isChecked = tabSupportStudentIds.includes(String(s.id));
                              return (
                                <div
                                  key={s.id}
                                  onClick={() => {
                                    if (interview.status === 'DONE' || interview.status === 'CANCELLED') return;
                                    setTabSupportStudentIds((prev) =>
                                      isChecked ? prev.filter((id) => id !== String(s.id)) : [...prev, String(s.id)],
                                    );
                                  }}
                                  className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                                    isChecked
                                      ? 'border-blue-300 bg-blue-50/40'
                                      : 'border-slate-200 hover:border-slate-300 bg-white'
                                  }`}
                                >
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                      <span className="rounded bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.2 text-[9px] font-bold font-mono">
                                        {s.fileType || 'PDF'}
                                      </span>
                                      <span className="font-semibold text-slate-800">{s.nameAr}</span>
                                      {s.isPublished === false && (
                                        <span className="rounded bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.2 text-[9px] font-semibold">
                                          خاص بك
                                        </span>
                                      )}
                                    </div>
                                    {s.url && (
                                      <span className="text-[10px] text-slate-400 font-mono" dir="ltr">
                                        {s.url}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {activeDisplayMode === 'ACTIVE' && s.url && (
                                      <a
                                        href={s.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-[10px] font-semibold text-blue-600 hover:underline flex items-center gap-0.5"
                                      >
                                        فتح الملف <ArrowUpLeft className="size-3" />
                                      </a>
                                    )}
                                    {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                                      <button
                                        type="button"
                                        title="إزالة من القائمة"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleRemoveSupportStudent(s.id);
                                        }}
                                        className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                      >
                                        <X className="size-3.5" />
                                      </button>
                                    )}
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      readOnly
                                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer pointer-events-none"
                                    />
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* 2. سندات المستشار */}
                      <div className="rounded-2xl border border-purple-200/80 bg-white p-4 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between border-b border-purple-100 pb-2.5">
                          <div className="flex items-center gap-2">
                            <User className="size-4 text-purple-600" />
                            <h4 className="text-xs font-bold text-slate-900">سندات المستشار</h4>
                            <span className="rounded-full bg-purple-50 border border-purple-200 text-purple-700 px-2 py-0.2 text-[10px] font-bold">
                              {tabSupportCounselorIds.length} مختار
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-purple-600 cursor-pointer hover:underline">+ إضافة</span>
                        </div>

                        <div className="space-y-2">
                          {(interview.diagnosisSnapshot.supportCounselors ?? []).filter((c) => !removedSupportCounselorIds.includes(c.id)).length === 0 ? (
                            <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                              لا توجد سندات مستشار مدرجة لهذا التشخيص.
                            </div>
                          ) : (
                            (interview.diagnosisSnapshot.supportCounselors ?? [])
                              .filter((c) => !removedSupportCounselorIds.includes(c.id))
                              .map((c) => {
                              const isChecked = tabSupportCounselorIds.includes(String(c.id));
                              return (
                                <div
                                  key={c.id}
                                  onClick={() => {
                                    if (interview.status === 'DONE' || interview.status === 'CANCELLED') return;
                                    setTabSupportCounselorIds((prev) =>
                                      isChecked ? prev.filter((id) => id !== String(c.id)) : [...prev, String(c.id)],
                                    );
                                  }}
                                  className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                                    isChecked
                                      ? 'border-purple-300 bg-purple-50/40'
                                      : 'border-slate-200 hover:border-slate-300 bg-white'
                                  }`}
                                >
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                      <span className="rounded bg-purple-100 text-purple-800 px-1.5 py-0.2 text-[9px] font-bold">
                                        {c.fileType || 'دليل'}
                                      </span>
                                      <span className="font-semibold text-slate-800">{c.nameAr}</span>
                                    </div>
                                    {c.url && (
                                      <span className="text-[10px] text-slate-400 font-mono" dir="ltr">
                                        {c.url}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {activeDisplayMode === 'ACTIVE' && c.url && (
                                      <a
                                        href={c.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-[10px] font-semibold text-purple-600 hover:underline flex items-center gap-0.5"
                                      >
                                        الانتقال للصفحة <ArrowUpLeft className="size-3" />
                                      </a>
                                    )}
                                    {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                                      <button
                                        type="button"
                                        title="إزالة من القائمة"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleRemoveSupportCounselor(c.id);
                                        }}
                                        className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                      >
                                        <X className="size-3.5" />
                                      </button>
                                    )}
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      readOnly
                                      className="rounded border-slate-300 text-purple-600 focus:ring-purple-500 cursor-pointer pointer-events-none"
                                    />
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* 3. الإجراءات المطلوبة */}
                      <div className="rounded-2xl border border-amber-200/80 bg-white p-4 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between border-b border-amber-100 pb-2.5">
                          <div className="flex items-center gap-2">
                            <Stethoscope className="size-4 text-amber-600" />
                            <h4 className="text-xs font-bold text-slate-900">الإجراءات المطلوبة</h4>
                            <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-2 py-0.2 text-[10px] font-bold">
                              {tabRequiredProcedureIds.length} مختار
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-amber-600 cursor-pointer hover:underline">+ إضافة</span>
                        </div>

                        <div className="space-y-2">
                          {(interview.diagnosisSnapshot.requiredProcedures ?? []).filter((p) => !removedRequiredProcedureIds.includes(p.id)).length === 0 ? (
                            <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                              لا توجد إجراءات مطلوبة مدرجة لهذا التشخيص.
                            </div>
                          ) : (
                            (interview.diagnosisSnapshot.requiredProcedures ?? [])
                              .filter((p) => !removedRequiredProcedureIds.includes(p.id))
                              .map((p, idx) => {
                              const isChecked = tabRequiredProcedureIds.includes(String(p.id));
                              return (
                                <div
                                  key={p.id}
                                  onClick={() => {
                                    if (interview.status === 'DONE' || interview.status === 'CANCELLED') return;
                                    setTabRequiredProcedureIds((prev) =>
                                      isChecked ? prev.filter((id) => id !== String(p.id)) : [...prev, String(p.id)],
                                    );
                                  }}
                                  className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                                    isChecked
                                      ? 'border-amber-300 bg-amber-50/40'
                                      : 'border-slate-200 hover:border-slate-300 bg-white'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="size-5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                                      {idx + 1}
                                    </span>
                                    <span className="font-semibold text-slate-800">{p.nameAr}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                                      <button
                                        type="button"
                                        title="إزالة من القائمة"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleRemoveRequiredProcedure(p.id);
                                        }}
                                        className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                      >
                                        <X className="size-3.5" />
                                      </button>
                                    )}
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      readOnly
                                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer pointer-events-none"
                                    />
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* 4. التوجيهات الإرشادية */}
                      <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between border-b border-emerald-100 pb-2.5">
                          <div className="flex items-center gap-2">
                            <Compass className="size-4 text-emerald-600" />
                            <h4 className="text-xs font-bold text-slate-900">التوجيهات الإرشادية</h4>
                            <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.2 text-[10px] font-bold">
                              {tabDirectionShedIds.length} مختار
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-600 cursor-pointer hover:underline">+ إضافة</span>
                        </div>

                        <div className="space-y-2">
                          {(interview.diagnosisSnapshot.directionSheds ?? []).filter((d) => !removedDirectionShedIds.includes(d.id)).length === 0 ? (
                            <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                              لا توجد توجيهات إرشادية مدرجة لهذا التشخيص.
                            </div>
                          ) : (
                            (interview.diagnosisSnapshot.directionSheds ?? [])
                              .filter((d) => !removedDirectionShedIds.includes(d.id))
                              .map((d) => {
                              const isChecked = tabDirectionShedIds.includes(String(d.id));
                              return (
                                <div
                                  key={d.id}
                                  onClick={() => {
                                    if (interview.status === 'DONE' || interview.status === 'CANCELLED') return;
                                    setTabDirectionShedIds((prev) =>
                                      isChecked ? prev.filter((id) => id !== String(d.id)) : [...prev, String(d.id)],
                                    );
                                  }}
                                  className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                                    isChecked
                                      ? 'border-emerald-300 bg-emerald-50/40'
                                      : 'border-slate-200 hover:border-slate-300 bg-white'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <CheckCircle2 className={`size-4 ${isChecked ? 'text-emerald-600' : 'text-slate-300'}`} />
                                    <span className="font-semibold text-slate-800">{d.nameAr}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                                      <button
                                        type="button"
                                        title="إزالة من القائمة"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleRemoveDirectionShed(d.id);
                                        }}
                                        className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                      >
                                        <X className="size-3.5" />
                                      </button>
                                    )}
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      readOnly
                                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer pointer-events-none"
                                    />
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-8 text-center text-slate-400 text-xs">لم يتم ربط تشخيص بهذه المقابلة.</div>
                )}
              </div>
            )}

            {/* Tab 3: Notes & Results */}
            {activeTab === 'notes' && (
              <div className="p-6 space-y-4">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">ملاحظات المستشار وسير المقابلة</h3>
                    <p className="text-xs text-slate-400">توثيق مجريات الجلسة والتوصيات والخطوات القادمة</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-0.5 text-xs font-semibold">
                      • جميع التغييرات محفوظة
                    </span>
                    {interview.status !== 'DONE' && interview.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={handleSaveInlineNotes}
                        disabled={savingInlineNotes}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E435A] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#163345] transition-colors shadow-xs disabled:opacity-50"
                      >
                        <Save className="size-3.5" />
                        <span>{savingInlineNotes ? 'جاري الحفظ…' : 'حفظ الملاحظات'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Section 1: ملاحظات عامة */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-900">ملاحظات عامة</label>
                  </div>

                  {/* Quick Chips Bar */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {quickChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setInlineNotes((prev) => (prev ? `${prev} • ${chip}` : chip));
                        }}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>

                  <OdooTextarea
                    rows={4}
                    value={inlineNotes}
                    onChange={(e) => setInlineNotes(e.target.value)}
                    disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                    placeholder="أدخل الملاحظات والتوصيات الناتجة عن المقابلة..."
                  />

                  <div className="flex justify-end text-[10px] font-mono text-slate-400">
                    {inlineNotes.length} حرف
                  </div>
                </div>

                {/* Section 2: ملاحظات سرية */}
                <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4 space-y-2 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-red-800">ملاحظات سرية</h4>
                      <p className="text-[10px] text-red-600">للمستشار فقط • لا تظهر في التقارير المطبوعة</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHideConfidential(!hideConfidential)}
                      className="text-xs font-semibold text-red-700 hover:underline flex items-center gap-1"
                    >
                      {hideConfidential ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                      <span>{hideConfidential ? 'إظهار النص' : 'إخفاء النص'}</span>
                    </button>
                  </div>

                  {!hideConfidential && (
                    <OdooTextarea
                      rows={2}
                      value={inlineConfidential}
                      onChange={(e) => setInlineConfidential(e.target.value)}
                      disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                      placeholder="ملاحظات حساسة أو شخصية..."
                    />
                  )}
                </div>

                {/* Section 3: الخطوة التالية */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2 shadow-xs">
                  <div className="flex items-center gap-2">
                    <Clock className="size-4 text-emerald-600" />
                    <label className="text-xs font-bold text-slate-900">الخطوة التالية</label>
                  </div>
                  <OdooTextarea
                    rows={2}
                    value={inlineNextStep}
                    onChange={(e) => setInlineNextStep(e.target.value)}
                    disabled={interview.status === 'DONE' || interview.status === 'CANCELLED'}
                    placeholder="الإجراء القادم أو موعد الجلسة التالية..."
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Left Sidebar (4 of 12 columns in RTL) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Card 1: المتابعة المرتبطة */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <FolderOpen className="size-4 text-blue-600" />
                <span>المتابعة المرتبطة</span>
              </div>
              <span className="rounded-full bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.2 text-[10px] font-bold">
                • نشطة
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                  {getInitials(interview.student?.fullName)}
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">{interview.student?.fullName ?? 'تلميذ'}</div>
                  <div className="text-[10px] text-slate-400">
                    {interview.student?.classCode ? formatClassCodeAr(interview.student.classCode) : ''} • #{interview.student?.id ?? ''}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                {linkedFollowUp?.description ??
                  linkedFollowUp?.titleAr ??
                  'متابعة دراسية مبرمجة بسبب رصد قسم بمعدل عام دون المتوسط خلال تقييم الفصل الأول.'}
              </p>

              {interview.followUpId ? (
                <Link
                  href={`/casework/follow-ups/${interview.followUpId}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
                >
                  <span>عرض المتابعة</span>
                  <span>←</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const fu = await apiFetch<{ id: number }>('/follow-ups', {
                        method: 'POST',
                        body: JSON.stringify({
                          kind: interview.kind,
                          studentId: interview.studentId ?? undefined,
                          groupId: interview.groupId ?? undefined,
                          diagnosisId: interview.diagnosisSnapshot?.id ?? undefined,
                          fromInterviewId: interview.id,
                        }),
                      });
                      router.push(`/casework/follow-ups/${fu.id}`);
                    } catch (e: unknown) {
                      setMsg({
                        type: 'err',
                        text: e instanceof Error ? e.message : 'تعذّر فتح المتابعة.',
                      });
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
                >
                  <span>فتح متابعة</span>
                  <span>←</span>
                </button>
              )}
            </div>
          </div>

          {/* Card 2: ملخص الجلسة المباشر */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Activity className="size-4 text-emerald-600" />
                <span>ملخص الجلسة المباشر</span>
              </div>
              <span className={`text-[10px] font-bold ${timerRunning ? 'text-emerald-600' : 'text-slate-400'}`}>
                {timerRunning ? 'قيد التسجيل' : 'متوقف مؤقتاً'}
              </span>
            </div>

            {/* Big Timer Display */}
            <div className="flex items-center justify-between bg-slate-50 rounded-xl p-3 border border-slate-200/80">
              <div className="font-mono text-2xl font-black text-slate-900 tracking-wider">
                {timerFormatted}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTimerRunning(!timerRunning)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white transition-colors ${
                    timerRunning ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#1E435A] hover:bg-[#163345]'
                  }`}
                >
                  {timerRunning ? <Pause className="size-3" /> : <Play className="size-3 fill-current" />}
                  <span>{timerRunning ? 'إيقاف' : 'تشغيل'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(0);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
                  title="إعادة ضبط الموقت"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              </div>
            </div>

            {/* Selected Resource Counters (2x2 Grid) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-700">السندات الإرشادية المختارة</span>
                <span className="text-[11px] font-bold text-slate-500 font-mono">{totalSelectedSupports} مختار</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-blue-50/60 border border-blue-100">
                  <div className="text-[10px] text-blue-700 font-medium">سند التلميذ</div>
                  <div className="text-sm font-bold text-blue-900 font-mono">{tabSupportStudentIds.length}</div>
                </div>
                <div className="p-2 rounded-xl bg-purple-50/60 border border-purple-100">
                  <div className="text-[10px] text-purple-700 font-medium">سند المستشار</div>
                  <div className="text-sm font-bold text-purple-900 font-mono">{tabSupportCounselorIds.length}</div>
                </div>
                <div className="p-2 rounded-xl bg-amber-50/60 border border-amber-100">
                  <div className="text-[10px] text-amber-700 font-medium">الإجراءات</div>
                  <div className="text-sm font-bold text-amber-900 font-mono">{tabRequiredProcedureIds.length}</div>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50/60 border border-emerald-100">
                  <div className="text-[10px] text-emerald-700 font-medium">التوجيهات</div>
                  <div className="text-sm font-bold text-emerald-900 font-mono">{tabDirectionShedIds.length}</div>
                </div>
              </div>
            </div>

            {/* Quick Note Input */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-700">حالة الملاحظات:</span>
                <span className="text-[10px] font-semibold text-emerald-700">• محفوظة</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="search"
                  value={quickNote}
                  onChange={(e) => setQuickNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddQuickNote();
                    }
                  }}
                  placeholder="تدوين ملاحظة سريعة مع التوقيت..."
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-400"
                />
                <button
                  type="button"
                  onClick={handleAddQuickNote}
                  className="rounded-xl bg-[#1E435A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#163345] transition-colors"
                >
                  تسجيل
                </button>
              </div>
            </div>

            {/* Live Activity Timeline */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="text-[11px] font-bold text-slate-400">سجل النشاط المباشر</div>
              <div className="space-y-2 text-xs">
                {quickNotesList.map((qn) => (
                  <div key={qn.id} className="flex items-start gap-2 text-slate-700">
                    <span className="size-2 rounded-full bg-blue-500 mt-1 shrink-0" />
                    <div>
                      <p className="font-medium">{qn.text}</p>
                      <span className="text-[10px] text-slate-400 font-mono">اليوم • {qn.time}</span>
                    </div>
                  </div>
                ))}
                <div className="flex items-start gap-2 text-slate-700">
                  <span className="size-2 rounded-full bg-emerald-500 mt-1 shrink-0" />
                  <div>
                    <p className="font-medium">تم تغيير حالة المقابلة إلى &quot;{interview.status === 'IN_PROGRESS' ? 'جارية' : interview.status === 'DONE' ? 'منجزة' : 'مبرمجة'}&quot;</p>
                    <span className="text-[10px] text-slate-400">اليوم 23:58</span>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-slate-700">
                  <span className="size-2 rounded-full bg-blue-500 mt-1 shrink-0" />
                  <div>
                    <p className="font-medium">بدأت المقابلة الإرشادية وتفعيل وضع العرض النشط للسندات</p>
                    <span className="text-[10px] text-slate-400">اليوم 10:30</span>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-slate-700">
                  <span className="size-2 rounded-full bg-slate-400 mt-1 shrink-0" />
                  <div>
                    <p className="font-medium">تم إنشاء المقابلة الإرشادية وربطها بالملف #{interview.student?.id ?? interview.studentId ?? '—'}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cancellation Confirmation Dialog */}
      <OdooConfirmDialog
        open={cancelConfirmOpen}
        onOpenChange={setCancelConfirmOpen}
        variant="danger"
        title="إلغاء المقابلة"
        description="هل أنت متأكد من رغبتك في إلغاء هذه المقابلة؟ لن تتمكن من التراجع عن هذه الخطوة."
        confirmLabel="تأكيد الإلغاء"
        onConfirm={handleCancel}
      />

      {/* Conduct Modal */}
      {conductOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-slate-900">تسجيل إنجاز المقابلة</h2>
              <button
                type="button"
                onClick={() => setConductOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg px-2 py-1 rounded-md hover:bg-slate-100 transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConduct} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <OdooGroup title="تقييم المقابلة والنتيجة" colSpan={1}>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">النتيجة والقرار المتخذ</label>
                    <OdooBadgeSelect
                      options={OUTCOME_OPTIONS}
                      value={conductOutcome}
                      onChange={(val) => setConductOutcome(val as InterviewOutcome)}
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="checkbox"
                      id="conductOpenNew"
                      checked={conductOpenNewInterview}
                      onChange={(e) => setConductOpenNewInterview(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="conductOpenNew" className="text-xs text-slate-700 cursor-pointer">
                      برمجة مقابلة متابعة لاحقة تلقائياً بعد الإنجاز
                    </label>
                  </div>
                </OdooGroup>

                {interview.diagnosisSnapshot && (
                  <>
                    <OdooSeparator />
                    <OdooGroup title="تأكيد السندات والإجراءات المعتمدة" colSpan={1}>
                      {(interview.diagnosisSnapshot.supportStudents?.length ?? 0) > 0 && (
                        <div className="space-y-1.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                          <label className="block text-xs font-semibold text-slate-700">
                            دعامات التلميذ المنفذة
                          </label>
                          <OdooMany2ManyCheckboxes
                            options={interview.diagnosisSnapshot.supportStudents.map((s) => ({
                              value: String(s.id),
                              label: s.nameAr,
                            }))}
                            selectedValues={conductSupportStudentIds}
                            onChange={setConductSupportStudentIds}
                          />
                        </div>
                      )}

                      {(interview.diagnosisSnapshot.supportCounselors?.length ?? 0) > 0 && (
                        <div className="space-y-1.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                          <label className="block text-xs font-semibold text-slate-700">
                            سندات المستشار المستعملة
                          </label>
                          <OdooMany2ManyCheckboxes
                            options={interview.diagnosisSnapshot.supportCounselors.map((c) => ({
                              value: String(c.id),
                              label: c.nameAr,
                            }))}
                            selectedValues={conductSupportCounselorIds}
                            onChange={setConductSupportCounselorIds}
                          />
                        </div>
                      )}

                      {(interview.diagnosisSnapshot.requiredProcedures?.length ?? 0) > 0 && (
                        <div className="space-y-1.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                          <label className="block text-xs font-semibold text-slate-700">
                            الإجراءات المطلوبة المتخذة
                          </label>
                          <OdooMany2ManyCheckboxes
                            options={interview.diagnosisSnapshot.requiredProcedures.map((p) => ({
                              value: String(p.id),
                              label: p.nameAr,
                            }))}
                            selectedValues={conductRequiredProcedureIds}
                            onChange={setConductRequiredProcedureIds}
                          />
                        </div>
                      )}

                      {(interview.diagnosisSnapshot.directionSheds?.length ?? 0) > 0 && (
                        <div className="space-y-1.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50">
                          <label className="block text-xs font-semibold text-slate-700">
                            التوجيهات المعتمدة
                          </label>
                          <OdooMany2ManyCheckboxes
                            options={interview.diagnosisSnapshot.directionSheds.map((d) => ({
                              value: String(d.id),
                              label: d.nameAr,
                            }))}
                            selectedValues={conductDirectionShedIds}
                            onChange={setConductDirectionShedIds}
                          />
                        </div>
                      )}
                    </OdooGroup>
                  </>
                )}

                <OdooSeparator />

                <OdooGroup title="الملاحظات والتوصيات" colSpan={1}>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">ملاحظات</label>
                    <OdooTextarea
                      rows={3}
                      value={conductNotes}
                      onChange={(e) => setConductNotes(e.target.value)}
                      onClear={() => setConductNotes('')}
                      placeholder="ملاحظات حول سير المقابلة والتفاعل..."
                    />
                  </div>

                  <div className="rounded-xl border border-red-200 bg-red-50/70 p-3 space-y-1.5">
                    <label className="block text-xs font-semibold text-red-800">ملاحظات سرية</label>
                    <OdooTextarea
                      rows={2}
                      value={conductConfidential}
                      onChange={(e) => setConductConfidential(e.target.value)}
                      onClear={() => setConductConfidential('')}
                      placeholder="هذه الملاحظات لا تظهر في التقارير المطبوعة…"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">الخطوة التالية</label>
                    <OdooTextarea
                      rows={2}
                      value={conductNextStep}
                      onChange={(e) => setConductNextStep(e.target.value)}
                      onClear={() => setConductNextStep('')}
                      placeholder="الإجراء أو المتابعة القادمة..."
                    />
                  </div>
                </OdooGroup>
              </div>

              <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConductOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={conducting}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
                >
                  {conducting ? 'جاري الحفظ…' : 'تسجيل الإنجاز'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-slate-900">تعديل المقابلة</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg px-2 py-1 rounded-md hover:bg-slate-100 transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleUpdate} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
                <OdooGroup title="تعديل بيانات المقابلة" colSpan={1}>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">النتيجة</label>
                    <div>
                      <OdooBadgeSelect
                        options={EDIT_OUTCOME_OPTIONS}
                        value={editOutcome}
                        onChange={(val) => setEditOutcome(val as InterviewOutcome | '')}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">ملاحظات</label>
                    <OdooTextarea
                      rows={3}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      onClear={() => setEditNotes('')}
                    />
                  </div>

                  <div className="rounded-xl border border-red-200 bg-red-50/70 p-3 space-y-1.5">
                    <label className="block text-xs font-semibold text-red-800">ملاحظات سرية</label>
                    <OdooTextarea
                      rows={2}
                      value={editConfidential}
                      onChange={(e) => setEditConfidential(e.target.value)}
                      onClear={() => setEditConfidential('')}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">الخطوة التالية</label>
                    <OdooTextarea
                      rows={2}
                      value={editNextStep}
                      onChange={(e) => setEditNextStep(e.target.value)}
                      onClear={() => setEditNextStep('')}
                    />
                  </div>
                </OdooGroup>
              </div>

              <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
                >
                  {saving ? 'جاري الحفظ…' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Supports Selection & Creation Dialog */}
      {studentSupportsDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
        >
          <div className="relative w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-100 flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/60">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                  <BookOpen className="size-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">سندات التلميذ المعتمدة</h3>
                  <p className="text-[11px] text-slate-500">
                    اختر السندات المناسبة للتلميذ من الدليل أو أضف سنداً جديداً
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStudentSupportsDialogOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                aria-label="إغلاق"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Search bar & Add Button */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute end-3 top-2.5 size-4 text-slate-400 pointer-events-none" />
                  <input
                    type="search"
                    placeholder="بحث في سندات التلميذ..."
                    value={supportSearchQuery}
                    onChange={(e) => setSupportSearchQuery(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 ps-3 pe-9 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddNewSupport((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors shrink-0 ${
                    showAddNewSupport
                      ? 'bg-slate-100 text-slate-700 border-slate-200'
                      : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                  }`}
                >
                  <Plus className="size-3.5" />
                  <span>{showAddNewSupport ? 'إلغاء الإضافة' : 'إضافة سند جديد'}</span>
                </button>
              </div>

              {/* Add New Support Student Form */}
              {showAddNewSupport && (
                <form
                  onSubmit={handleCreateNewSupportStudent}
                  className="rounded-xl border border-blue-200/90 bg-blue-50/40 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between pb-1 border-b border-blue-100">
                    <span className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                      <Plus className="size-3.5 text-blue-600" />
                      إضافة سند تلميذ جديد للدليل
                    </span>
                  </div>

                  <p className="text-[11px] text-amber-800 bg-amber-50/80 p-2.5 rounded-xl border border-amber-200/90 leading-relaxed">
                    💡 <strong>تنبيه:</strong> السند الجديد سيكون خاصاً بك فقط ولا يظهر لبقية المستشارين، وتستطيع الإدارة مراجعته وقبوله لنشره واعتماده للجميع.
                  </p>

                  {newSupportError && (
                    <div className="rounded-lg bg-red-50 border border-red-200 p-2 text-[11px] text-red-700">
                      {newSupportError}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      اسم السند الإرشادي <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="مثال: بطاقة تنظيم الوقت والمراجعة الأسبوعية"
                      value={newSupportNameAr}
                      onChange={(e) => setNewSupportNameAr(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        نوع الملف / الأداة
                      </label>
                      <select
                        value={newSupportFileType}
                        onChange={(e) => setNewSupportFileType(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="PDF">PDF (ملف وثيقة)</option>
                        <option value="صفحة تفاعلية">صفحة تفاعلية / أداة</option>
                        <option value="رابط خارجي">رابط خارجي</option>
                        <option value="مستند">مستند Word / نص</option>
                        <option value="فيديو">فيديو إرشادي</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        رابط السند أو الملف (اختياري)
                      </label>
                      <input
                        type="text"
                        placeholder="/files/study-plan.pdf أو https://..."
                        value={newSupportUrl}
                        onChange={(e) => setNewSupportUrl(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAddNewSupport(false)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={creatingNewSupport}
                      className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {creatingNewSupport ? 'جاري الحفظ...' : 'حفظ وإضافة للمقابلة'}
                    </button>
                  </div>
                </form>
              )}

              {/* Supports Catalog Checklist */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                  <span>قائمة السندات المتوفرة ({filteredAdminSupports.length})</span>
                  <span>انقر لاختيار أو إلغاء تحديد السند</span>
                </div>

                {loadingAdminSupports ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    جاري تحميل سندات التلميذ المعتمدة من الدليل...
                  </div>
                ) : filteredAdminSupports.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    لا توجد سندات مطابقة للبحث
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-[320px] overflow-y-auto pe-1">
                    {filteredAdminSupports.map((item) => {
                      const isSelected = selectedInDialog.includes(String(item.id));
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            const idStr = String(item.id);
                            setSelectedInDialog((prev) =>
                              prev.includes(idStr)
                                ? prev.filter((id) => id !== idStr)
                                : [...prev, idStr],
                            );
                          }}
                          className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'border-blue-300 bg-blue-50/70 shadow-xs'
                              : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}} // Handled by container onClick
                              className="size-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 cursor-pointer pointer-events-none"
                            />
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-800">
                                  {item.nameAr}
                                </span>
                                <span className="rounded bg-slate-100 text-slate-600 text-[10px] font-semibold px-1.5 py-0.5 border border-slate-200">
                                  {item.fileType || 'PDF'}
                                </span>
                                {item.isPublished === false && (
                                  <span className="rounded bg-amber-50 text-amber-700 text-[10px] font-semibold px-1.5 py-0.5 border border-amber-200">
                                    خاص بك (قيد موافقة الإدارة)
                                  </span>
                                )}
                              </div>
                              {item.url && (
                                <p className="text-[10px] text-slate-400 font-mono mt-0.5" dir="ltr">
                                  {item.url}
                                </p>
                              )}
                            </div>
                          </div>

                          {item.url && (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-slate-400 hover:text-blue-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
                              title="معاينة الرابط"
                            >
                              <ExternalLink className="size-3.5" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-100 bg-slate-50/80">
              <span className="text-xs font-semibold text-slate-600">
                تم تحديد <span className="font-bold text-blue-600">{selectedInDialog.length}</span> سند
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStudentSupportsDialogOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleConfirmStudentSupports}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 transition-colors shadow-xs"
                >
                  تأكيد الاختيار ({selectedInDialog.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
