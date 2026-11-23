'use client';

import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Stethoscope, FileText } from 'lucide-react';
import type {
  DiagnosisView,
  InterviewView,
  InterviewActivityLogItem,
  InterviewConductInput,
  InterviewUpdateInput,
  InterviewExport,
  InterviewOutcome,
  SelectSupportsInput,
  FollowUpRow,
  SupportStudentDto,
  SupportCounselorDto,
  RequiredProcedureDto,
  DirectionShedDto,
} from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { escapeHtml } from '@/lib/escape-html';
import { useSession } from '@/lib/session';
import { OfflineCasework } from '@/lib/offline-casework';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import type { SearchSelectionOption } from '@/components/ui/form/search-selection';

// Composed Child Components
import { InterviewHeader } from './components/InterviewHeader';
import { InterviewStatusPipeline } from './components/InterviewStatusPipeline';
import { InterviewInfoCards } from './components/InterviewInfoCards';
import { InterviewBeneficiaryTab } from './components/InterviewBeneficiaryTab';
import { InterviewSupportsTab } from './components/InterviewSupportsTab';
import { InterviewNotesTab } from './components/InterviewNotesTab';
import { InterviewSidebar } from './components/InterviewSidebar';
import { InterviewConductModal } from './components/InterviewConductModal';
import {
  InterviewEditModal,
  type StudentOption,
  type GroupClassOption,
} from './components/InterviewEditModal';
import {
  DiagnosisResourceSelectionDialog,
  type ResourceCategoryType,
  type CatalogItem,
} from './components/DiagnosisResourceSelectionDialog';
import {
  ResourcePreviewModal,
  type PreviewResourceItem,
} from './components/ResourcePreviewModal';

