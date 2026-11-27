'use client';

import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Stethoscope, FileText } from 'lucide-react';
import type {
  DiagnosisView,
  FollowUpRow,
  InterviewActivityLogItem,
  InterviewView,
} from '@oriachad/shared';
import { escapeHtml } from '@/lib/escape-html';
import { useSession } from '@/lib/session';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { getInitials } from '@/lib/utils';
import { interviewsService } from '@/services/interviews.service';

// Composed Child Components
import { InterviewHeader } from './components/InterviewHeader';
import { InterviewStatusPipeline } from './components/InterviewStatusPipeline';
import { InterviewInfoCards } from './components/InterviewInfoCards';
import { InterviewBeneficiaryTab } from './components/InterviewBeneficiaryTab';
import { InterviewSupportsTab } from './components/InterviewSupportsTab';
import { InterviewNotesTab } from './components/InterviewNotesTab';
import { InterviewSidebar } from './components/InterviewSidebar';
import { InterviewConductModal } from './components/InterviewConductModal';
import { InterviewFormModal } from '../components/InterviewFormModal';
import { DiagnosisResourceSelectionDialog } from './components/DiagnosisResourceSelectionDialog';
import type { ResourceCategoryType } from '@/services/diagnosis-resources.service';
import { useInterviewSupports } from './components/useInterviewSupports';
import { diagnosesService } from '@/services/diagnoses.service';
import { followUpsService } from '@/services/follow-ups.service';
import {
  ResourcePreviewModal,
  type PreviewResourceItem,
} from './components/ResourcePreviewModal';

