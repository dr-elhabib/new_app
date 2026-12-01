'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Calendar, FileText, Printer } from 'lucide-react';
import type { ProgramItemView, TechnicalCardRow } from '@oriachad/shared';
import { ListPage } from '@/components/list-page';
import { OFFICIAL_REPORT_TITLES } from '@/lib/report-period';
import { programService } from '@/services/program.service';
import { technicalCardsService } from '@/services/technical-cards.service';

interface DocumentEntry {
  title: string;
  description: string;
  href: string;
}

const PROGRAM_DOCUMENTS: DocumentEntry[] = [
  {
    title: 'البرنامج السنوي',
    description: 'جدول المهام والأنشطة المبرمجة للموسم الدراسي',
    href: '/program/year/print',
  },
  {
    title: 'فهرس البطاقات التقنية',
    description: 'قائمة جميع البطاقات التقنية المعتمدة والخاصة',
    href: '/casework/cards/print',
  },
];

const REPORT_DOCUMENTS: DocumentEntry[] = [
  {
    title: 'التقرير اليومي للنشاطات',
    description: 'حصيلة وتفصيل النشاطات اليومية من سجل النشاطات',
    href: '/planning/journal/print/daily',
  },
  {
    title: OFFICIAL_REPORT_TITLES.monthly,
    description: 'النموذج الرسمي، مُعبّأ بمعطيات التطبيق',
    href: '/planning/journal/print/monthly',
  },
  {
    title: OFFICIAL_REPORT_TITLES.term,
    description: 'النموذج الرسمي، مُعبّأ بمعطيات التطبيق',
    href: '/planning/journal/print/term',
  },
  {
    title: OFFICIAL_REPORT_TITLES.annual,
    description: 'النموذج الرسمي، مُعبّأ بمعطيات التطبيق',
    href: '/planning/journal/print/annual',
  },
  {
    title: 'تقرير المقابلات الإرشادية',
    description: 'إحصاء وجدول المقابلات الفردية والجماعية (دون الملاحظات السرية)',
    href: '/casework/interviews/print',
  },
  {
    title: 'تقرير حالات المتابعة',
    description: 'إحصاء وجدول حالات المتابعة المفتوحة والمغلقة',
    href: '/casework/follow-ups/print',
  },
];

const STATISTICS_DOCUMENTS: DocumentEntry[] = [
  {
    title: 'الإحصائيات العامة للمؤسسة',
    description: 'نظرة شاملة على الأقسام، التلاميذ، الأساتذة، المقابلات والمتابعات',
    href: '/documents/statistics/general',
  },
  {
    title: 'إحصائيات التلاميذ حسب الأقسام',
    description: 'توزيع التلاميذ المتمدرسين حسب القسم، المستوى، الجنس والإعادة',
    href: '/documents/statistics/students-mains',
  },
  {
    title: 'التلاميذ المنقطعون والمحوّلون',
    description: 'قائمة التلاميذ المشطوبين والمحوّلين وتاريخ المغادرة',
    href: '/documents/statistics/students-breaks',
  },
  {
    title: 'التلاميذ ذوو الأمراض المزمنة',
    description: 'قائمة التلاميذ المسجلين بأمراض مزمنة وملاحظاتهم الصحية',
    href: '/documents/statistics/students-diseases',
  },
  {
    title: 'ذوو الاحتياجات الخاصة والمعوزون',
    description: 'قائمة التلاميذ ذوي الاحتياجات الخاصة والحالات الاجتماعية',
    href: '/documents/statistics/students-needs',
  },
  {
    title: 'قائمة التلاميذ الأيتام',
    description: 'إحصاء وقائمة التلاميذ الأيتام حسب القسم',
    href: '/documents/statistics/students-orphans',
  },
  {
    title: 'إحصائيات الأساتذة',
    description: 'قائمة الأساتذة حسب المادة وعدد الأقسام المسندة',
    href: '/documents/statistics/professors-mains',
  },
  {
    title: 'توزيع ساعات الفراغ للأساتذة',
    description: 'ساعات الفراغ المسجلة للأساتذة خلال الأسبوع',
    href: '/documents/statistics/professors-breaks',
  },
  {
    title: 'قائمة الأساتذة المنسقين',
    description: 'الأساتذة المنسقون للمواد التربوية',
    href: '/documents/statistics/professors-coordinators',
  },
];

function DocumentCard({ doc }: { doc: DocumentEntry }) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div>
        <h3 className="text-sm font-bold text-slate-900">{doc.title}</h3>
        <p className="mt-1 text-xs text-slate-500">{doc.description}</p>
      </div>
      <div className="mt-4 flex justify-end">
        <Link
          href={doc.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
        >
          <Printer className="size-3.5" aria-hidden="true" />
          <span>طباعة</span>
        </Link>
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
                  href={`/program/week/print?week=${weekNum}`}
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
                    href={`/casework/cards/${selectedCardId}/print`}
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
                    href={`/program/tasks/${selectedTaskId}/print`}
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
              <DocumentCard key={doc.href} doc={doc} />
            ))}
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
