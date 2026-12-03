'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Calendar, FileText, Printer } from 'lucide-react';
import { TERM_KEY_AR, type ProgramItemView, type TechnicalCardRow, type TermKey } from '@oriachad/shared';
import { ListPage } from '@/components/list-page';
import { OFFICIAL_REPORT_TITLES } from '@/lib/report-period';
import { studioUrl } from '@/lib/studio-url';
import { analysesService } from '@/services/analyses.service';
import { programService } from '@/services/program.service';
import { technicalCardsService } from '@/services/technical-cards.service';

interface DocumentEntry {
  title: string;
  description: string;
  href: string;
  disabled?: boolean;
  disabledReason?: string;
}

const PROGRAM_DOCUMENTS: DocumentEntry[] = [
  {
    title: 'البرنامج السنوي',
    description: 'جدول المهام والأنشطة المبرمجة للموسم الدراسي',
    href: studioUrl('program-year', '/program/year', 'البرنامج السنوي'),
  },
  {
    title: 'فهرس البطاقات التقنية',
    description: 'قائمة جميع البطاقات التقنية المعتمدة والخاصة',
    href: studioUrl('cards-index', '/cards', 'فهرس البطاقات التقنية'),
  },
];

const REPORT_DOCUMENTS: DocumentEntry[] = [
  {
    title: 'التقرير اليومي للنشاطات',
    description: 'حصيلة وتفصيل النشاطات اليومية من سجل النشاطات',
    href: studioUrl('journal-daily', '/journal/reports/daily', 'التقرير اليومي للنشاطات'),
  },
  {
    title: OFFICIAL_REPORT_TITLES.monthly,
    description: 'النموذج الرسمي، مُعبّأ بمعطيات التطبيق',
    href: '/planning/journal/typst/monthly',
  },
  {
    title: OFFICIAL_REPORT_TITLES.term,
    description: 'النموذج الرسمي، مُعبّأ بمعطيات التطبيق',
    href: '/planning/journal/typst/term',
  },
  {
    title: OFFICIAL_REPORT_TITLES.annual,
    description: 'النموذج الرسمي، مُعبّأ بمعطيات التطبيق',
    href: '/planning/journal/typst/annual',
  },
  {
    title: 'تقرير المقابلات الإرشادية',
    description: 'إحصاء وجدول المقابلات الفردية والجماعية (دون الملاحظات السرية)',
    href: studioUrl('interviews-report', '/interviews?limit=100', 'تقرير المقابلات الإرشادية'),
  },
  {
    title: 'تقرير حالات المتابعة',
    description: 'إحصاء وجدول حالات المتابعة المفتوحة والمغلقة',
    href: studioUrl('follow-ups-report', '/follow-ups?limit=100', 'تقرير حالات المتابعة'),
  },
  {
    title: 'تقرير تحليل نتائج الماضي الدراسي',
    description: 'التقرير الإحصائي والتحليلي الشامل (المؤسسة، المستويات، التخصصات، الأقسام، المواد والرسوم البيانية)',
    href: studioUrl('past-schooling-report', '/analyses/past-schooling/report', 'تقرير تحليل نتائج الماضي الدراسي'),
  },
];

