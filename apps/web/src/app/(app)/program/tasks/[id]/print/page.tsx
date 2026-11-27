'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { PrintHeader, TaskView } from '@oriachad/shared';
import { DocumentBlock, EditableDocument } from '@/components/print/EditableDocument';
import { getSelectedYearId } from '@/lib/session';
import { profileService } from '@/services/profile.service';
import { tasksService } from '@/services/tasks.service';

const STATUS_AR: Record<string, string> = {
  PLANNED: 'مخططة',
  IN_PROGRESS: 'قيد الإنجاز',
  PAUSED: 'متوقفة مؤقتًا',
  DONE: 'منجزة',
  CANCELLED: 'ملغاة',
  NOT_COMPLETED: 'غير منجزة',
};

function TaskReportPrintContent() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<TaskView | null>(null);
  const [header, setHeader] = useState<PrintHeader | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const yearId = getSelectedYearId();
    Promise.all([tasksService.get(Number(id)), profileService.printHeader(yearId)])
      .then(([taskData, printHeader]) => {
        if (!cancelled) {
          setTask(taskData);
          setHeader(printHeader);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'تعذّر تحميل تقرير المهمة.');
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) return <p className="p-12 text-center text-sm text-destructive">{error}</p>;
  if (!task || !header) return <p className="p-12 text-center text-sm">جاري التحضير للطباعة…</p>;

  return (
    <EditableDocument header={{ ...header, documentTitle: `تقرير إنجاز مهمة: ${task.titleAr}` }}>
      <DocumentBlock label="ملخص المهمة">
        <table className="w-full border-collapse border border-slate-300 text-sm">
          <tbody>
            <tr>
              <th className="w-40 border border-slate-300 bg-slate-100 px-3 py-2 text-start">المهمة</th>
              <td className="border border-slate-300 px-3 py-2">{task.titleAr}</td>
            </tr>
            <tr>
              <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">الفترة المبرمجة</th>
              <td className="border border-slate-300 px-3 py-2">
                {task.plannedStart} → {task.plannedEnd}
              </td>
            </tr>
            <tr>
              <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">الحالة</th>
              <td className="border border-slate-300 px-3 py-2">
                {STATUS_AR[task.status] ?? task.status} ({task.progress.done}/{task.progress.total})
              </td>
            </tr>
            {task.doneAt && (
              <tr>
                <th className="border border-slate-300 bg-slate-100 px-3 py-2 text-start">تاريخ الإنجاز</th>
                <td className="border border-slate-300 px-3 py-2">{task.doneAt}</td>
              </tr>
            )}
          </tbody>
        </table>
      </DocumentBlock>

      <DocumentBlock label="تفاصيل الخطوات">
        {task.steps.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">لا توجد خطوات مسجلة.</p>
        ) : (
          <table className="mt-4 w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-2">#</th>
                <th className="border border-slate-300 px-3 py-2 text-start">الخطوة</th>
                <th className="border border-slate-300 px-2 py-2">الإنجاز</th>
                <th className="border border-slate-300 px-2 py-2">التاريخ</th>
                <th className="border border-slate-300 px-3 py-2 text-start">ملاحظات</th>
              </tr>
            </thead>
            <tbody>
              {task.steps.map((s) => (
                <tr key={s.position}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">{s.position}</td>
                  <td className="border border-slate-300 px-3 py-1.5">{s.titleAr}</td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                    {s.done ? 'منجزة' : 'غير منجزة'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 text-center whitespace-nowrap">
                    {s.doneOn ?? '—'}
                  </td>
                  <td className="border border-slate-300 px-3 py-1.5">{s.note ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DocumentBlock>

      {task.feedback && (
        <DocumentBlock label="التقييم والملاحظات الختامية">
          <div className="mt-4 rounded border border-slate-300 p-3 text-sm">{task.feedback}</div>
        </DocumentBlock>
      )}
    </EditableDocument>
  );
}

export default function TaskReportPrintPage() {
  return (
    <Suspense>
      <TaskReportPrintContent />
    </Suspense>
  );
}
