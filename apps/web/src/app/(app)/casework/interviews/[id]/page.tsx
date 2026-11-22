'use client';

import { use, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Stethoscope, FileText } from 'lucide-react';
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
import { apiFetch } from '@/lib/api';
import { escapeHtml } from '@/lib/escape-html';
import { useSession } from '@/lib/session';
import { OfflineCasework } from '@/lib/offline-casework';
import { OdooConfirmDialog } from '@/components/odoo/widgets';

// Composed Child Components
import { InterviewHeader } from './components/InterviewHeader';
import { InterviewStatusPipeline } from './components/InterviewStatusPipeline';
import { InterviewInfoCards } from './components/InterviewInfoCards';
import { InterviewBeneficiaryTab } from './components/InterviewBeneficiaryTab';
import { InterviewSupportsTab } from './components/InterviewSupportsTab';
import { InterviewNotesTab } from './components/InterviewNotesTab';
import { InterviewSidebar } from './components/InterviewSidebar';
import { InterviewConductModal } from './components/InterviewConductModal';
import { InterviewEditModal } from './components/InterviewEditModal';
import { StudentSupportsDialog } from './components/StudentSupportsDialog';
import {
  ResourcePreviewModal,
  type PreviewResourceItem,
} from './components/ResourcePreviewModal';