const STATISTICS_DOCUMENTS: DocumentEntry[] = [
  {
    title: 'الإحصائيات العامة للمؤسسة',
    description: 'نظرة شاملة على الأقسام، التلاميذ، الأساتذة، المقابلات والمتابعات',
    href: studioUrl('stats-general', '/statistics/general', 'الإحصائيات العامة للمؤسسة'),
  },
  {
    title: 'إحصائيات التلاميذ حسب الأقسام',
    description: 'توزيع التلاميذ المتمدرسين حسب القسم، المستوى، الجنس والإعادة',
    href: studioUrl('stats-students-mains', '/statistics/students/mains', 'إحصائيات التلاميذ حسب الأقسام'),
  },
  {
    title: 'التلاميذ المنقطعون والمحوّلون',
    description: 'قائمة التلاميذ المشطوبين والمحوّلين وتاريخ المغادرة',
    href: studioUrl('stats-students-list', '/statistics/students/breaks', 'التلاميذ المنقطعون والمحوّلون', '/documents', { detailHeader: 'الوضعية' }),
  },
  {
    title: 'التلاميذ ذوو الأمراض المزمنة',
    description: 'قائمة التلاميذ المسجلين بأمراض مزمنة وملاحظاتهم الصحية',
    href: studioUrl('stats-students-list', '/statistics/students/diseases', 'التلاميذ ذوو الأمراض المزمنة', '/documents', { detailHeader: 'الحالة الصحية' }),
  },
  {
    title: 'ذوو الاحتياجات الخاصة والمعوزون',
    description: 'قائمة التلاميذ ذوي الاحتياجات الخاصة والحالات الاجتماعية',
    href: studioUrl('stats-students-list', '/statistics/students/needs', 'ذوو الاحتياجات الخاصة والمعوزون', '/documents', { detailHeader: 'التفاصيل' }),
  },
  {
    title: 'قائمة التلاميذ الأيتام',
    description: 'إحصاء وقائمة التلاميذ الأيتام حسب القسم',
    href: studioUrl('stats-students-list', '/statistics/students/orphans', 'قائمة التلاميذ الأيتام', '/documents', { detailHeader: 'صفة اليتم' }),
  },
  {
    title: 'إحصائيات الأساتذة',
    description: 'قائمة الأساتذة حسب المادة وعدد الأقسام المسندة',
    href: studioUrl('stats-professors-mains', '/statistics/professors/mains', 'إحصائيات الأساتذة'),
  },
  {
    title: 'توزيع ساعات الفراغ للأساتذة',
    description: 'ساعات الفراغ المسجلة للأساتذة خلال الأسبوع',
    href: studioUrl('stats-professors-list', '/statistics/professors/breaks', 'توزيع ساعات الفراغ للأساتذة', '/documents', { detailHeader: 'ساعات الفراغ' }),
  },
  {
    title: 'قائمة الأساتذة المنسقين',
    description: 'الأساتذة المنسقون للمواد التربوية',
    href: studioUrl('stats-professors-list', '/statistics/professors/coordinators', 'قائمة الأساتذة المنسقين', '/documents', { detailHeader: 'الصفة' }),
  },
];

