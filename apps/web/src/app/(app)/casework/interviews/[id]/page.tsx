'use client';

import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Stethoscope, FileText } from 'lucide-react';
import type {
  DiagnosisView,
  DirectionShedDto,
  FollowUpRow,
  InterviewActivityLogItem,
  InterviewView,
  RequiredProcedureDto,
  SelectSupportsInput,
  SupportCounselorDto,
  SupportStudentDto,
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
import type { CatalogItem, ResourceCategoryType } from '@/services/diagnosis-resources.service';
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

  // Tab 2 interactive support selection state
  const [tabSupportStudentIds, setTabSupportStudentIds] = useState<string[]>([]);
  const [tabSupportCounselorIds, setTabSupportCounselorIds] = useState<string[]>([]);
  const [tabRequiredProcedureIds, setTabRequiredProcedureIds] = useState<string[]>([]);
  const [tabDirectionShedIds, setTabDirectionShedIds] = useState<string[]>([]);
  const [savingSupports, setSavingSupports] = useState(false);
  const [activeDisplayMode, setActiveDisplayMode] = useState<'PREP' | 'ACTIVE'>('ACTIVE');

  // Diagnosis Resource Catalog Selection Dialog State
  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false);
  const [catalogCategory, setCatalogCategory] = useState<ResourceCategoryType>('student');

  // Additional items added during interview
  const [extraSupportStudents, setExtraSupportStudents] = useState<SupportStudentDto[]>([]);
  const [extraSupportCounselors, setExtraSupportCounselors] = useState<SupportCounselorDto[]>([]);
  const [extraRequiredProcedures, setExtraRequiredProcedures] = useState<RequiredProcedureDto[]>([]);
  const [extraDirectionSheds, setExtraDirectionSheds] = useState<DirectionShedDto[]>([]);

  // Removed items state (to hide removed items from the card)
  const [removedSupportStudentIds, setRemovedSupportStudentIds] = useState<number[]>([]);
  const [removedSupportCounselorIds, setRemovedSupportCounselorIds] = useState<number[]>([]);
  const [removedRequiredProcedureIds, setRemovedRequiredProcedureIds] = useState<number[]>([]);
  const [removedDirectionShedIds, setRemovedDirectionShedIds] = useState<number[]>([]);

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

  const syncResourceStates = (data: InterviewView, catalog: DiagnosisView[] = diagnoses) => {
    const defaultStudentIds = new Set<string>();
    const defaultCounselorIds = new Set<string>();
    const defaultProcedureIds = new Set<string>();
    const defaultDirectionIds = new Set<string>();

    // Top-level snapshot
    (data.diagnosisSnapshot?.supportStudents ?? []).forEach((s) => defaultStudentIds.add(String(s.id)));
    (data.diagnosisSnapshot?.supportCounselors ?? []).forEach((c) => defaultCounselorIds.add(String(c.id)));
    (data.diagnosisSnapshot?.requiredProcedures ?? []).forEach((p) => defaultProcedureIds.add(String(p.id)));
    (data.diagnosisSnapshot?.directionSheds ?? []).forEach((d) => defaultDirectionIds.add(String(d.id)));

    // Manifestation items
    (data.diagnosisSnapshot?.items ?? []).forEach((it) => {
      (it.supportStudents ?? []).forEach((s) => defaultStudentIds.add(String(s.id)));
      (it.supportCounselors ?? []).forEach((c) => defaultCounselorIds.add(String(c.id)));
      (it.requiredProcedures ?? []).forEach((p) => defaultProcedureIds.add(String(p.id)));
      (it.directionSheds ?? []).forEach((d) => defaultDirectionIds.add(String(d.id)));
    });

    // Admin catalog by diagnosis IDs
    const targetDiagIds = data.diagnosisIds ?? (data.diagnosisSnapshot?.id ? [data.diagnosisSnapshot.id] : []);
    targetDiagIds.forEach((did) => {
      const cat = catalog.find((d) => d.id === did);
      if (cat) {
        (cat.supportStudents ?? []).forEach((s) => defaultStudentIds.add(String(s.id)));
        (cat.supportCounselors ?? []).forEach((c) => defaultCounselorIds.add(String(c.id)));
        (cat.requiredProcedures ?? []).forEach((p) => defaultProcedureIds.add(String(p.id)));
        (cat.directionSheds ?? []).forEach((d) => defaultDirectionIds.add(String(d.id)));
      }
    });

    const hasExplicitSelected =
      data.selectedResourceIds &&
      (data.selectedResourceIds.supportStudentIds.length > 0 ||
        data.selectedResourceIds.supportCounselorIds.length > 0 ||
        data.selectedResourceIds.requiredProcedureIds.length > 0 ||
        data.selectedResourceIds.directionShedIds.length > 0);

    const tabStudentIds = hasExplicitSelected
      ? data.selectedResourceIds!.supportStudentIds.map(String)
      : Array.from(defaultStudentIds);
    const tabCounselorIds = hasExplicitSelected
      ? data.selectedResourceIds!.supportCounselorIds.map(String)
      : Array.from(defaultCounselorIds);
    const tabProcedureIds = hasExplicitSelected
      ? data.selectedResourceIds!.requiredProcedureIds.map(String)
      : Array.from(defaultProcedureIds);
    const tabDirectionIds = hasExplicitSelected
      ? data.selectedResourceIds!.directionShedIds.map(String)
      : Array.from(defaultDirectionIds);

    setTabSupportStudentIds(tabStudentIds);
    setTabSupportCounselorIds(tabCounselorIds);
    setTabRequiredProcedureIds(tabProcedureIds);
    setTabDirectionShedIds(tabDirectionIds);

    setInlineNotes(data.notes ?? '');
    setInlineConfidential(data.confidentialNotes ?? '');
    setInlineNextStep(data.nextStep ?? '');

    // Restore saved activity logs from DB
    if (data.activityLogs && data.activityLogs.length > 0) {
      setQuickNotesList(data.activityLogs);
    } else {
      setQuickNotesList([]);
    }

    // Timer restores the last saved duration from DB (or 0 if new/not set)
    // When the page opens, it is always in stopped state (user starts/stops manually)
    setTimerRunning(false);
    setTimerSeconds(data.durationSeconds ?? 0);
  };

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

  const openResourceDialog = (category: ResourceCategoryType) => {
    setCatalogCategory(category);
    setCatalogDialogOpen(true);
  };

  const openStudentSupportsDialog = () => openResourceDialog('student');
  const openCounselorSupportsDialog = () => openResourceDialog('counselor');
  const openProcedureSupportsDialog = () => openResourceDialog('procedure');
  const openDirectionSupportsDialog = () => openResourceDialog('direction');

  const handleConfirmCatalogSelection = (
    category: ResourceCategoryType,
    selectedIds: string[],
    newlyCreatedItems: CatalogItem[],
  ) => {
    const selectedNumIds = selectedIds.map(Number);

    if (category === 'student') {
      setExtraSupportStudents((prev) => {
        const map = new Map<number, SupportStudentDto>();
        prev.forEach((s) => map.set(s.id, s));
        (newlyCreatedItems as SupportStudentDto[]).forEach((s) => map.set(s.id, s));
        return Array.from(map.values());
      });
      setRemovedSupportStudentIds((prev) =>
        prev.filter((id) => !selectedNumIds.includes(id)),
      );
      setTabSupportStudentIds([...selectedIds]);
    } else if (category === 'counselor') {
      setExtraSupportCounselors((prev) => {
        const map = new Map<number, SupportCounselorDto>();
        prev.forEach((c) => map.set(c.id, c));
        (newlyCreatedItems as SupportCounselorDto[]).forEach((c) => map.set(c.id, c));
        return Array.from(map.values());
      });
      setRemovedSupportCounselorIds((prev) =>
        prev.filter((id) => !selectedNumIds.includes(id)),
      );
      setTabSupportCounselorIds([...selectedIds]);
    } else if (category === 'procedure') {
      setExtraRequiredProcedures((prev) => {
        const map = new Map<number, RequiredProcedureDto>();
        prev.forEach((p) => map.set(p.id, p));
        (newlyCreatedItems as unknown as RequiredProcedureDto[]).forEach((p) => map.set(p.id, p));
        return Array.from(map.values());
      });
      setRemovedRequiredProcedureIds((prev) =>
        prev.filter((id) => !selectedNumIds.includes(id)),
      );
      setTabRequiredProcedureIds([...selectedIds]);
    } else if (category === 'direction') {
      setExtraDirectionSheds((prev) => {
        const map = new Map<number, DirectionShedDto>();
        prev.forEach((d) => map.set(d.id, d));
        (newlyCreatedItems as unknown as DirectionShedDto[]).forEach((d) => map.set(d.id, d));
        return Array.from(map.values());
      });
      setRemovedDirectionShedIds((prev) =>
        prev.filter((id) => !selectedNumIds.includes(id)),
      );
      setTabDirectionShedIds([...selectedIds]);
    }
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
    setExtraSupportCounselors((prev) => prev.filter((s) => s.id !== id));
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
    setExtraRequiredProcedures((prev) => prev.filter((p) => p.id !== id));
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
    setExtraDirectionSheds((prev) => prev.filter((d) => d.id !== id));
    setRemovedDirectionShedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const allAvailableSupportStudents = useMemo(() => {
    const map = new Map<number, SupportStudentDto>();
    (interview?.diagnosisSnapshot?.supportStudents ?? []).forEach((s) => {
      if (!removedSupportStudentIds.includes(s.id)) map.set(s.id, s);
    });
    (interview?.diagnosisSnapshot?.items ?? []).forEach((it) => {
      (it.supportStudents ?? []).forEach((s) => {
        if (!removedSupportStudentIds.includes(s.id)) map.set(s.id, s);
      });
    });
    const targetDiagIds =
      interview?.diagnosisIds ?? (interview?.diagnosisSnapshot?.id ? [interview.diagnosisSnapshot.id] : []);
    targetDiagIds.forEach((did) => {
      const cat = diagnoses.find((d) => d.id === did);
      if (cat) {
        (cat.supportStudents ?? []).forEach((s) => {
          if (!removedSupportStudentIds.includes(s.id)) map.set(s.id, s);
        });
      }
    });
    extraSupportStudents.forEach((s) => {
      if (!removedSupportStudentIds.includes(s.id)) map.set(s.id, s);
    });
    return Array.from(map.values());
  }, [
    interview?.diagnosisSnapshot,
    interview?.diagnosisIds,
    diagnoses,
    extraSupportStudents,
    removedSupportStudentIds,
  ]);

  const availableSupportCounselors = useMemo(() => {
    const map = new Map<number, SupportCounselorDto>();
    (interview?.diagnosisSnapshot?.supportCounselors ?? []).forEach((c) => {
      if (!removedSupportCounselorIds.includes(c.id)) map.set(c.id, c);
    });
    (interview?.diagnosisSnapshot?.items ?? []).forEach((it) => {
      (it.supportCounselors ?? []).forEach((c) => {
        if (!removedSupportCounselorIds.includes(c.id)) map.set(c.id, c);
      });
    });
    const targetDiagIds =
      interview?.diagnosisIds ?? (interview?.diagnosisSnapshot?.id ? [interview.diagnosisSnapshot.id] : []);
    targetDiagIds.forEach((did) => {
      const cat = diagnoses.find((d) => d.id === did);
      if (cat) {
        (cat.supportCounselors ?? []).forEach((c) => {
          if (!removedSupportCounselorIds.includes(c.id)) map.set(c.id, c);
        });
      }
    });
    extraSupportCounselors.forEach((c) => {
      if (!removedSupportCounselorIds.includes(c.id)) map.set(c.id, c);
    });
    return Array.from(map.values());
  }, [
    interview?.diagnosisSnapshot,
    interview?.diagnosisIds,
    diagnoses,
    extraSupportCounselors,
    removedSupportCounselorIds,
  ]);

  const allAvailableRequiredProcedures = useMemo(() => {
    const map = new Map<number, RequiredProcedureDto>();
    (interview?.diagnosisSnapshot?.requiredProcedures ?? []).forEach((p) => {
      if (!removedRequiredProcedureIds.includes(p.id)) map.set(p.id, p);
    });
    (interview?.diagnosisSnapshot?.items ?? []).forEach((it) => {
      (it.requiredProcedures ?? []).forEach((p) => {
        if (!removedRequiredProcedureIds.includes(p.id)) map.set(p.id, p);
      });
    });
    const targetDiagIds =
      interview?.diagnosisIds ?? (interview?.diagnosisSnapshot?.id ? [interview.diagnosisSnapshot.id] : []);
    targetDiagIds.forEach((did) => {
      const cat = diagnoses.find((d) => d.id === did);
      if (cat) {
        (cat.requiredProcedures ?? []).forEach((p) => {
          if (!removedRequiredProcedureIds.includes(p.id)) map.set(p.id, p);
        });
      }
    });
    extraRequiredProcedures.forEach((p) => {
      if (!removedRequiredProcedureIds.includes(p.id)) map.set(p.id, p);
    });
    return Array.from(map.values());
  }, [
    interview?.diagnosisSnapshot,
    interview?.diagnosisIds,
    diagnoses,
    extraRequiredProcedures,
    removedRequiredProcedureIds,
  ]);

  const allAvailableDirectionSheds = useMemo(() => {
    const map = new Map<number, DirectionShedDto>();
    (interview?.diagnosisSnapshot?.directionSheds ?? []).forEach((d) => {
      if (!removedDirectionShedIds.includes(d.id)) map.set(d.id, d);
    });
    (interview?.diagnosisSnapshot?.items ?? []).forEach((it) => {
      (it.directionSheds ?? []).forEach((d) => {
        if (!removedDirectionShedIds.includes(d.id)) map.set(d.id, d);
      });
    });
    const targetDiagIds =
      interview?.diagnosisIds ?? (interview?.diagnosisSnapshot?.id ? [interview.diagnosisSnapshot.id] : []);
    targetDiagIds.forEach((did) => {
      const cat = diagnoses.find((d) => d.id === did);
      if (cat) {
        (cat.directionSheds ?? []).forEach((d) => {
          if (!removedDirectionShedIds.includes(d.id)) map.set(d.id, d);
        });
      }
    });
    extraDirectionSheds.forEach((d) => {
      if (!removedDirectionShedIds.includes(d.id)) map.set(d.id, d);
    });
    return Array.from(map.values());
  }, [
    interview?.diagnosisSnapshot,
    interview?.diagnosisIds,
    diagnoses,
    extraDirectionSheds,
    removedDirectionShedIds,
  ]);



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

  // Save selected supports interactively
  const handleSaveSupports = async () => {
    setSavingSupports(true);
    setMsg(null);
    try {
      const studentIds = tabSupportStudentIds.map(Number);
      const counselorIds = tabSupportCounselorIds.map(Number);
      const procedureIds = tabRequiredProcedureIds.map(Number);
      const directionIds = tabDirectionShedIds.map(Number);

      const selectedResourceIds = {
        supportStudentIds: studentIds,
        supportCounselorIds: counselorIds,
        requiredProcedureIds: procedureIds,
        directionShedIds: directionIds,
      };

      if (interview?.diagnosisSnapshot?.id) {
        const payload: SelectSupportsInput = {
          diagnosisId: interview.diagnosisSnapshot.id,
          ...selectedResourceIds,
        };
        await interviewsService.selectSupports(interviewId, payload);
      } else {
        await interviewsService.update(interviewId, { selectedResourceIds });
      }

      setInterview((prev) =>
        prev
          ? {
              ...prev,
              selectedResourceIds,
              diagnosisSnapshot: prev.diagnosisSnapshot
                ? {
                    ...prev.diagnosisSnapshot,
                    supportStudents: allAvailableSupportStudents,
                    supportCounselors: availableSupportCounselors,
                    requiredProcedures: allAvailableRequiredProcedures,
                    directionSheds: allAvailableDirectionSheds,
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

  const handleToggleTimer = () => {
    setTimerRunning((prev) => {
      const next = !prev;
      if (!next) {
        // Paused: persist last elapsed duration to DB
        interviewsService.update(interviewId, { durationSeconds: timerSeconds }).catch(() => {});
      }
      return next;
    });
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setTimerSeconds(0);
    interviewsService.update(interviewId, { durationSeconds: 0 }).catch(() => {});
  };

  // Add quick note from live summary sidebar and persist directly to DB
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

  const handleConductDirect = async () => {
    if (!interview) return;
    setMsg(null);
    try {
      const conducted = await interviewsService.conduct(interviewId, {
        outcome: 'RESOLVED',
        notes: interview.notes || null,
        confidentialNotes: null,
        nextStep: null,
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
        onReopen={handleReopen}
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
              onReopen={handleReopen}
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
          timerRunning={timerRunning}
          timerFormatted={timerFormatted}
          onToggleTimer={handleToggleTimer}
          onResetTimer={handleResetTimer}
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
        initialSelectedIds={
          catalogCategory === 'student'
            ? allAvailableSupportStudents.map((s) => String(s.id))
            : catalogCategory === 'counselor'
              ? availableSupportCounselors.map((c) => String(c.id))
              : catalogCategory === 'procedure'
                ? allAvailableRequiredProcedures.map((p) => String(p.id))
                : allAvailableDirectionSheds.map((d) => String(d.id))
        }
        fallbackItems={
          catalogCategory === 'student'
            ? interview?.diagnosisSnapshot?.supportStudents
            : catalogCategory === 'counselor'
              ? interview?.diagnosisSnapshot?.supportCounselors
              : catalogCategory === 'procedure'
                ? interview?.diagnosisSnapshot?.requiredProcedures
                : interview?.diagnosisSnapshot?.directionSheds
        }
        onConfirm={handleConfirmCatalogSelection}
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
