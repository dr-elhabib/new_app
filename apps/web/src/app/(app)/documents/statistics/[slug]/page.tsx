'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type {
  GeneralStatisticsView,
  PrintHeader,
  ProfessorStatListView,
  ProfessorsMainStatsView,
  StudentStatListView,
  StudentsMainStatsView,
} from '@oriachad/shared';
import { DocumentBlock, EditableDocument } from '@/components/print/EditableDocument';
import { getSelectedYearId } from '@/lib/session';
import { profileService } from '@/services/profile.service';
import { statisticsService } from '@/services/statistics.service';

const TITLES: Record<string, string> = {
  general: 'الإحصائيات العامة للمؤسسة',
  'students-mains': 'إحصائيات التلاميذ حسب الأقسام',
  'students-breaks': 'قائمة التلاميذ المنقطعين والمحولين',
  'students-diseases': 'قائمة التلاميذ ذوي الأمراض المزمنة',
  'students-needs': 'قائمة التلاميذ ذوي الاحتياجات الخاصة والمعوزين',
  'students-orphans': 'قائمة التلاميذ الأيتام',
  'professors-mains': 'إحصائيات الأساتذة',
  'professors-breaks': 'توزيع ساعات الفراغ للأساتذة',
  'professors-coordinators': 'قائمة الأساتذة المنسقين',
};

type StatPayload =
  | { kind: 'general'; data: GeneralStatisticsView }
  | { kind: 'students-mains'; data: StudentsMainStatsView }
  | { kind: 'student-list'; data: StudentStatListView; detailHeader: string }
  | { kind: 'professors-mains'; data: ProfessorsMainStatsView }
  | { kind: 'professor-list'; data: ProfessorStatListView; detailHeader: string };

async function fetchStats(slug: string): Promise<StatPayload> {
  switch (slug) {
    case 'general':
      return { kind: 'general', data: await statisticsService.general() };
    case 'students-mains':
      return { kind: 'students-mains', data: await statisticsService.studentsMains() };
    case 'students-breaks':
      return { kind: 'student-list', data: await statisticsService.studentsBreaks(), detailHeader: 'الوضعية' };
    case 'students-diseases':
      return { kind: 'student-list', data: await statisticsService.studentsDiseases(), detailHeader: 'الحالة الصحية' };
    case 'students-needs':
      return { kind: 'student-list', data: await statisticsService.studentsNeeds(), detailHeader: 'التفاصيل' };
    case 'students-orphans':
      return { kind: 'student-list', data: await statisticsService.studentsOrphans(), detailHeader: 'صفة اليتم' };
    case 'professors-mains':
      return { kind: 'professors-mains', data: await statisticsService.professorsMains() };
    case 'professors-breaks':
      return { kind: 'professor-list', data: await statisticsService.professorsBreaks(), detailHeader: 'ساعات الفراغ' };
    case 'professors-coordinators':
      return { kind: 'professor-list', data: await statisticsService.professorsCoordinators(), detailHeader: 'الصفة' };
    default:
      throw new Error('وثيقة الإحصائيات المطلوبة غير موجودة.');
  }
}