function DocumentCard({ doc }: { doc: DocumentEntry }) {
  return (
    <div
      className={`flex flex-col justify-between rounded-xl border p-4 shadow-2xs ${
        doc.disabled ? 'border-slate-200/70 bg-slate-50/70 opacity-75' : 'border-slate-200 bg-white'
      }`}
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900">{doc.title}</h3>
        <p className="mt-1 text-xs text-slate-500">{doc.description}</p>
        {doc.disabled && doc.disabledReason && (
          <p className="mt-2 text-[11px] font-medium text-amber-700">{doc.disabledReason}</p>
        )}
      </div>
      <div className="mt-4 flex justify-end">
        {doc.disabled ? (
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500 cursor-not-allowed"
          >
            <Printer className="size-3.5" aria-hidden="true" />
            <span>طباعة</span>
          </button>
        ) : (
          <Link
            href={doc.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            <Printer className="size-3.5" aria-hidden="true" />
            <span>طباعة</span>
          </Link>
        )}
      </div>
    </div>
  );
}

export default function DocumentsCenterPage() {
  const [cards, setCards] = useState<TechnicalCardRow[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [tasks, setTasks] = useState<ProgramItemView[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [weekNum, setWeekNum] = useState<number>(1);
  const [reportTerm, setReportTerm] = useState<TermKey>('T1');
  const [hasPastSchoolingResult, setHasPastSchoolingResult] = useState(false);

  useEffect(() => {
    technicalCardsService
      .list()
      .then((rows) => {
        setCards(rows);
        if (rows[0]) setSelectedCardId(String(rows[0].id));
      })
      .catch(() => {});
    programService
      .yearItems()
      .then((items) => {
        setTasks(items);
        if (items[0]) setSelectedTaskId(String(items[0].id));
      })
      .catch(() => {});
    analysesService
      .pastSchooling({ run: false })
      .then((res) => setHasPastSchoolingResult(Boolean(res.result)))
      .catch(() => {});
  }, []);

  return (
    <ListPage>
      <ListPage.Header
        breadcrumbs={[{ label: 'تسجيل بيانات' }, { label: 'مركز الوثائق' }]}
        title="الوثائق والإحصائيات"
        subtitle="معاينة، تعديل وطباعة الوثائق والتقارير الرسمية للموسم الدراسي"
      />

      <div className="space-y-8">
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-base font-bold text-slate-800">
            <Calendar className="size-5 text-slate-600" aria-hidden="true" />
            <h2>البرامج والبطاقات التقنية</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PROGRAM_DOCUMENTS.map((doc) => (
              <DocumentCard key={doc.href} doc={doc} />
            ))}

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div>
                <h3 className="text-sm font-bold text-slate-900">البرنامج الأسبوعي</h3>
                <p className="mt-1 text-xs text-slate-500">توزيع الحصص الأسبوعية لمستشار التوجيه</p>
                <div className="mt-3 flex items-center gap-2">
                  <label htmlFor="doc-week-num" className="text-xs text-slate-600">
                    الأسبوع:
                  </label>
                  <input
                    id="doc-week-num"
                    type="number"
                    min={1}
                    max={40}
                    value={weekNum}
                    onChange={(e) => setWeekNum(Math.max(1, Number(e.target.value) || 1))}
                    className="h-8 w-20 rounded-md border border-slate-200 px-2 text-xs"
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <Link
                  href={studioUrl('program-week', `/program/week/${weekNum}`, `البرنامج الأسبوعي - الأسبوع ${weekNum}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Printer className="size-3.5" aria-hidden="true" />
                  <span>طباعة</span>
                </Link>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div>
                <h3 className="text-sm font-bold text-slate-900">بطاقة تقنية محددة</h3>
                <p className="mt-1 text-xs text-slate-500">طباعة بطاقة تقنية بكل تفاصيلها وخطواتها</p>
                <select
                  aria-label="اختيار بطاقة تقنية"
                  value={selectedCardId}
                  onChange={(e) => setSelectedCardId(e.target.value)}
                  className="mt-3 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
                >
                  {cards.length === 0 ? (
                    <option value="">لا توجد بطاقات</option>
                  ) : (
                    cards.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.titleAr}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="mt-4 flex justify-end">
                {selectedCardId ? (
                  <Link
                    href={studioUrl('card-detail', `/cards/${selectedCardId}`, 'بطاقة تقنية')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <Printer className="size-3.5" aria-hidden="true" />
                    <span>طباعة</span>
                  </Link>
                ) : (
                  <span className="text-xs text-slate-400">اختر بطاقة</span>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div>
                <h3 className="text-sm font-bold text-slate-900">تقرير إنجاز مهمة</h3>
                <p className="mt-1 text-xs text-slate-500">تقرير تنفيذ مهمة من البرنامج السنوي</p>
                <select
                  aria-label="اختيار مهمة"
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="mt-3 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs"
                >
                  {tasks.length === 0 ? (
                    <option value="">لا توجد مهام</option>
                  ) : (
                    tasks.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.titleAr}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="mt-4 flex justify-end">
                {selectedTaskId ? (
                  <Link
                    href={studioUrl('task-report', `/tasks/${selectedTaskId}`, 'تقرير إنجاز مهمة')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                  >
                    <Printer className="size-3.5" aria-hidden="true" />
                    <span>طباعة</span>
                  </Link>
                ) : (
                  <span className="text-xs text-slate-400">اختر مهمة</span>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2 text-base font-bold text-slate-800">
            <FileText className="size-5 text-slate-600" aria-hidden="true" />
            <h2>التقارير والسجلات</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {REPORT_DOCUMENTS.map((doc) => (
              <DocumentCard
                key={doc.href}
                doc={
                  doc.href.includes('past-schooling-report') && !hasPastSchoolingResult
                    ? {
                        ...doc,
                        disabled: true,
                        disabledReason: 'يتطلب تنفيذ تحليل الماضي الدراسي أولاً',
                      }
                    : doc
                }
              />
            ))}
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div>
                <h3 className="text-sm font-bold text-slate-900">تقرير تحليل النتائج الفصلية</h3>
                <p className="mt-1 text-xs text-slate-500">
                  التقرير الرسمي لتحليل النتائج (المؤسسة، المستويات، الأقسام، المواد والتشخيصات)
                </p>
                <select
                  aria-label="اختيار الفصل للتقرير"
                  value={reportTerm}
                  onChange={(e) => setReportTerm(e.target.value as TermKey)}
                  className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800"
                >
                  {(['T1', 'T2', 'T3', 'ANNUAL'] as const).map((t) => (
                    <option key={t} value={t}>
                      {TERM_KEY_AR[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-4 flex justify-end">
                <Link
                  href={studioUrl(
                    'term-analysis-report',
                    `/analyses/term-analysis/report?term=${reportTerm}`,
                    `تقرير تحليل نتائج ${TERM_KEY_AR[reportTerm]}`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Printer className="size-3.5" aria-hidden="true" />
                  <span>طباعة</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-2 text-base font-bold text-slate-800">
            <BarChart3 className="size-5 text-slate-600" aria-hidden="true" />
            <h2>الإحصائيات</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {STATISTICS_DOCUMENTS.map((doc) => (
              <DocumentCard key={doc.href} doc={doc} />
            ))}
          </div>
        </section>
      </div>
    </ListPage>
  );
}