interface GroupView {
  id: number;
  nameAr: string;
  members: Array<{ studentId: number; fullName: string }>;
}
interface GroupRow {
  id: number;
  nameAr: string;
  targetCount: number;
  membersCount: number;
}
interface ClassRow {
  id: number;
  code: string;
  levelNameAr: string;
  specialtyNameAr: string | null;
  headcount: number;
}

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

  // Diagnosis Resource Catalog Selection Dialog State (all 4 categories)
  const [catalogDialogOpen, setCatalogDialogOpen] = useState(false);
  const [catalogCategory, setCatalogCategory] = useState<ResourceCategoryType>('student');
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [catalogSelectedIds, setCatalogSelectedIds] = useState<string[]>([]);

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
      await apiFetch<InterviewView>(`/interviews/${interviewId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          activityLogs: nextLogs,
          durationSeconds: timerSeconds,
        }),
      });
    } catch {
      // silent
    }
  };

  // Inline Resource creation form state inside Catalog Dialog
  const [showAddNewResource, setShowAddNewResource] = useState(false);
  const [newResourceNameAr, setNewResourceNameAr] = useState('');
  const [newResourceUrl, setNewResourceUrl] = useState('');
  const [newResourceFileType, setNewResourceFileType] = useState('PDF');
  const [creatingNewResource, setCreatingNewResource] = useState(false);
  const [newResourceError, setNewResourceError] = useState<string | null>(null);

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

  // Edit form modal (Main Information)
  const [editOpen, setEditOpen] = useState(false);
  const [editKind, setEditKind] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');
  const [editWithParent, setEditWithParent] = useState(false);
  const [editStudentId, setEditStudentId] = useState<number | null>(null);
  const [editSelectedStudent, setEditSelectedStudent] = useState<StudentOption | null>(null);
  const [editGroupId, setEditGroupId] = useState<number | '' | null>('');
  const [editSelectedClassId, setEditSelectedClassId] = useState<number | null>(null);
  const [editSelectedGroupTitle, setEditSelectedGroupTitle] = useState('');
  const [studentsList, setStudentsList] = useState<StudentOption[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [editScheduledDate, setEditScheduledDate] = useState('');
  const [editScheduledTime, setEditScheduledTime] = useState('');
  const [editCategory, setEditCategory] = useState<string>('');
  const [editDiagnosisIds, setEditDiagnosisIds] = useState<number[]>([]);
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (diagnoses.length === 0) {
      apiFetch<DiagnosisView[]>('/diagnoses')
        .then((res) => {
          const list = Array.isArray(res) ? res : [];
          setDiagnoses(list);
          if (interview) {
            syncResourceStates(interview, list);
          }
        })
        .catch(() => undefined);
    }
  }, [diagnoses.length, interview]);

  useEffect(() => {
    if (!editOpen) return;
    if (studentsList.length === 0) {
      apiFetch<StudentOption[]>('/students/search?q=')
        .then((res) => setStudentsList(Array.isArray(res) ? res : []))
        .catch(() => undefined);
    }
    if (groups.length === 0) {
      apiFetch<{ items: GroupRow[]; total: number }>('/groups?limit=100')
        .then((res) => setGroups(res.items))
        .catch(() => undefined);
    }
    if (classesList.length === 0) {
      apiFetch<ClassRow[]>('/classes')
        .then(setClassesList)
        .catch(() => undefined);
    }
  }, [editOpen, studentsList.length, groups.length, classesList.length]);

  const availableGroupsAndClasses: GroupClassOption[] = useMemo(() => {
    const items: GroupClassOption[] = [];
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
    return items;
  }, [classesList, groups]);

  const diagnosisCategoryOptions: SearchSelectionOption[] = useMemo(() => {
    const arr = Array.isArray(diagnoses) ? diagnoses : [];
    const cats = Array.from(new Set(arr.map((d) => d.categoryAr).filter(Boolean)));
    return cats.map((cat) => ({
      value: cat,
      label: cat,
      badge: 'تشخيص',
      badgeTone: 'purple' as const,
      icon: <Stethoscope className="size-4 text-purple-600 shrink-0" />,
    }));
  }, [diagnoses]);

  const filteredManifestationOptions: SearchSelectionOption[] = useMemo(() => {
    const arr = Array.isArray(diagnoses) ? diagnoses : [];
    const list = editCategory
      ? arr.filter((d) => d.categoryAr === editCategory)
      : arr;

    return list.map((d) => ({
      value: d.id,
      label: d.titleAr,
      description: d.descriptionAr ?? d.categoryAr,
      badge: d.categoryAr,
      badgeTone: 'purple' as const,
      icon: <Stethoscope className="size-4 text-purple-600 shrink-0" />,
      raw: d,
    }));
  }, [diagnoses, editCategory]);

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

    const conductStudentIds = (data.selectedResourceIds?.supportStudentIds ?? []).map(String);
    const conductCounselorIds = (data.selectedResourceIds?.supportCounselorIds ?? []).map(String);
    const conductProcedureIds = (data.selectedResourceIds?.requiredProcedureIds ?? []).map(String);
    const conductDirectionIds = (data.selectedResourceIds?.directionShedIds ?? []).map(String);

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

    setConductSupportStudentIds(conductStudentIds);
    setConductSupportCounselorIds(conductCounselorIds);
    setConductRequiredProcedureIds(conductProcedureIds);
    setConductDirectionShedIds(conductDirectionIds);

    setTabSupportStudentIds(tabStudentIds);
    setTabSupportCounselorIds(tabCounselorIds);
    setTabRequiredProcedureIds(tabProcedureIds);
    setTabDirectionShedIds(tabDirectionIds);

    setInlineNotes(data.notes ?? '');
    setInlineConfidential(data.confidentialNotes ?? '');
    setInlineNextStep(data.nextStep ?? '');

    // Restore saved activity logs from DB (or fallback to notes field)
    if (data.activityLogs && data.activityLogs.length > 0) {
      setQuickNotesList(data.activityLogs);
    } else if (data.notes) {
      const lines = data.notes.split('\n');
      const restored: Array<{ id: string; text: string; time: string; createdAt?: string }> = [];
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        const match = trimmed.match(/^\[([^\]]+)\]\s*(.+)$/);
        if (match && match[1] && match[2]) {
          restored.unshift({
            id: `note-${idx}-${match[1]}`,
            time: match[1],
            text: match[2],
          });
        }
      });
      if (restored.length > 0) {
        setQuickNotesList(restored);
      }
    }

    // Timer restores the last saved duration from DB (or 0 if new/not set)
    // When the page opens, it is always in stopped state (user starts/stops manually)
    setTimerRunning(false);
    setTimerSeconds(data.durationSeconds ?? 0);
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
    setCatalogCategory('student');
    setCatalogSelectedIds(allAvailableSupportStudents.map((s) => String(s.id)));
    setCatalogSearchQuery('');
    setShowAddNewResource(false);
    setNewResourceNameAr('');
    setNewResourceUrl('');
    setNewResourceFileType('PDF');
    setNewResourceError(null);
    setCatalogDialogOpen(true);

    setLoadingCatalog(true);
    apiFetch<CatalogItem[]>('/admin/support-students')
      .then((data) => {
        setCatalogItems(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setCatalogItems(interview?.diagnosisSnapshot?.supportStudents ?? []);
      })
      .finally(() => setLoadingCatalog(false));
  };

  const openCounselorSupportsDialog = () => {
    setCatalogCategory('counselor');
    setCatalogSelectedIds(availableSupportCounselors.map((c) => String(c.id)));
    setCatalogSearchQuery('');
    setShowAddNewResource(false);
    setNewResourceNameAr('');
    setNewResourceUrl('');
    setNewResourceFileType('PDF');
    setNewResourceError(null);
    setCatalogDialogOpen(true);

    setLoadingCatalog(true);
    apiFetch<CatalogItem[]>('/admin/support-counselors')
      .then((data) => {
        setCatalogItems(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setCatalogItems(interview?.diagnosisSnapshot?.supportCounselors ?? []);
      })
      .finally(() => setLoadingCatalog(false));
  };

  const openProcedureSupportsDialog = () => {
    setCatalogCategory('procedure');
    setCatalogSelectedIds(allAvailableRequiredProcedures.map((p) => String(p.id)));
    setCatalogSearchQuery('');
    setShowAddNewResource(false);
    setNewResourceNameAr('');
    setNewResourceUrl('');
    setNewResourceFileType('PDF');
    setNewResourceError(null);
    setCatalogDialogOpen(true);

    setLoadingCatalog(true);
    apiFetch<CatalogItem[]>('/admin/required-procedures')
      .then((data) => {
        setCatalogItems(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setCatalogItems(interview?.diagnosisSnapshot?.requiredProcedures ?? []);
      })
      .finally(() => setLoadingCatalog(false));
  };

  const openDirectionSupportsDialog = () => {
    setCatalogCategory('direction');
    setCatalogSelectedIds(allAvailableDirectionSheds.map((d) => String(d.id)));
    setCatalogSearchQuery('');
    setShowAddNewResource(false);
    setNewResourceNameAr('');
    setNewResourceUrl('');
    setNewResourceFileType('PDF');
    setNewResourceError(null);
    setCatalogDialogOpen(true);

    setLoadingCatalog(true);
    apiFetch<CatalogItem[]>('/admin/direction-sheds')
      .then((data) => {
        setCatalogItems(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setCatalogItems(interview?.diagnosisSnapshot?.directionSheds ?? []);
      })
      .finally(() => setLoadingCatalog(false));
  };

  const handleCreateNewResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newResourceNameAr.trim()) {
      setNewResourceError('يرجى إدخال اسم العنصر أو السند.');
      return;
    }
    setCreatingNewResource(true);
    setNewResourceError(null);
    try {
      let endpoint = '/admin/support-students';
      let payload: Record<string, unknown> = { nameAr: newResourceNameAr.trim() };

      if (catalogCategory === 'student') {
        endpoint = '/admin/support-students';
        payload = {
          nameAr: newResourceNameAr.trim(),
          url: newResourceUrl.trim() || undefined,
          fileType: newResourceFileType || 'PDF',
        };
      } else if (catalogCategory === 'counselor') {
        endpoint = '/admin/support-counselors';
        payload = {
          nameAr: newResourceNameAr.trim(),
          url: newResourceUrl.trim() || undefined,
          fileType: newResourceFileType || 'PDF',
          isPublished: false,
        };
      } else if (catalogCategory === 'procedure') {
        endpoint = '/admin/required-procedures';
        payload = {
          nameAr: newResourceNameAr.trim(),
        };
      } else if (catalogCategory === 'direction') {
        endpoint = '/admin/direction-sheds';
        payload = {
          nameAr: newResourceNameAr.trim(),
        };
      }

      const created = await apiFetch<CatalogItem>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setCatalogItems((prev) => [created, ...prev]);
      const createdIdStr = String(created.id);
      setCatalogSelectedIds((prev) =>
        prev.includes(createdIdStr) ? prev : [...prev, createdIdStr],
      );

      if (catalogCategory === 'student') {
        setExtraSupportStudents((prev) => [created as SupportStudentDto, ...prev]);
        setTabSupportStudentIds((prev) =>
          prev.includes(createdIdStr) ? prev : [...prev, createdIdStr],
        );
        setRemovedSupportStudentIds((prev) => prev.filter((id) => id !== created.id));
      } else if (catalogCategory === 'counselor') {
        setExtraSupportCounselors((prev) => [created as SupportCounselorDto, ...prev]);
        setTabSupportCounselorIds((prev) =>
          prev.includes(createdIdStr) ? prev : [...prev, createdIdStr],
        );
        setRemovedSupportCounselorIds((prev) => prev.filter((id) => id !== created.id));
      } else if (catalogCategory === 'procedure') {
        setExtraRequiredProcedures((prev) => [created, ...prev]);
        setTabRequiredProcedureIds((prev) =>
          prev.includes(createdIdStr) ? prev : [...prev, createdIdStr],
        );
        setRemovedRequiredProcedureIds((prev) => prev.filter((id) => id !== created.id));
      } else if (catalogCategory === 'direction') {
        setExtraDirectionSheds((prev) => [created, ...prev]);
        setTabDirectionShedIds((prev) =>
          prev.includes(createdIdStr) ? prev : [...prev, createdIdStr],
        );
        setRemovedDirectionShedIds((prev) => prev.filter((id) => id !== created.id));
      }

      setNewResourceNameAr('');
      setNewResourceUrl('');
      setShowAddNewResource(false);
      setMsg({ type: 'ok', text: 'تمت إضافة العنصر الجديد بنجاح.' });
    } catch (err: unknown) {
      setNewResourceError(
        err instanceof Error ? err.message : 'فشل إضافة العنصر الجديد.',
      );
    } finally {
      setCreatingNewResource(false);
    }
  };

  const handleConfirmCatalogSelection = () => {
    const selectedNumIds = catalogSelectedIds.map(Number);
    const chosenItems = catalogItems.filter((item) =>
      catalogSelectedIds.includes(String(item.id)),
    );

    if (catalogCategory === 'student') {
      setExtraSupportStudents((prev) => {
        const map = new Map<number, SupportStudentDto>();
        prev.forEach((s) => map.set(s.id, s));
        (chosenItems as SupportStudentDto[]).forEach((s) => map.set(s.id, s));
        return Array.from(map.values());
      });
      setRemovedSupportStudentIds((prev) =>
        prev.filter((id) => !selectedNumIds.includes(id)),
      );
      setTabSupportStudentIds([...catalogSelectedIds]);
    } else if (catalogCategory === 'counselor') {
      setExtraSupportCounselors((prev) => {
        const map = new Map<number, SupportCounselorDto>();
        prev.forEach((c) => map.set(c.id, c));
        (chosenItems as SupportCounselorDto[]).forEach((c) => map.set(c.id, c));
        return Array.from(map.values());
      });
      setRemovedSupportCounselorIds((prev) =>
        prev.filter((id) => !selectedNumIds.includes(id)),
      );
      setTabSupportCounselorIds([...catalogSelectedIds]);
    } else if (catalogCategory === 'procedure') {
      setExtraRequiredProcedures((prev) => {
        const map = new Map<number, RequiredProcedureDto>();
        prev.forEach((p) => map.set(p.id, p));
        (chosenItems as unknown as RequiredProcedureDto[]).forEach((p) => map.set(p.id, p));
        return Array.from(map.values());
      });
      setRemovedRequiredProcedureIds((prev) =>
        prev.filter((id) => !selectedNumIds.includes(id)),
      );
      setTabRequiredProcedureIds([...catalogSelectedIds]);
    } else if (catalogCategory === 'direction') {
      setExtraDirectionSheds((prev) => {
        const map = new Map<number, DirectionShedDto>();
        prev.forEach((d) => map.set(d.id, d));
        (chosenItems as unknown as DirectionShedDto[]).forEach((d) => map.set(d.id, d));
        return Array.from(map.values());
      });
      setRemovedDirectionShedIds((prev) =>
        prev.filter((id) => !selectedNumIds.includes(id)),
      );
      setTabDirectionShedIds([...catalogSelectedIds]);
    }

    setCatalogDialogOpen(false);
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

  const filteredCatalogItems = useMemo(() => {
    const all = new Map<number, CatalogItem>();
    catalogItems.forEach((item) => all.set(item.id, item));
    if (catalogCategory === 'student') {
      (interview?.diagnosisSnapshot?.supportStudents ?? []).forEach((s) => all.set(s.id, s));
      extraSupportStudents.forEach((s) => all.set(s.id, s));
    } else if (catalogCategory === 'counselor') {
      (interview?.diagnosisSnapshot?.supportCounselors ?? []).forEach((c) => all.set(c.id, c));
      extraSupportCounselors.forEach((c) => all.set(c.id, c));
    } else if (catalogCategory === 'procedure') {
      (interview?.diagnosisSnapshot?.requiredProcedures ?? []).forEach((p) => all.set(p.id, p));
      extraRequiredProcedures.forEach((p) => all.set(p.id, p));
    } else if (catalogCategory === 'direction') {
      (interview?.diagnosisSnapshot?.directionSheds ?? []).forEach((d) => all.set(d.id, d));
      extraDirectionSheds.forEach((d) => all.set(d.id, d));
    }
    const list = Array.from(all.values());
    if (!catalogSearchQuery.trim()) return list;
    const q = catalogSearchQuery.trim().toLowerCase();
    return list.filter(
      (item) =>
        item.nameAr.toLowerCase().includes(q) ||
        (item.url && item.url.toLowerCase().includes(q)) ||
        (item.fileType && item.fileType.toLowerCase().includes(q)),
    );
  }, [
    catalogCategory,
    catalogItems,
    catalogSearchQuery,
    interview?.diagnosisSnapshot,
    extraSupportStudents,
    extraSupportCounselors,
    extraRequiredProcedures,
    extraDirectionSheds,
  ]);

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
        await apiFetch(`/interviews/${interviewId}/select-supports`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch(`/interviews/${interviewId}`, {
          method: 'PATCH',
          body: JSON.stringify({ selectedResourceIds }),
        });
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

  const handleToggleTimer = () => {
    setTimerRunning((prev) => {
      const next = !prev;
      if (!next) {
        // Paused: persist last elapsed duration to DB
        apiFetch<InterviewView>(`/interviews/${interviewId}`, {
          method: 'PATCH',
          body: JSON.stringify({ durationSeconds: timerSeconds }),
        }).catch(() => {});
      }
      return next;
    });
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setTimerSeconds(0);
    apiFetch<InterviewView>(`/interviews/${interviewId}`, {
      method: 'PATCH',
      body: JSON.stringify({ durationSeconds: 0 }),
    }).catch(() => {});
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
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          notes: newNotes,
          activityLogs: nextLogs,
          durationSeconds: timerSeconds,
        }),
      });
      setInterview(updated);
      setNotesSavingStatus('saved');
    } catch {
      setNotesSavingStatus('error');
    }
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
        durationSeconds: timerSeconds,
        activityLogs: activityLogsRef.current,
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

  const handleConductDirect = async () => {
    if (!interview) return;
    setConducting(true);
    setMsg(null);
    try {
      const conducted = await apiFetch<InterviewView>(`/interviews/${interviewId}/conduct`, {
        method: 'POST',
        body: JSON.stringify({
          outcome: 'RESOLVED',
          notes: interview.notes || null,
          confidentialNotes: null,
          nextStep: null,
        }),
      });
      setInterview(conducted);
      syncResourceStates(conducted);
      setMsg({ type: 'ok', text: 'تم تسجيل إنجاز المقابلة مباشرة بنجاح.' });
    } catch (err: unknown) {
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
    if (editKind === 'INDIVIDUAL' && !editStudentId) {
      setMsg({ type: 'err', text: 'يرجى اختيار التلميذ أولاً.' });
      return;
    }
    if (editKind === 'GROUP' && !editGroupId && !editSelectedClassId) {
      setMsg({ type: 'err', text: 'يرجى اختيار الفوج أو القسم أولاً.' });
      return;
    }

    setSaving(true);
    setMsg(null);
    try {
      let members: number[] | undefined;
      let finalGroupId: number | null = null;

      if (editKind === 'GROUP') {
        if (editGroupId) {
          finalGroupId = Number(editGroupId);
          const gView = await apiFetch<GroupView>(`/groups/${editGroupId}`);
          members = gView.members.map((m) => m.studentId);
        } else if (editSelectedClassId) {
          const classStudents = await apiFetch<{ items: Array<{ id: number }> }>(
            `/students?classId=${editSelectedClassId}&limit=100`,
          );
          members = classStudents.items.map((s) => s.id);
        }
      }

      const scheduledAtIso = editScheduledDate
        ? new Date(`${editScheduledDate}T${editScheduledTime || '09:00'}`).toISOString()
        : null;

      const notesToSave = editWithParent
        ? (editNotes.trim() ? `[مقابلة مع ولي الأمر] ${editNotes.trim()}` : 'مقابلة مع ولي الأمر')
        : editNotes.trim() || null;

      const body: InterviewUpdateInput = {
        kind: editKind,
        studentId: editKind === 'INDIVIDUAL' ? editStudentId : null,
        groupId: editKind === 'GROUP' ? finalGroupId : null,
        studentIds: members,
        scheduledAt: scheduledAtIso,
        diagnosisId: editDiagnosisIds.length > 0 ? editDiagnosisIds[0]! : null,
        diagnosisIds: editDiagnosisIds,
        notes: notesToSave,
      };
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setInterview(updated);
      syncResourceStates(updated);
      setEditOpen(false);
      setMsg({ type: 'ok', text: 'تم حفظ تعديل البيانات الأساسية بنجاح.' });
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
    setEditKind(interview.kind);
    setEditWithParent(interview.notes?.startsWith('[مقابلة مع ولي الأمر]') ?? false);
    setEditStudentId(interview.student?.id ?? interview.studentId ?? null);
    if (interview.student) {
      setEditSelectedStudent({
        id: interview.student.id,
        fullName: interview.student.fullName,
        classCode: interview.student.classCode,
      });
    } else {
      setEditSelectedStudent(null);
    }
    setEditGroupId(interview.groupId ?? '');
    setEditSelectedClassId(null);
    setEditSelectedGroupTitle(interview.group?.nameAr ?? '');
    if (interview.scheduledAt) {
      const d = new Date(interview.scheduledAt);
      setEditScheduledDate(d.toISOString().slice(0, 10));
      setEditScheduledTime(d.toTimeString().slice(0, 5));
    } else {
      setEditScheduledDate('');
      setEditScheduledTime('');
    }
    setEditCategory(interview.diagnosisSnapshot?.categoryAr ?? '');
    const initialDiagnosisIds =
      interview.diagnosisIds && interview.diagnosisIds.length > 0
        ? interview.diagnosisIds
        : interview.diagnosisSnapshot?.diagnosisIds && interview.diagnosisSnapshot.diagnosisIds.length > 0
          ? interview.diagnosisSnapshot.diagnosisIds
          : interview.diagnosisSnapshot?.items && interview.diagnosisSnapshot.items.length > 0
            ? interview.diagnosisSnapshot.items.map((it) => it.id)
            : interview.diagnosisSnapshot?.id
              ? [interview.diagnosisSnapshot.id]
              : [];
    setEditDiagnosisIds(initialDiagnosisIds);
    setEditNotes(interview.notes ? interview.notes.replace(/^\[مقابلة مع ولي الأمر\]\s*/, '') : '');
    setEditOpen(true);
  };

  const handleReopen = async () => {
    try {
      const updated = await apiFetch<InterviewView>(`/interviews/${interviewId}/reopen`, {
        method: 'POST',
      });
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
        formattedNumber={interview.formattedNumber ?? String(interview.number)}
        kind={editKind}
        setKind={setEditKind}
        withParent={editWithParent}
        setWithParent={setEditWithParent}
        studentId={editStudentId}
        setStudentId={setEditStudentId}
        selectedStudent={editSelectedStudent}
        setSelectedStudent={setEditSelectedStudent}
        groupId={editGroupId}
        setGroupId={setEditGroupId}
        selectedClassId={editSelectedClassId}
        setSelectedClassId={setEditSelectedClassId}
        selectedGroupTitle={editSelectedGroupTitle}
        setSelectedGroupTitle={setEditSelectedGroupTitle}
        studentsList={studentsList}
        availableGroupsAndClasses={availableGroupsAndClasses}
        scheduledDate={editScheduledDate}
        setScheduledDate={setEditScheduledDate}
        scheduledTime={editScheduledTime}
        setScheduledTime={setEditScheduledTime}
        selectedCategory={editCategory}
        setSelectedCategory={(cat) => {
          setEditCategory(cat);
          const validIds = editDiagnosisIds.filter((id) => {
            const d = diagnoses.find((item) => item.id === id);
            return d && d.categoryAr === cat;
          });
          setEditDiagnosisIds(validIds);
        }}
        selectedDiagnosisIds={editDiagnosisIds}
        setSelectedDiagnosisIds={setEditDiagnosisIds}
        diagnosisCategoryOptions={diagnosisCategoryOptions}
        manifestationOptions={filteredManifestationOptions}
        notes={editNotes}
        setNotes={setEditNotes}
        onSubmit={handleUpdate}
        submitting={saving}
      />

      {/* Resource Catalog Selection & Creation Dialog (4 categories) */}
      <DiagnosisResourceSelectionDialog
        open={catalogDialogOpen}
        onClose={() => setCatalogDialogOpen(false)}
        category={catalogCategory}
        items={filteredCatalogItems}
        loading={loadingCatalog}
        selectedIds={catalogSelectedIds}
        onToggleSelect={(id) => {
          const idStr = String(id);
          setCatalogSelectedIds((prev) =>
            prev.includes(idStr) ? prev.filter((item) => item !== idStr) : [...prev, idStr],
          );
        }}
        onConfirmSave={handleConfirmCatalogSelection}
        searchQuery={catalogSearchQuery}
        setSearchQuery={setCatalogSearchQuery}
        showAddNew={showAddNewResource}
        setShowAddNew={setShowAddNewResource}
        newNameAr={newResourceNameAr}
        setNewNameAr={setNewResourceNameAr}
        newUrl={newResourceUrl}
        setNewUrl={setNewResourceUrl}
        newFileType={newResourceFileType}
        setNewFileType={setNewResourceFileType}
        newError={newResourceError}
        creatingNew={creatingNewResource}
        onCreateNew={handleCreateNewResource}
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
