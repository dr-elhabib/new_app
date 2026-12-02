'use client';

import { useState } from 'react';
import Link from 'next/link';
import { studioUrl } from '@/lib/studio-url';
import { useParams, useRouter } from 'next/navigation';
import {
  Archive,
  ArrowRight,
  Check,
  Compass,
  ListTree,
  Printer,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { originBadge } from '../origin-badge';
import { AdviserCardBasicInfo } from './components/AdviserCardBasicInfo';
import { AdviserCardLookupsTab } from './components/AdviserCardLookupsTab';
import { AdviserCardMaterialsTab } from './components/AdviserCardMaterialsTab';
import { AdviserCardPreviewSidebar } from './components/AdviserCardPreviewSidebar';
import { AdviserCardStepsTab } from './components/AdviserCardStepsTab';
import { TIME_TYPE_CONFIG, useAdviserCardForm } from './components/useAdviserCardForm';

type CardTab = 'steps' | 'lookups' | 'materials';

export default function AdviserCardPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<CardTab>('steps');
  const [showReset, setShowReset] = useState(false);
  const [showArchive, setShowArchive] = useState(false);

  const {
    card,
    draft,
    catalogs,
    saving,
    msg,
    clearMsg,
    patchDraft,
    toggleRelation,
    addStep,
    updateStep,
    removeStep,
    toggleStepDep,
    save,
    resetToReference,
    archiveCard,
  } = useAdviserCardForm(id, () => router.push('/casework/cards'));

  if (!card) {
    return (
      <div className="p-12 text-center text-muted-foreground text-sm">
        {msg?.text ?? 'جاري تحميل البطاقة…'}
      </div>
    );
  }

  const badge = originBadge(card);
  const isOwner = card.origin === 'OWN' || card.origin === 'CLONE';
  const timeConf = TIME_TYPE_CONFIG[draft.timeType] ?? {
    label: draft.timeType,
    cls: 'bg-muted text-muted-foreground border-border',
  };
  const selectedCategoryObj = catalogs.categories.find(
    (c) => c.id === draft.categoryId || c.code === draft.category,
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header / Actions Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/80 pb-4">
        <div>
          <nav
            aria-label="مسار التنقل"
            className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1"
          >
            <Link href="/casework/cards" className="hover:text-foreground transition-colors">
              المتابعة والإرشاد
            </Link>
            <span>/</span>
            <Link href="/casework/cards" className="hover:text-foreground transition-colors">
              البطاقات التقنية
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">{draft.titleAr || `#${id}`}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black tracking-tight text-foreground">
              {draft.titleAr || card.titleAr}
            </h1>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${badge.className}`}>
              {badge.label}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${timeConf.cls}`}>
              {timeConf.label}
            </span>
            {card.updateAvailable && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-800 border border-amber-500/20">
                تحديث متوفر
              </span>
            )}
          </div>
          {card.origin === 'REFERENCE' && card.sourceVersion !== null && (
            <p className="text-xs text-muted-foreground mt-1">
              نسختك مبنية على الإصدار الرسمي v{card.sourceVersion}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <Link
            href="/casework/cards"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-background px-3.5 text-xs font-semibold hover:bg-muted transition-colors text-foreground"
          >
            <ArrowRight className="size-3.5" aria-hidden="true" />
            <span>العودة للبطاقات</span>
          </Link>

          <Link
            href={studioUrl('card-detail', `/cards/${id}`, 'بطاقة تقنية', `/casework/cards/${id}`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-input bg-background px-3.5 text-xs font-semibold hover:bg-muted transition-colors text-foreground"
          >
            <Printer className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span>طباعة</span>
          </Link>

          {card.origin === 'REFERENCE' && (
            <button
              type="button"
              onClick={() => setShowReset(true)}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 transition-colors"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>إعادة إلى المرجعية</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowArchive(true)}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors"
          >
            <Archive className="size-3.5" aria-hidden="true" />
            <span>أرشفة</span>
          </button>

          <button
            type="button"
            onClick={() => save()}
            disabled={saving}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 text-xs font-bold hover:bg-primary/90 transition-colors shadow-xs disabled:opacity-50"
          >
            <Check className="size-4" aria-hidden="true" />
            <span>{saving ? 'جاري الحفظ…' : 'حفظ التعديلات'}</span>
          </button>
        </div>
      </div>

      {msg && (
        <div
          role="alert"
          className={`p-4 rounded-xl text-sm border flex items-center justify-between ${
            msg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-800'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={clearMsg} className="font-bold">
            ×
          </button>
        </div>
      )}

      {/* Main 2-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <AdviserCardPreviewSidebar
          card={card}
          draft={draft}
          isOwner={isOwner}
          originBadge={badge}
          selectedCategoryObj={selectedCategoryObj}
        />

        <form id="adviser-card-form" onSubmit={save} className="lg:col-span-8 space-y-6">
          <AdviserCardBasicInfo draft={draft} isOwner={isOwner} onPatch={patchDraft} />

          {/* Tabbed Workspace */}
          <div className="bg-card border border-border/80 rounded-2xl shadow-xs overflow-hidden">
            <div
              role="tablist"
              aria-label="أقسام البطاقة التقنية"
              className="border-b border-border/80 bg-muted/20 px-4 pt-3 flex items-center gap-2 overflow-x-auto"
            >
              {(
                [
                  {
                    id: 'steps',
                    label: 'خطوات التنفيذ والمواعيد',
                    icon: ListTree,
                    count: draft.steps.length,
                  },
                  { id: 'lookups', label: 'المعطيات والأهداف', icon: Compass },
                  { id: 'materials', label: 'الوسائل والملاحظات', icon: Wrench },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2.5 text-xs font-bold border-b-2 -mb-px flex items-center gap-2 whitespace-nowrap transition-colors ${
                      active
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <TabIcon className="size-4" aria-hidden="true" />
                    <span>{tab.label}</span>
                    {'count' in tab && (
                      <span className="px-1.5 py-0.5 rounded-full bg-muted text-[10px] text-foreground tabular-nums">
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="p-6">
              {activeTab === 'steps' && (
                <AdviserCardStepsTab
                  plannedStart={draft.plannedStart}
                  plannedEnd={draft.plannedEnd}
                  steps={draft.steps}
                  onDatesChange={patchDraft}
                  onAddStep={addStep}
                  onUpdateStep={updateStep}
                  onRemoveStep={removeStep}
                  onToggleDep={toggleStepDep}
                />
              )}

              {activeTab === 'lookups' && (
                <AdviserCardLookupsTab
                  card={card}
                  draft={draft}
                  catalogs={catalogs}
                  isOwner={isOwner}
                  onToggleRelation={toggleRelation}
                />
              )}

              {activeTab === 'materials' && (
                <AdviserCardMaterialsTab
                  card={card}
                  draft={draft}
                  isOwner={isOwner}
                  onPatch={patchDraft}
                />
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-6 text-xs font-bold text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              <Check className="size-4" aria-hidden="true" />
              <span>{saving ? 'جاري الحفظ…' : 'حفظ التعديلات'}</span>
            </button>
          </div>
        </form>
      </div>

      <OdooConfirmDialog
        open={showReset}
        onOpenChange={setShowReset}
        variant="warning"
        title="إعادة التعيين إلى النسخة المرجعية"
        description="سيتم حذف جميع تعديلاتك الخاصة وتحديث البطاقة إلى أحدث نسخة رسمية معتمدة من الإدارة."
        confirmLabel="تأكيد الإعادة"
        onConfirm={() => {
          setShowReset(false);
          resetToReference();
        }}
      />

      <OdooConfirmDialog
        open={showArchive}
        onOpenChange={setShowArchive}
        variant="danger"
        title="أرشفة البطاقة"
        description="هل أنت متأكد من رغبتك في أرشفة هذه البطاقة؟ لن تظهر في قائمة بطاقاتك النشطة بعد ذلك."
        confirmLabel="تأكيد الأرشفة"
        onConfirm={archiveCard}
      />
    </div>
  );
}
