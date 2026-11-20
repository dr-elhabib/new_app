'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ClassRow, type ImportReport, type RowIssue, Term, formatClassCodeAr, formatLevelAr } from '@oriachad/shared';
import { apiFetch } from '@/lib/api';
import { ControlPanel } from '@/components/odoo/ControlPanel';

export default function GradeImportPage() {
  const router = useRouter();
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(true);

  // Form selections
  const [term, setTerm] = useState<string>(Term.T1);
  const [selectedClassCode, setSelectedClassCode] = useState<string>('');

  // Upload & Check state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [checkReport, setCheckReport] = useState<ImportReport | null>(null);
  const [committing, setCommitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Resolution state
  const [resolvingMatch, setResolvingMatch] = useState<boolean>(false);
  const [aliasModalOpen, setAliasModalOpen] = useState(false);
  const [aliasSubjectRaw, setAliasSubjectRaw] = useState('');
  const [aliasCanonical, setAliasCanonical] = useState('MATH');

  useEffect(() => {
    apiFetch<ClassRow[]>('/classes')
      .then((data) => {
        setClassesList(data);
        if (data.length > 0 && !selectedClassCode) {
          setSelectedClassCode(data[0]!.code);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingClasses(false));
  }, []);

  const handleUploadAndCheck = async () => {
    if (!selectedFile || !selectedClassCode) return;
    setUploading(true);
    setErrorMsg(null);
    setCheckReport(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const uploadRes = await apiFetch<{ id: string }>('/files?kind=SPREADSHEET', {
        method: 'POST',
        body: formData,
      });

      const report = await apiFetch<ImportReport>('/imports/GRADES/check', {
        method: 'POST',
        body: JSON.stringify({
          fileId: uploadRes.id,
          options: { term, classCode: selectedClassCode },
        }),
      });

      setCheckReport(report);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل فحص ملف النقاط.');
    } finally {
      setUploading(false);
    }
  };

  const reCheck = async () => {
    if (!checkReport) return;
    setUploading(true);
    try {
      const report = await apiFetch<ImportReport>('/imports/GRADES/check', {
        method: 'POST',
        body: JSON.stringify({
          fileId: checkReport.fileId,
          options: { term, classCode: selectedClassCode },
        }),
      });
      setCheckReport(report);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل إعادة فحص الملف.');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmMatch = async (issue: RowIssue, studentId: number) => {
    setResolvingMatch(true);
    setErrorMsg(null);
    const previewRow = checkReport?.preview?.[issue.row - 2] as { birthDate?: string } | undefined;
    const birthDate = previewRow?.birthDate || '';

    try {
      await apiFetch('/grades/matches', {
        method: 'POST',
        body: JSON.stringify({
          items: [
            {
              rawName: issue.value || '',
              birthDate,
              studentId,
            },
          ],
        }),
      });
      await reCheck();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل حفظ مطابقة التلميذ.');
    } finally {
      setResolvingMatch(false);
    }
  };

  const handleSaveAlias = async () => {
    try {
      await apiFetch('/aliases', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'SUBJECT',
          raw: aliasSubjectRaw,
          canonical: aliasCanonical,
        }),
      });
      setAliasModalOpen(false);
      await reCheck();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل حفظ مطابقة المادة.');
    }
  };

  // Rows the adviser chose to leave out (bad marks, missing dates, a row that is not a student).
  const [skipRows, setSkipRows] = useState<number[]>([]);
  // A skipped row no longer blocks, but an unknown subject column (reported on row 1) must be mapped or ignored.
  const blockingLeft = (checkReport?.issues ?? []).filter(
    (iss) => iss.code === 'SUBJECT_UNKNOWN' || !skipRows.includes(iss.row),
  );
  const canConfirm = checkReport !== null && (checkReport.canCommit || blockingLeft.length === 0);

  const handleCommit = async () => {
    if (!checkReport) return;
    setCommitting(true);
    setErrorMsg(null);

    try {
      await apiFetch('/imports/GRADES/commit', {
        method: 'POST',
        body: JSON.stringify({
          fileId: checkReport.fileId,
          skipRows,
          options: { term, classCode: selectedClassCode },
        }),
      });

      setSuccessMsg('تم استيراد النقاط بنجاح.');
      const targetClass = classesList.find((c) => c.code === selectedClassCode);
      if (targetClass) {
        setTimeout(() => {
          router.push(`/data/grades/grid?classId=${targetClass.id}&term=${term}`);
        }, 1200);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل تأكيد استيراد النقاط.');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="sr-only">استيراد كشوف النقاط</h1>
      <ControlPanel
        breadcrumbs={[
          { label: 'تسجيل بيانات', href: '/data/grades' },
          { label: 'النقاط', href: '/data/grades' },
          { label: 'استيراد كشوف النقاط' },
        ]}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href="/data/grades/grid"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              جدول النقاط العام
            </Link>
            <Link
              href="/data/grades"
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-muted transition-colors"
            >
              لوحة اكتمال النقاط
            </Link>
          </div>
        }
      />

      {/* Messages */}
      {errorMsg && (
        <div className="p-4 rounded-xl text-sm bg-rose-50 text-rose-800 border border-rose-200">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-4 rounded-xl text-sm bg-emerald-50 text-emerald-800 border border-emerald-200">
          {successMsg}
        </div>
      )}

      {/* Import Configuration Card */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-6">
        <h2 className="text-base font-bold text-gray-900">إعدادات الكشف والملف</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">الفصل الدراسي</label>
            <select
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="T1">الفصل الأول (T1)</option>
              <option value="T2">الفصل الثاني (T2)</option>
              <option value="T3">الفصل الثالث (T3)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">القسم التربوي</label>
            {loadingClasses ? (
              <div className="text-xs text-gray-400 py-2">جاري تحميل الأقسام…</div>
            ) : (
              <select
                value={selectedClassCode}
                onChange={(e) => setSelectedClassCode(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {classesList.map((cls) => (
                  <option key={cls.id} value={cls.code}>
                    {formatClassCodeAr(cls.code)} ({formatLevelAr(cls.level)})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* File Drag and Drop */}
        <div className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center space-y-3 bg-gray-50">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => {
              setSelectedFile(e.target.files?.[0] ?? null);
              setCheckReport(null);
            }}
            className="text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
          />
          {selectedFile && (
            <div className="text-xs text-gray-500 font-medium">
              الملف المختار: {selectedFile.name}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleUploadAndCheck}
            disabled={!selectedFile || !selectedClassCode || uploading}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50 transition shadow-sm"
          >
            {uploading ? 'جاري الفحص والمطابقة…' : 'فحص كشف النقاط'}
          </button>
        </div>
      </div>

      {/* Check Report & Resolution */}
      {checkReport && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <h2 className="text-base font-bold text-gray-900">تقرير المطابقة والتحقق</h2>
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold ${
                checkReport.canCommit
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {canConfirm ? 'جاهز للتأكيد' : 'يتطلب معالجة المطابقات'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
              <div className="text-xs text-gray-500">إجمالي الأسطر</div>
              <div className="text-xl font-bold text-gray-900 mt-1">{checkReport.totalRows}</div>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
              <div className="text-xs text-emerald-600">الأسطر المطابقة</div>
              <div className="text-xl font-bold text-emerald-700 mt-1">{checkReport.validRows}</div>
            </div>
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
              <div className="text-xs text-gray-500">المواد المكتشفة</div>
              <div className="text-xl font-bold text-gray-900 mt-1">
                {checkReport.unknownHeaders.length}
              </div>
            </div>
            <div className="p-3 bg-rose-50 rounded-xl border border-rose-100">
              <div className="text-xs text-rose-600">الملاحظات</div>
              <div className="text-xl font-bold text-rose-700 mt-1">
                {checkReport.issues.length}
              </div>
            </div>
          </div>

          {/* Issues with Resolution Actions */}
          {checkReport.issues.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-gray-900">المطابقات التي تحتاج تدخلاً:</h3>
              <div className="space-y-3">
                {checkReport.issues.map((iss, i) => {
                  if (iss.code === 'SUBJECT_UNKNOWN') {
                    return (
                      <div
                        key={i}
                        className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-amber-900">مادة غير معروفة: </span>
                          <span className="font-mono text-gray-800">«{iss.value}»</span>
                        </div>
                        <button
                          onClick={() => {
                            setAliasSubjectRaw(iss.value || '');
                            setAliasModalOpen(true);
                          }}
                          className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-medium transition"
                        >
                          ربط المادة
                        </button>
                      </div>
                    );
                  }

                  if (iss.code === 'STUDENT_UNMATCHED') {
                    const candidates =
                      (iss.candidates as Array<{
                        studentId: number;
                        fullName: string;
                        birthDate: string;
                      }>) || [];
                    return (
                      <div
                        key={i}
                        className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-semibold text-blue-900">السطر {iss.row}: </span>
                            <span>لم يتم العثور على مطابقة مؤكدة لـ «{iss.value}»</span>
                          </div>
                        </div>

                        {candidates.length > 0 ? (
                          <div className="mt-2 space-y-1">
                            <div className="text-gray-600 font-medium">المرشحون المحتملون:</div>
                            <div className="flex flex-wrap gap-2">
                              {candidates.map((c) => (
                                <button
                                  key={c.studentId}
                                  onClick={() => handleConfirmMatch(iss, c.studentId)}
                                  disabled={resolvingMatch}
                                  className="px-3 py-1.5 rounded-lg bg-white border border-blue-300 hover:bg-blue-100 text-blue-900 text-xs font-semibold transition"
                                >
                                  {c.fullName} ({c.birthDate})
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="text-gray-500">
                            لا يوجد مرشحون مقترحون في قاعدة البيانات.
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (iss.code === 'SUBJECT_NOT_IN_CURRICULUM') {
                    return (
                      <div
                        key={i}
                        className="p-3 rounded-lg bg-orange-50 border border-orange-200 text-xs text-orange-800"
                      >
                        <span className="font-semibold">مادة خارج المنهاج: </span>
                        <span>«{iss.value}» ليست ضمن المنهاج الدراسي لهذا القسم — سيتم تجاهلها</span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span>
                          السطر {iss.row}: {iss.code} ({iss.column} - {iss.value})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSkipRows((prev) =>
                              prev.includes(iss.row)
                                ? prev.filter((r) => r !== iss.row)
                                : [...prev, iss.row],
                            )
                          }
                          className="shrink-0 px-2 py-1 rounded border border-rose-300 bg-white hover:bg-rose-100"
                        >
                          {skipRows.includes(iss.row) ? 'إلغاء التخطي' : 'تخطي السطر'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Commit button */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={handleCommit}
              disabled={!canConfirm || committing}
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50 transition shadow-sm"
            >
              {committing ? 'جاري تأكيد الاستيراد…' : 'تأكيد وحفظ النقاط في قاعدة البيانات'}
            </button>
          </div>
        </div>
      )}

      {/* Alias Modal */}
      {aliasModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
            <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-foreground">ربط المادة في قاعدة البيانات</h2>
              <button
                type="button"
                onClick={() => setAliasModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors"
                title="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
              <p className="text-xs text-muted-foreground">
                اربط التسمية الواردة في الملف «<span className="font-semibold text-foreground">{aliasSubjectRaw}</span>» مع الرمز المعياري للمادة:
              </p>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  المادة المعيارية
                </label>
                <select
                  value={aliasCanonical}
                  onChange={(e) => setAliasCanonical(e.target.value)}
                  className="w-full px-3 py-2 border border-input rounded-md text-sm bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="__IGNORE__">تجاهل هذا العمود (ليس مادة)</option>
                  <option value="MATH">الرياضيات (MATH)</option>
                  <option value="PHY">العلوم الفيزيائية والتكنولوجيا (PHY)</option>
                  <option value="SVT">علوم الطبيعة والحياة (SVT)</option>
                  <option value="AR">اللغة العربية (AR)</option>
                  <option value="FR">اللغة الفرنسية (FR)</option>
                  <option value="EN">اللغة الإنجليزية (EN)</option>
                  <option value="HG">التاريخ والجغرافيا (HG)</option>
                  <option value="ISL">التربية الإسلامية (ISL)</option>
                  <option value="CIV">التربية المدنية (CIV)</option>
                  <option value="PHIL">الفلسفة (PHIL)</option>
                  <option value="TECH">التكنولوجيا (TECH)</option>
                  <option value="ECO">الاقتصاد والمانجمنت (ECO)</option>
                  <option value="GEST">القانون والمالية (GEST)</option>
                  <option value="TAM">اللغة الأمازيغية (TAM)</option>
                  <option value="ART">التربية التشكيلية والموسيقية (ART)</option>
                  <option value="SPORT">التربية البدنية والرياضية (SPORT)</option>
                </select>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAliasModalOpen(false)}
                className="rounded-md border border-input bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveAlias}
                className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs"
              >
                حفظ الربط
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
