'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  MessageSquarePlus,
  Plus,
} from 'lucide-react';
import type { AdviserSupportDto, DiagnosisView } from '@oriachad/shared';
import { ListPage, type ListPageAlertMessage } from '@/components/list-page';
import { toast } from '@/components/ui/use-toast';
import { adminDiagnosesService } from '@/services/admin-diagnoses.service';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { DiagnosisCatalogueTab } from './components/DiagnosisCatalogueTab';
import { DiagnosisFormDialog } from './components/DiagnosisFormDialog';
import { DiagnosisSuggestionsTab } from './components/DiagnosisSuggestionsTab';

export default function AdminDiagnosesPage() {
  const [diagnoses, setDiagnoses] = useState<DiagnosisView[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [alertMsg, setAlertMsg] = useState<ListPageAlertMessage | null>(null);

  // Active section tab inside ListPageCard
  const [activeTab, setActiveTab] = useState<'catalogue' | 'suggestions'>(
    'catalogue',
  );

  // Search, filter, sorting, view
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [analysisFilter, setAnalysisFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<string>('titleAr');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [currentView, setCurrentView] = useState<'list' | 'kanban'>('list');

  // Suggestions state
  const [suggestions, setSuggestions] = useState<AdviserSupportDto[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);

  // Modal state (only open flag + target record)
  const [diagModalOpen, setDiagModalOpen] = useState(false);
  const [editingDiagnosis, setEditingDiagnosis] =
    useState<DiagnosisView | null>(null);

  // Confirmations
  const [archiveConfirmId, setArchiveConfirmId] = useState<number | null>(null);
  const [acceptConfirmId, setAcceptConfirmId] = useState<number | null>(null);
  const [declineConfirmId, setDeclineConfirmId] = useState<number | null>(null);

  // Debounce search input at 250ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadDiagnoses = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    adminDiagnosesService
      .list({
        q: debouncedSearch,
        analysis: analysisFilter !== 'ALL' ? analysisFilter : undefined,
        sortBy,
        sortOrder,
      })
      .then((list) => {
        if (cancelled) return;
        setDiagnoses(list);
        if (!debouncedSearch.trim() && analysisFilter === 'ALL') {
          setTotalCount(list.length);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const text =
          err instanceof Error ? err.message : 'فشل تحميل التشخيصات.';
        setLoadError(text);
        setAlertMsg({ type: 'err', text });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [analysisFilter, debouncedSearch, sortBy, sortOrder]);

  const loadSuggestions = useCallback(() => {
    setLoadingSuggestions(true);
    adminDiagnosesService
      .suggestions()
      .then(setSuggestions)
      .catch((err: unknown) => {
        toast({
          title:
            err instanceof Error
              ? err.message
              : 'فشل تحميل مقترحات المستشارين.',
          variant: 'destructive',
        });
      })
      .finally(() => setLoadingSuggestions(false));
  }, []);

  useEffect(() => {
    return loadDiagnoses();
  }, [loadDiagnoses]);

  useEffect(() => {
    loadSuggestions();
  }, [loadSuggestions]);

  const openCreateModal = () => {
    setEditingDiagnosis(null);
    setDiagModalOpen(true);
  };

  const openEditModal = (diag: DiagnosisView) => {
    setEditingDiagnosis(diag);
    setDiagModalOpen(true);
  };

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setAnalysisFilter('ALL');
  };

  const handleArchiveDiag = async () => {
    if (!archiveConfirmId) return;
    try {
      await adminDiagnosesService.archive(archiveConfirmId);
      toast({ title: 'تمت أرشفة التشخيص بنجاح.' });
      setArchiveConfirmId(null);
      loadDiagnoses();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل أرشفة التشخيص.',
        variant: 'destructive',
      });
    }
  };

  const handleAcceptSuggestion = async (id: number) => {
    setAcceptingId(id);
    try {
      await adminDiagnosesService.acceptSuggestion(id);
      toast({
        title: 'تم قبول المقترح وإدراجه ضمن الدليل الرسمي وإشعار المستشار.',
      });
      loadSuggestions();
      loadDiagnoses();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل قبول المقترح.',
        variant: 'destructive',
      });
    } finally {
      setAcceptingId(null);
    }
  };

  const handleDeclineSuggestion = async () => {
    if (!declineConfirmId) return;
    try {
      await adminDiagnosesService.declineSuggestion(declineConfirmId);
      toast({ title: 'تم رفض المقترح وإشعار المستشار.' });
      setDeclineConfirmId(null);
      loadSuggestions();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'فشل رفض المقترح.',
        variant: 'destructive',
      });
    }
  };

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[
          { label: 'الإدارة', href: '/admin' },
          { label: 'دليل التشخيصات والدعامات' },
        ]}
        title="قائمة التشخيصات الرسمية"
        subtitle="إدارة وتصنيف التشخيصات الرسمية المعتمدة ومراجعة مقترحات مستشاري التوجيه."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>تشخيص رسمي جديد</span>
          </button>
        }
      />

      <ListPage.Alert message={alertMsg} onDismiss={() => setAlertMsg(null)} />

      <ListPage.KpiRow>
        <ListPage.KpiCard
          label="إجمالي التشخيصات"
          value={Math.max(totalCount, diagnoses.length)}
          icon={<BookOpen className="size-4" />}
          tone="slate"
          active={activeTab === 'catalogue'}
          onClick={() => setActiveTab('catalogue')}
        />
        <ListPage.KpiCard
          label="مقترحات المستشارين"
          value={suggestions.length}
          icon={<MessageSquarePlus className="size-4" />}
          tone={suggestions.length > 0 ? 'amber' : 'slate'}
          active={activeTab === 'suggestions'}
          onClick={() => setActiveTab('suggestions')}
        />
      </ListPage.KpiRow>

      <ListPage.Card>
        <div
          role="tablist"
          aria-label="أقسام دليل التشخيصات"
          className="flex items-center gap-1 border-b border-slate-100 bg-slate-50/50 px-3.5 pt-2.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'catalogue'}
            onClick={() => setActiveTab('catalogue')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors flex items-center gap-2 ${
              activeTab === 'catalogue'
                ? 'border-slate-900 text-slate-900 bg-white rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>الدليل الرسمي للتشخيصات</span>
            <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-100 text-slate-700 tabular-nums">
              {diagnoses.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'suggestions'}
            onClick={() => setActiveTab('suggestions')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold border-b-2 -mb-px transition-colors flex items-center gap-2 ${
              activeTab === 'suggestions'
                ? 'border-slate-900 text-slate-900 bg-white rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>مقترحات المستشارين</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums ${
                suggestions.length > 0
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {suggestions.length}
            </span>
          </button>
        </div>

        {activeTab === 'catalogue' ? (
          <DiagnosisCatalogueTab
            diagnoses={diagnoses}
            loading={loading}
            error={loadError}
            search={search}
            onSearchChange={setSearch}
            analysisFilter={analysisFilter}
            onAnalysisFilterChange={setAnalysisFilter}
            onClearFilters={clearFilters}
            currentView={currentView}
            onViewChange={setCurrentView}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={(col, dir) => {
              setSortBy(col);
              setSortOrder(dir);
            }}
            onCreate={openCreateModal}
            onEdit={openEditModal}
            onArchive={setArchiveConfirmId}
          />
        ) : (
          <div className="p-4">
            <DiagnosisSuggestionsTab
              suggestions={suggestions}
              loading={loadingSuggestions}
              acceptingId={acceptingId}
              onAccept={setAcceptConfirmId}
              onDecline={setDeclineConfirmId}
            />
          </div>
        )}
      </ListPage.Card>

      <OdooConfirmDialog
        open={archiveConfirmId !== null}
        onOpenChange={(open) => !open && setArchiveConfirmId(null)}
        variant="danger"
        title="أرشفة التشخيص"
        description="هل أنت متأكد من رغبتك في أرشفة هذا التشخيص الرسمي؟"
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchiveDiag}
      />

      <OdooConfirmDialog
        open={acceptConfirmId !== null}
        onOpenChange={(open) => !open && setAcceptConfirmId(null)}
        variant="primary"
        title="قبول المقترح"
        description="هل أنت متأكد من قبول هذا المقترح وإدراجه ضمن الدليل الرسمي؟ سيتم إشعار المستشار."
        confirmLabel="تأكيد القبول"
        onConfirm={async () => {
          if (acceptConfirmId !== null) {
            await handleAcceptSuggestion(acceptConfirmId);
            setAcceptConfirmId(null);
          }
        }}
      />

      <OdooConfirmDialog
        open={declineConfirmId !== null}
        onOpenChange={(open) => !open && setDeclineConfirmId(null)}
        variant="danger"
        title="رفض المقترح"
        description="هل أنت متأكد من رغبتك في رفض هذا المقترح؟ سيتم إشعار المستشار مقدم الاقتراح."
        confirmLabel="تأكيد الرفض"
        onConfirm={handleDeclineSuggestion}
      />

      <DiagnosisFormDialog
        open={diagModalOpen}
        onClose={() => setDiagModalOpen(false)}
        diagnosis={editingDiagnosis}
        onSuccess={(message, hasPartialLinkError) => {
          if (hasPartialLinkError) {
            setAlertMsg({ type: 'err', text: message });
          } else {
            setAlertMsg(null);
            toast({ title: message });
          }
          loadDiagnoses();
        }}
      />
    </ListPage>
  );
}