const QUICK_CHIPS = [
  'تجاوب إيجابي من التلميذ',
  'تراجع في المواد الأساسية',
  'بحاجة لمرافقة أسرية',
  'التزام بخطة المراجعة',
];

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
  const [reopenConfirmOpen, setReopenConfirmOpen] = useState(false);
  const [createFollowUpConfirmOpen, setCreateFollowUpConfirmOpen] = useState(false);

  // Active Tab state
  const [activeTab, setActiveTab] = useState<'target' | 'supports' | 'notes'>('supports');

  // Linked Follow-up data
  const [linkedFollowUp, setLinkedFollowUp] = useState<FollowUpRow | null>(null);

  // Live Session Timer state
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Quick note state in sidebar
  const [quickNote, setQuickNote] = useState('');
  const [quickNotesList, setQuickNotesList] = useState<InterviewActivityLogItem[]>([]);
  const activityLogsRef = useRef(quickNotesList);
  activityLogsRef.current = quickNotesList;
  const [notesSavingStatus, setNotesSavingStatus] = useState<'saved' | 'saving' | 'error'>('saved');

  const [activeDisplayMode, setActiveDisplayMode] = useState<'PREP' | 'ACTIVE'>('ACTIVE');

  // Diagnosis Resource Catalog Selection Dialog State
  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false);
  const [catalogCategory, setCatalogCategory] = useState<ResourceCategoryType>('student');
  const [catalogManifestationId, setCatalogManifestationId] = useState<number | undefined>(undefined);

  // Resource preview modal state
  const [previewResource, setPreviewResource] = useState<PreviewResourceItem | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  const handlePreviewResource = async (item: PreviewResourceItem) => {
    setPreviewResource(item);
    setPreviewModalOpen(true);

    const now = new Date();
    const time = now.toLocaleTimeString('ar-DZ', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const logItem: InterviewActivityLogItem = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      text: `تم فتح المورد: "${item.nameAr}"`,
      time,
      createdAt: now.toISOString(),
    };

    // Avoid duplicate if same resource opened in last 2 seconds
    const recent = activityLogsRef.current.find(
      (l) => l.text === logItem.text && Date.now() - new Date(l.createdAt || 0).getTime() < 2000,
    );
    if (recent) return;

    const nextLogs = [logItem, ...activityLogsRef.current];
    setQuickNotesList(nextLogs);

    // Persist to DB immediately
    try {
      await interviewsService.update(interviewId, {
        activityLogs: nextLogs,
        durationSeconds: timerSeconds,
      });
    } catch {
      // silent
    }
  };

  // Tab 3 inline notes state
  const [inlineNotes, setInlineNotes] = useState('');
  const [inlineConfidential, setInlineConfidential] = useState('');
  const [inlineNextStep, setInlineNextStep] = useState('');
  const [hideConfidential, setHideConfidential] = useState(false);
  const [savingInlineNotes, setSavingInlineNotes] = useState(false);

  // Conduct modal state
  const [conductOpen, setConductOpen] = useState(false);

  // Edit form modal
  const [editOpen, setEditOpen] = useState(false);
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);

  const {
    tabSupportStudentIds,
    tabSupportCounselorIds,
    tabRequiredProcedureIds,
    tabDirectionShedIds,
    savingSupports,
    allAvailableSupportStudents,
    availableSupportCounselors,
    allAvailableRequiredProcedures,
    allAvailableDirectionSheds,
    syncSupportStates,
    handleToggleSupportStudent,
    handleToggleSupportCounselor,
    handleToggleRequiredProcedure,
    handleToggleDirectionShed,
    handleRemoveSupportStudent,
    handleRemoveSupportCounselor,
    handleRemoveRequiredProcedure,
    handleRemoveDirectionShed,
    handleConfirmCatalogSelection,
    handleSaveSupports,
  } = useInterviewSupports(interviewId, interview, setInterview, diagnoses, setMsg);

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

  const syncResourceStates = useCallback(
    (data: InterviewView, catalog: DiagnosisView[] = diagnoses) => {
      syncSupportStates(data, catalog);
      setInlineNotes(data.notes ?? '');
      setInlineConfidential(data.confidentialNotes ?? '');
      setInlineNextStep(data.nextStep ?? '');
      setQuickNotesList(data.activityLogs && data.activityLogs.length > 0 ? data.activityLogs : []);
      setTimerRunning(false);
      setTimerSeconds(data.durationSeconds ?? 0);
    },
    [diagnoses, syncSupportStates],
  );

  const loadInterview = useCallback(() => {
    setLoading(true);
    Promise.all([
      interviewsService.getById(interviewId),
      diagnosesService.list().catch(() => [] as DiagnosisView[]),
    ])
      .then(async ([data, diagList]) => {
        setInterview(data);
        setDiagnoses(diagList);
        syncResourceStates(data, diagList);

        if (data.followUpId) {
          try {
            const fu = await followUpsService.getById(data.followUpId);
            setLinkedFollowUp(fu);
          } catch {
            // Optional follow-up link
          }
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

  const openResourceDialog = (category: ResourceCategoryType, manifestationId?: number) => {
    setCatalogCategory(category);
    setCatalogManifestationId(manifestationId);
    setCatalogDialogOpen(true);
  };

  const openStudentSupportsDialog = (manifestationId?: number) => openResourceDialog('student', manifestationId);
  const openCounselorSupportsDialog = (manifestationId?: number) => openResourceDialog('counselor', manifestationId);
  const openProcedureSupportsDialog = (manifestationId?: number) => openResourceDialog('procedure', manifestationId);
  const openDirectionSupportsDialog = (manifestationId?: number) => openResourceDialog('direction', manifestationId);

  // Start interview action
  const handleStart = async () => {
    try {
      const updated = await interviewsService.start(interviewId);
      setInterview(updated);
      syncResourceStates(updated);
      setTimerRunning(true);
      setMsg({ type: 'ok', text: 'تم بدء المقابلة بنجاح وهي الآن جارية.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل بدء المقابلة.',
      });
    }
  };

  // Save inline notes
  const handleSaveInlineNotes = async () => {
    setSavingInlineNotes(true);
    setMsg(null);
    try {
      const updated = await interviewsService.update(interviewId, {
        notes: inlineNotes.trim() || null,
        confidentialNotes: inlineConfidential.trim() || null,
        nextStep: inlineNextStep.trim() || null,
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

  const handleAddQuickNote = async () => {
    if (!quickNote.trim()) return;
    const timeNow = timerFormatted;
    const text = quickNote.trim();
    const now = new Date();
    const noteEntry: InterviewActivityLogItem = {
      id: String(Date.now()),
      text,
      time: timeNow,
      createdAt: now.toISOString(),
    };
    const nextLogs = [noteEntry, ...activityLogsRef.current];
    setQuickNotesList(nextLogs);
    const noteLine = `[${timeNow}] ${text}`;
    const newNotes = inlineNotes ? `${inlineNotes}\n${noteLine}` : noteLine;
    setInlineNotes(newNotes);
    setQuickNote('');
    setNotesSavingStatus('saving');

    try {
      const updated = await interviewsService.update(interviewId, {
        notes: newNotes,
        activityLogs: nextLogs,
        durationSeconds: timerSeconds,
      });
      setInterview(updated);
      setNotesSavingStatus('saved');
    } catch {
      setNotesSavingStatus('error');
    }
  };

  const handleToggleAttendance = async (studentId: number) => {
    if (!interview?.attendance) return;
    const nextAttendance = interview.attendance.map((a) =>
      a.studentId === studentId ? { studentId: a.studentId, present: !a.present } : { studentId: a.studentId, present: a.present },
    );
    try {
      const updated = await interviewsService.update(interviewId, { attendance: nextAttendance });
      setInterview(updated);
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث الحضور.',
      });
    }
  };

  const handleAddParticipant = async (studentId: number) => {
    if (!interview) return;
    const existing = (interview.attendance ?? []).map((a) => ({
      studentId: a.studentId,
      present: a.present,
    }));
    if (existing.some((a) => a.studentId === studentId)) return;
    const nextAttendance = [...existing, { studentId, present: true }];
    try {
      const updated = await interviewsService.update(interviewId, { attendance: nextAttendance });
      setInterview(updated);
      setMsg({ type: 'ok', text: 'تمت إضافة المشارك بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل إضافة المشارك.',
      });
    }
  };

  const handleConductDirect = async () => {
    if (!interview) return;
    setMsg(null);
    try {
      const conducted = await interviewsService.conduct(interviewId, {
        outcome: 'RESOLVED',
        notes: inlineNotes.trim() || null,
        confidentialNotes: inlineConfidential.trim() || null,
        nextStep: inlineNextStep.trim() || null,
        durationSeconds: timerSeconds,
        activityLogs: activityLogsRef.current,
        selectedResourceIds: {
          supportStudentIds: tabSupportStudentIds.map(Number),
          supportCounselorIds: tabSupportCounselorIds.map(Number),
          requiredProcedureIds: tabRequiredProcedureIds.map(Number),
          directionShedIds: tabDirectionShedIds.map(Number),
        },
        ...(interview.attendance && interview.attendance.length > 0
          ? { attendance: interview.attendance.map((a) => ({ studentId: a.studentId, present: a.present })) }
          : {}),
      });
      setInterview(conducted);
      syncResourceStates(conducted);
      setMsg({ type: 'ok', text: 'تم تسجيل إنجاز المقابلة مباشرة بنجاح.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تسجيل إنجاز المقابلة.',
      });
    }
  };



  const handleCancel = async () => {
    try {
      const updated = await interviewsService.cancel(interviewId);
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
      const data = await interviewsService.print(interviewId);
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
    setEditOpen(true);
  };

  const handleReopen = async () => {
    try {
      const updated = await interviewsService.reopen(interviewId);
      setInterview(updated);
      syncResourceStates(updated);
      setMsg({ type: 'ok', text: 'تم تحويل المقابلة إلى جارية بنجاح، يمكنك الآن تعديل بياناتها.' });
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحويل المقابلة إلى جارية.',
      });
    }
  };

  const handleCreateFollowUp = async () => {
    if (!interview) return;
    try {
      const fu = await followUpsService.create({
        kind: interview.kind,
        studentId: interview.studentId ?? undefined,
        groupId: interview.groupId ?? undefined,
        diagnosisId: interview.diagnosisSnapshot?.id ?? undefined,
        fromInterviewId: interview.id,
      });
      router.push(`/casework/follow-ups/${fu.id}`);
    } catch (e: unknown) {
      setMsg({
        type: 'err',
        text: e instanceof Error ? e.message : 'تعذّر فتح المتابعة.',
      });
    }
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

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto text-start">
      {/* 1. Header with Breadcrumbs & Action Buttons */}
      <InterviewHeader
        interview={interview}
        onStart={handleStart}
        onConduct={() => setConductOpen(true)}
        onConductDirect={handleConductDirect}
        onReopen={() => setReopenConfirmOpen(true)}
        onEdit={openEditForm}
        onPrint={handlePrint}
        onCancel={() => setCancelConfirmOpen(true)}
      />

      {/* Feedback Messages */}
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
            <InterviewStatusPipeline
              interview={interview}
              timerFormatted={timerFormatted}
              onSynced={loadInterview}
              onReopen={() => setReopenConfirmOpen(true)}
            />

            <InterviewInfoCards
              interview={interview}
              onOpenEdit={openEditForm}
            />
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
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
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
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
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
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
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
              <InterviewBeneficiaryTab
                interview={interview}
                getInitials={getInitials}
                onToggleAttendance={handleToggleAttendance}
                onAddParticipant={handleAddParticipant}
              />
            )}

            {/* Tab 2: Supports & Resources */}
            {activeTab === 'supports' && (
              <InterviewSupportsTab
                interview={interview}
                allAvailableSupportStudents={allAvailableSupportStudents}
                availableSupportCounselors={availableSupportCounselors}
                availableRequiredProcedures={allAvailableRequiredProcedures}
                availableDirectionSheds={allAvailableDirectionSheds}
                tabSupportStudentIds={tabSupportStudentIds}
                tabSupportCounselorIds={tabSupportCounselorIds}
                tabRequiredProcedureIds={tabRequiredProcedureIds}
                tabDirectionShedIds={tabDirectionShedIds}
                onToggleSupportStudent={handleToggleSupportStudent}
                onToggleSupportCounselor={handleToggleSupportCounselor}
                onToggleRequiredProcedure={handleToggleRequiredProcedure}
                onToggleDirectionShed={handleToggleDirectionShed}
                onOpenStudentSupportsDialog={openStudentSupportsDialog}
                onOpenCounselorSupportsDialog={openCounselorSupportsDialog}
                onOpenProcedureSupportsDialog={openProcedureSupportsDialog}
                onOpenDirectionSupportsDialog={openDirectionSupportsDialog}
                onRemoveSupportStudent={handleRemoveSupportStudent}
                onRemoveSupportCounselor={handleRemoveSupportCounselor}
                onRemoveRequiredProcedure={handleRemoveRequiredProcedure}
                onRemoveDirectionShed={handleRemoveDirectionShed}
                activeDisplayMode={activeDisplayMode}
                onToggleDisplayMode={() =>
                  setActiveDisplayMode((prev) => (prev === 'ACTIVE' ? 'PREP' : 'ACTIVE'))
                }
                onSaveSupports={handleSaveSupports}
                savingSupports={savingSupports}
                totalSelectedSupports={totalSelectedSupports}
                onPreviewResource={handlePreviewResource}
                diagnosesCatalog={diagnoses}
              />
            )}

            {/* Tab 3: Notes & Results */}
            {activeTab === 'notes' && (
              <InterviewNotesTab
                interview={interview}
                inlineNotes={inlineNotes}
                setInlineNotes={setInlineNotes}
                inlineConfidential={inlineConfidential}
                setInlineConfidential={setInlineConfidential}
                inlineNextStep={inlineNextStep}
                setInlineNextStep={setInlineNextStep}
                hideConfidential={hideConfidential}
                setHideConfidential={setHideConfidential}
                onSaveInlineNotes={handleSaveInlineNotes}
                savingInlineNotes={savingInlineNotes}
                quickChips={QUICK_CHIPS}
              />
            )}
          </div>
        </div>

        {/* Left Sidebar (4 of 12 columns in RTL) */}
        <InterviewSidebar
          interview={interview}
          linkedFollowUp={linkedFollowUp}
          studentSupportsCount={tabSupportStudentIds.length}
          counselorSupportsCount={tabSupportCounselorIds.length}
          proceduresCount={tabRequiredProcedureIds.length}
          directionShedsCount={tabDirectionShedIds.length}
          totalSelectedSupports={totalSelectedSupports}
          quickNote={quickNote}
          setQuickNote={setQuickNote}
          onAddQuickNote={handleAddQuickNote}
          notesSavingStatus={notesSavingStatus}
          quickNotesList={quickNotesList}
          onCreateFollowUp={() => setCreateFollowUpConfirmOpen(true)}
          getInitials={getInitials}
        />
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

      <OdooConfirmDialog
        open={reopenConfirmOpen}
        onOpenChange={setReopenConfirmOpen}
        variant="warning"
        title="إعادة فتح المقابلة"
        description="هل أنت متأكد من رغبتك في إعادة فتح هذه المقابلة وتحويلها إلى جارية لتعديل بياناتها؟"
        confirmLabel="تأكيد إعادة الفتح"
        onConfirm={handleReopen}
      />

      <OdooConfirmDialog
        open={createFollowUpConfirmOpen}
        onOpenChange={setCreateFollowUpConfirmOpen}
        variant="primary"
        title="إنشاء متابعة جديدة"
        description="هل أنت متأكد من رغبتك في فتح متابعة جديدة انطلاقاً من هذه المقابلة؟"
        confirmLabel="تأكيد الإنشاء"
        onConfirm={handleCreateFollowUp}
      />

      {/* Conduct Modal */}
      <InterviewConductModal
        open={conductOpen}
        onClose={() => setConductOpen(false)}
        interview={interview}
        initialNotes={inlineNotes}
        initialConfidentialNotes={inlineConfidential}
        initialNextStep={inlineNextStep}
        durationSeconds={timerSeconds}
        activityLogs={activityLogsRef.current}
        userId={session?.user?.id}
        onSuccess={(updated) => {
          setInterview(updated);
          syncResourceStates(updated);
          setTimerRunning(false);
          setConductOpen(false);
          setMsg({ type: 'ok', text: 'تم تسجيل إنجاز المقابلة بنجاح.' });
        }}
        onError={(errText) => {
          setMsg({ type: 'err', text: errText });
        }}
      />

      {/* Edit Modal */}
      <InterviewFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        interview={interview}
        diagnosesCatalog={diagnoses}
        onSuccess={(updated) => {
          setInterview(updated);
          syncResourceStates(updated);
          setMsg({ type: 'ok', text: 'تم حفظ تعديل البيانات الأساسية بنجاح.' });
        }}
        onError={(errText) => {
          setMsg({ type: 'err', text: errText });
        }}
      />

      {/* Resource Catalog Selection & Creation Dialog (4 categories) */}
      <DiagnosisResourceSelectionDialog
        open={catalogDialogOpen}
        onClose={() => setCatalogDialogOpen(false)}
        category={catalogCategory}
        initialSelectedIds={(() => {
          const item = catalogManifestationId
            ? interview?.diagnosisSnapshot?.items?.find((it) => it.id === catalogManifestationId)
            : undefined;
          if (item) {
            const list =
              catalogCategory === 'student'
                ? item.supportStudents
                : catalogCategory === 'counselor'
                  ? item.supportCounselors
                  : catalogCategory === 'procedure'
                    ? item.requiredProcedures
                    : item.directionSheds;
            return (list ?? []).map((x) => String(x.id));
          }
          return catalogCategory === 'student'
            ? allAvailableSupportStudents.map((s) => String(s.id))
            : catalogCategory === 'counselor'
              ? availableSupportCounselors.map((c) => String(c.id))
              : catalogCategory === 'procedure'
                ? allAvailableRequiredProcedures.map((p) => String(p.id))
                : allAvailableDirectionSheds.map((d) => String(d.id));
        })()}
        fallbackItems={
          catalogCategory === 'student'
            ? interview?.diagnosisSnapshot?.supportStudents
            : catalogCategory === 'counselor'
              ? interview?.diagnosisSnapshot?.supportCounselors
              : catalogCategory === 'procedure'
                ? interview?.diagnosisSnapshot?.requiredProcedures
                : interview?.diagnosisSnapshot?.directionSheds
        }
        onConfirm={(category, selectedIds, newlyCreatedItems, selectedItems) =>
          handleConfirmCatalogSelection(
            category,
            selectedIds,
            newlyCreatedItems,
            catalogManifestationId,
            selectedItems,
          )
        }
      />

      {/* Resource Interactive Preview Modal */}
      <ResourcePreviewModal
        open={previewModalOpen}
        onOpenChange={setPreviewModalOpen}
        resource={previewResource}
        interview={interview}
      />
    </div>
  );
}