function getInitials(fullName?: string | null): string {
  if (!fullName) return 'ت';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2);
  return `${parts[0]![0] || ''}.${parts[1]![0] || ''}`;
}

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

  // Active Tab state
  const [activeTab, setActiveTab] = useState<'target' | 'supports' | 'notes'>('supports');

  // Linked Follow-up data
  const [linkedFollowUp, setLinkedFollowUp] = useState<FollowUpRow | null>(null);

  // Live Session Timer state
  const [timerSeconds, setTimerSeconds] = useState(269);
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
  const [activeDisplayMode, setActiveDisplayMode] = useState<'PREP' | 'ACTIVE'>('ACTIVE');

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

  // Resource preview modal state
  const [previewResource, setPreviewResource] = useState<PreviewResourceItem | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  const handlePreviewResource = (item: PreviewResourceItem) => {
    setPreviewResource(item);
    setPreviewModalOpen(true);

    const now = new Date();
    const time = now.toLocaleTimeString('ar-DZ', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setQuickNotesList((prev) => [
      {
        id: Math.random().toString(36).substring(2, 9),
        text: `تم فتح المورد: "${item.nameAr}"`,
        time,
      },
      ...prev,
    ]);
  };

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
    const conductStudentIds = (data.selectedResourceIds?.supportStudentIds ?? []).map(String);
    const conductCounselorIds = (data.selectedResourceIds?.supportCounselorIds ?? []).map(String);
    const conductProcedureIds = (data.selectedResourceIds?.requiredProcedureIds ?? []).map(String);
    const conductDirectionIds = (data.selectedResourceIds?.directionShedIds ?? []).map(String);

    const studentIds =
      data.selectedResourceIds?.supportStudentIds && data.selectedResourceIds.supportStudentIds.length > 0
        ? data.selectedResourceIds.supportStudentIds.map(String)
        : (data.diagnosisSnapshot?.supportStudents ?? []).map((s) => String(s.id));
    const counselorIds =
      data.selectedResourceIds?.supportCounselorIds && data.selectedResourceIds.supportCounselorIds.length > 0
        ? data.selectedResourceIds.supportCounselorIds.map(String)
        : (data.diagnosisSnapshot?.supportCounselors ?? []).map((c) => String(c.id));
    const procedureIds =
      data.selectedResourceIds?.requiredProcedureIds && data.selectedResourceIds.requiredProcedureIds.length > 0
        ? data.selectedResourceIds.requiredProcedureIds.map(String)
        : (data.diagnosisSnapshot?.requiredProcedures ?? []).map((p) => String(p.id));
    const directionIds =
      data.selectedResourceIds?.directionShedIds && data.selectedResourceIds.directionShedIds.length > 0
        ? data.selectedResourceIds.directionShedIds.map(String)
        : (data.diagnosisSnapshot?.directionSheds ?? []).map((d) => String(d.id));

    setConductSupportStudentIds(conductStudentIds);
    setConductSupportCounselorIds(conductCounselorIds);
    setConductRequiredProcedureIds(conductProcedureIds);
    setConductDirectionShedIds(conductDirectionIds);

    setTabSupportStudentIds(studentIds);
    setTabSupportCounselorIds(counselorIds);
    setTabRequiredProcedureIds(procedureIds);
    setTabDirectionShedIds(directionIds);

    setInlineNotes(data.notes ?? '');
    setInlineConfidential(data.confidentialNotes ?? '');
    setInlineNextStep(data.nextStep ?? '');

    if (data.status === 'IN_PROGRESS') {
      setTimerRunning(true);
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
    setSelectedInDialog(allAvailableSupportStudents.map((s) => String(s.id)));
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
          url: newSupportUrl.trim() || undefined,
          fileType: newSupportFileType || 'PDF',
        }),
      });

      setAdminSupportStudents((prev) => [created, ...prev]);
      setExtraSupportStudents((prev) => [created, ...prev]);
      setSelectedInDialog((prev) => (prev.includes(String(created.id)) ? prev : [...prev, String(created.id)]));
      setTabSupportStudentIds((prev) => (prev.includes(String(created.id)) ? prev : [...prev, String(created.id)]));
      setRemovedSupportStudentIds((prev) => prev.filter((id) => id !== created.id));

      setNewSupportNameAr('');
      setNewSupportUrl('');
      setShowAddNewSupport(false);
      setMsg({ type: 'ok', text: 'تمت إضافة السند الجديد بنجاح (خاص بك حتى تعتمده الإدارة).' });
    } catch (err: unknown) {
      setNewSupportError(err instanceof Error ? err.message : 'فشل إضافة السند الجديد.');
    } finally {
      setCreatingNewSupport(false);
    }
  };

  const handleSaveSupportsFromDialog = () => {
    const selectedNumIds = selectedInDialog.map(Number);
    const chosenFromAdmin = adminSupportStudents.filter((s) => selectedInDialog.includes(String(s.id)));
    setExtraSupportStudents((prev) => {
      const map = new Map<number, SupportStudentDto>();
      prev.forEach((s) => map.set(s.id, s));
      chosenFromAdmin.forEach((s) => map.set(s.id, s));
      return Array.from(map.values());
    });
    setRemovedSupportStudentIds((prev) => prev.filter((id) => !selectedNumIds.includes(id)));
    setTabSupportStudentIds([...selectedInDialog]);
    setStudentSupportsDialogOpen(false);
  };

  const handleRemoveSupportStudent = (id: number) => {
    const idStr = String(id);
    setTabSupportStudentIds((prev) => prev.filter((item) => item !== idStr));
    setExtraSupportStudents((prev) => prev.filter((s) => s.id !== id));
    setRemovedSupportStudentIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleToggleSupportStudent = (id: number) => {
    const idStr = String(id);
    if (interview?.status === 'DONE' || interview?.status === 'CANCELLED') return;
    setTabSupportStudentIds((prev) =>
      prev.includes(idStr) ? prev.filter((item) => item !== idStr) : [...prev, idStr],
    );
  };

  const handleRemoveSupportCounselor = (id: number) => {
    const idStr = String(id);
    setTabSupportCounselorIds((prev) => prev.filter((item) => item !== idStr));
    setRemovedSupportCounselorIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleToggleSupportCounselor = (id: number) => {
    const idStr = String(id);
    if (interview?.status === 'DONE' || interview?.status === 'CANCELLED') return;
    setTabSupportCounselorIds((prev) =>
      prev.includes(idStr) ? prev.filter((item) => item !== idStr) : [...prev, idStr],
    );
  };

  const handleToggleRequiredProcedure = (id: number) => {
    const idStr = String(id);
    if (interview?.status === 'DONE' || interview?.status === 'CANCELLED') return;
    setTabRequiredProcedureIds((prev) =>
      prev.includes(idStr) ? prev.filter((item) => item !== idStr) : [...prev, idStr],
    );
  };

  const handleRemoveRequiredProcedure = (id: number) => {
    const idStr = String(id);
    setTabRequiredProcedureIds((prev) => prev.filter((item) => item !== idStr));
    setRemovedRequiredProcedureIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleToggleDirectionShed = (id: number) => {
    const idStr = String(id);
    if (interview?.status === 'DONE' || interview?.status === 'CANCELLED') return;
    setTabDirectionShedIds((prev) =>
      prev.includes(idStr) ? prev.filter((item) => item !== idStr) : [...prev, idStr],
    );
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

  const availableSupportCounselors = useMemo(() => {
    return (interview?.diagnosisSnapshot?.supportCounselors ?? []).filter(
      (c) => !removedSupportCounselorIds.includes(c.id),
    );
  }, [interview?.diagnosisSnapshot?.supportCounselors, removedSupportCounselorIds]);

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
      const studentIds = tabSupportStudentIds.map(Number);
      const counselorIds = tabSupportCounselorIds.map(Number);
      const procedureIds = tabRequiredProcedureIds.map(Number);
      const directionIds = tabDirectionShedIds.map(Number);

      const payload: SelectSupportsInput = {
        diagnosisId: interview.diagnosisSnapshot.id,
        supportStudentIds: studentIds,
        supportCounselorIds: counselorIds,
        requiredProcedureIds: procedureIds,
        directionShedIds: directionIds,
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
                supportStudentIds: studentIds,
                supportCounselorIds: counselorIds,
                requiredProcedureIds: procedureIds,
                directionShedIds: directionIds,
              },
              diagnosisSnapshot: prev.diagnosisSnapshot
                ? {
                    ...prev.diagnosisSnapshot,
                    supportStudents: allAvailableSupportStudents,
                    supportCounselors: availableSupportCounselors,
                  }
                : prev.diagnosisSnapshot,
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

  const handleCreateFollowUp = async () => {
    if (!interview) return;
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
              <InterviewBeneficiaryTab
                interview={interview}
                getInitials={getInitials}
              />
            )}

            {/* Tab 2: Supports & Resources */}
            {activeTab === 'supports' && (
              <InterviewSupportsTab
                interview={interview}
                allAvailableSupportStudents={allAvailableSupportStudents}
                availableSupportCounselors={availableSupportCounselors}
                tabSupportStudentIds={tabSupportStudentIds}
                tabSupportCounselorIds={tabSupportCounselorIds}
                tabRequiredProcedureIds={tabRequiredProcedureIds}
                tabDirectionShedIds={tabDirectionShedIds}
                onToggleSupportStudent={handleToggleSupportStudent}
                onToggleSupportCounselor={handleToggleSupportCounselor}
                onToggleRequiredProcedure={handleToggleRequiredProcedure}
                onToggleDirectionShed={handleToggleDirectionShed}
                onOpenStudentSupportsDialog={openStudentSupportsDialog}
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
          timerRunning={timerRunning}
          timerFormatted={timerFormatted}
          onToggleTimer={() => setTimerRunning((prev) => !prev)}
          onResetTimer={() => {
            setTimerRunning(false);
            setTimerSeconds(0);
          }}
          studentSupportsCount={tabSupportStudentIds.length}
          counselorSupportsCount={tabSupportCounselorIds.length}
          proceduresCount={tabRequiredProcedureIds.length}
          directionShedsCount={tabDirectionShedIds.length}
          totalSelectedSupports={totalSelectedSupports}
          quickNote={quickNote}
          setQuickNote={setQuickNote}
          onAddQuickNote={handleAddQuickNote}
          quickNotesList={quickNotesList}
          onCreateFollowUp={handleCreateFollowUp}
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

      {/* Conduct Modal */}
      <InterviewConductModal
        open={conductOpen}
        onClose={() => setConductOpen(false)}
        interview={interview}
        outcome={conductOutcome}
        setOutcome={setConductOutcome}
        openNewInterview={conductOpenNewInterview}
        setOpenNewInterview={setConductOpenNewInterview}
        supportStudentIds={conductSupportStudentIds}
        setSupportStudentIds={setConductSupportStudentIds}
        supportCounselorIds={conductSupportCounselorIds}
        setSupportCounselorIds={setConductSupportCounselorIds}
        requiredProcedureIds={conductRequiredProcedureIds}
        setRequiredProcedureIds={setConductRequiredProcedureIds}
        directionShedIds={conductDirectionShedIds}
        setDirectionShedIds={setConductDirectionShedIds}
        notes={conductNotes}
        setNotes={setConductNotes}
        confidential={conductConfidential}
        setConfidential={setConductConfidential}
        nextStep={conductNextStep}
        setNextStep={setConductNextStep}
        onSubmit={handleConduct}
        submitting={conducting}
      />

      {/* Edit Modal */}
      <InterviewEditModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        outcome={editOutcome}
        setOutcome={setEditOutcome}
        notes={editNotes}
        setNotes={setEditNotes}
        confidential={editConfidential}
        setConfidential={setEditConfidential}
        nextStep={editNextStep}
        setNextStep={setEditNextStep}
        onSubmit={handleUpdate}
        submitting={saving}
      />

      {/* Student Supports Selection & Creation Dialog */}
      <StudentSupportsDialog
        open={studentSupportsDialogOpen}
        onClose={() => setStudentSupportsDialogOpen(false)}
        searchQuery={supportSearchQuery}
        setSearchQuery={setSupportSearchQuery}
        showAddNew={showAddNewSupport}
        setShowAddNew={setShowAddNewSupport}
        newNameAr={newSupportNameAr}
        setNewNameAr={setNewSupportNameAr}
        newUrl={newSupportUrl}
        setNewUrl={setNewSupportUrl}
        newFileType={newSupportFileType}
        setNewFileType={setNewSupportFileType}
        newError={newSupportError}
        creatingNew={creatingNewSupport}
        onCreateNew={handleCreateNewSupportStudent}
        loadingAdmin={loadingAdminSupports}
        filteredAdminSupports={filteredAdminSupports}
        selectedIds={selectedInDialog}
        onToggleSelect={(id) => {
          const idStr = String(id);
          setSelectedInDialog((prev) =>
            prev.includes(idStr) ? prev.filter((item) => item !== idStr) : [...prev, idStr],
          );
        }}
        onConfirmSave={handleSaveSupportsFromDialog}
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