function StatisticsPrintContent() {
  const { slug } = useParams<{ slug: string }>();
  const [payload, setPayload] = useState<StatPayload | null>(null);
  const [header, setHeader] = useState<PrintHeader | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const yearId = getSelectedYearId();
    Promise.all([fetchStats(slug), profileService.printHeader(yearId)])
      .then(([statsRes, headerRes]) => {
        if (!cancelled) {
          setPayload(statsRes);
          setHeader(headerRes);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'تعذّر تحميل بيانات الإحصائيات.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (error) return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  if (!payload || !header) {
    return <p className="p-12 text-center text-sm">جاري التحضير للطباعة…</p>;
  }

  return (
    <EditableDocument header={{ ...header, documentTitle: TITLES[slug] ?? 'الإحصائيات' }}>
      {payload.kind === 'general' && (
        <DocumentBlock label="الملخص العام">
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-3 py-2 text-start">المؤشر</th>
                <th className="border border-slate-300 px-3 py-2 text-center">العدد</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['عدد الأقسام', payload.data.classesCount],
                ['التلاميذ المتمدرسون', payload.data.activeStudentsCount],
                ['الذكور', payload.data.maleStudentsCount],
                ['الإناث', payload.data.femaleStudentsCount],
                ['التلاميذ المحوّلون', payload.data.transferredStudentsCount],
                ['التلاميذ المشطوبون', payload.data.removedStudentsCount],
                ['عدد الأساتذة', payload.data.professorsCount],
                ['الأساتذة المنسقون', payload.data.coordinatorsCount],
                ['المقابلات المسجلة', payload.data.interviewsCount],
                ['المتابعات المفتوحة', payload.data.openFollowUpsCount],
                ['المتابعات المغلقة', payload.data.closedFollowUpsCount],
              ].map(([label, val]) => (
                <tr key={String(label)}>
                  <td className="border border-slate-300 px-3 py-2">{label}</td>
                  <td className="border border-slate-300 px-3 py-2 text-center font-semibold">{val}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </DocumentBlock>
      )}

      {payload.kind === 'students-mains' && (
        <DocumentBlock label="توزيع التلاميذ حسب الأقسام">
          {payload.data.rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">لا توجد أقسام مسجلة.</p>
          ) : (
            <table className="w-full border-collapse border border-slate-300 text-sm">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-3 py-2 text-start">القسم</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">المستوى</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">الشعبة</th>
                  <th className="border border-slate-300 px-3 py-2">المجموع</th>
                  <th className="border border-slate-300 px-3 py-2">ذكور</th>
                  <th className="border border-slate-300 px-3 py-2">إناث</th>
                  <th className="border border-slate-300 px-3 py-2">معيدون</th>
                </tr>
              </thead>
              <tbody>
                {payload.data.rows.map((r) => (
                  <tr key={r.classId}>
                    <td className="border border-slate-300 px-3 py-2 font-medium">{r.classCode}</td>
                    <td className="border border-slate-300 px-3 py-2">{r.levelNameAr}</td>
                    <td className="border border-slate-300 px-3 py-2">{r.specialtyNameAr ?? '—'}</td>
                    <td className="border border-slate-300 px-3 py-2 text-center">{r.total}</td>
                    <td className="border border-slate-300 px-3 py-2 text-center">{r.male}</td>
                    <td className="border border-slate-300 px-3 py-2 text-center">{r.female}</td>
                    <td className="border border-slate-300 px-3 py-2 text-center">{r.repeaters}</td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-semibold">
                  <td colSpan={3} className="border border-slate-300 px-3 py-2">المجموع الكلي</td>
                  <td className="border border-slate-300 px-3 py-2 text-center">{payload.data.totals.total}</td>
                  <td className="border border-slate-300 px-3 py-2 text-center">{payload.data.totals.male}</td>
                  <td className="border border-slate-300 px-3 py-2 text-center">{payload.data.totals.female}</td>
                  <td className="border border-slate-300 px-3 py-2 text-center">{payload.data.totals.repeaters}</td>
                </tr>
              </tbody>
            </table>
          )}
        </DocumentBlock>
      )}

      {payload.kind === 'student-list' && (
        <DocumentBlock label={`قائمة التلاميذ (${payload.data.total})`}>
          {payload.data.items.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">لا توجد حالات مسجلة ضمن هذه الفئة.</p>
          ) : (
            <table className="w-full border-collapse border border-slate-300 text-sm">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-2">#</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">اللقب والاسم</th>
                  <th className="border border-slate-300 px-2 py-2">الجنس</th>
                  <th className="border border-slate-300 px-2 py-2">تاريخ الميلاد</th>
                  <th className="border border-slate-300 px-2 py-2">القسم</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">{payload.detailHeader}</th>
                </tr>
              </thead>
              <tbody>
                {payload.data.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-1.5">{item.fullName}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                      {item.sex === 'M' ? 'ذكر' : 'أنثى'}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
                      {item.birthDate}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{item.classCode ?? '—'}</td>
                    <td className="border border-slate-300 px-3 py-1.5">{item.detailAr || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </DocumentBlock>
      )}

      {payload.kind === 'professors-mains' && (
        <DocumentBlock label={`قائمة الأساتذة (${payload.data.total})`}>
          {payload.data.items.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">لا يوجد أساتذة مسجلون.</p>
          ) : (
            <table className="w-full border-collapse border border-slate-300 text-sm">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-2">#</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">الأستاذ</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">المادة</th>
                  <th className="border border-slate-300 px-2 py-2">منسق</th>
                  <th className="border border-slate-300 px-2 py-2">الأقسام المسندة</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">الهاتف</th>
                </tr>
              </thead>
              <tbody>
                {payload.data.items.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-1.5">{p.fullName}</td>
                    <td className="border border-slate-300 px-3 py-1.5">{p.subjectNameAr}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                      {p.isCoordinator ? 'نعم' : 'لا'}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{p.classesCount}</td>
                    <td className="border border-slate-300 px-3 py-1.5">{p.phone ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </DocumentBlock>
      )}

      {payload.kind === 'professor-list' && (
        <DocumentBlock label={`قائمة الأساتذة (${payload.data.total})`}>
          {payload.data.items.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">لا توجد بيانات مسجلة.</p>
          ) : (
            <table className="w-full border-collapse border border-slate-300 text-sm">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-2">#</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">الأستاذ</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">المادة</th>
                  <th className="border border-slate-300 px-3 py-2 text-start">{payload.detailHeader}</th>
                </tr>
              </thead>
              <tbody>
                {payload.data.items.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">{idx + 1}</td>
                    <td className="border border-slate-300 px-3 py-1.5">{p.fullName}</td>
                    <td className="border border-slate-300 px-3 py-1.5">{p.subjectNameAr}</td>
                    <td className="border border-slate-300 px-3 py-1.5">{p.detailAr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </DocumentBlock>
      )}
    </EditableDocument>
  );
}

export default function StatisticsPrintPage() {
  return (
    <Suspense>
      <StatisticsPrintContent />
    </Suspense>
  );
}
