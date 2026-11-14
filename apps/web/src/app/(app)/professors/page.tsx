'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Upload } from 'lucide-react';
import type { ClassRow, ImportReport, ProfessorRow, SchoolSlot } from '@oriachad/shared';
import { SlotGrid } from '@/components/SlotGrid';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterBar } from '@/components/ui/filter-bar';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { apiFetch } from '@/lib/api';
import { useUrlParam } from '@/lib/use-url-param';

function ProfessorsContent() {
  const [professors, setProfessors] = useState<ProfessorRow[]>([]);
  const [classesList, setClassesList] = useState<ClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // URL-driven filters
  const [selectedSubject, setSelectedSubject] = useUrlParam('subject');
  const [activeFilter, setActiveFilter] = useUrlParam('active', 'ALL');

  // Import modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [checkReport, setCheckReport] = useState<ImportReport | null>(null);
  const [committing, setCommitting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Free slots modal
  const [slotModalProf, setSlotModalProf] = useState<ProfessorRow | null>(null);
  const [currentSlots, setCurrentSlots] = useState<SchoolSlot[]>([]);
  const [savingSlots, setSavingSlots] = useState(false);

  // Assignment modal
  const [assignModalProf, setAssignModalProf] = useState<ProfessorRow | null>(null);
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>([]);
  const [savingAssignments, setSavingAssignments] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  const loadData = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedSubject) params.set('subject', selectedSubject);
    if (activeFilter === 'ACTIVE') params.set('active', 'true');
    if (activeFilter === 'INACTIVE') params.set('active', 'false');

    Promise.all([
      apiFetch<ProfessorRow[]>(`/professors?${params.toString()}`),
      apiFetch<ClassRow[]>('/classes').catch(() => [] as ClassRow[]),
    ])
      .then(([profs, cls]) => {
        setProfessors(profs);
        setClassesList(cls);
      })
      .catch((err: unknown) => {
        setMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'فشل تحميل بيانات الأساتذة.',
        });
      })
      .finally(() => setLoading(false));
  }, [selectedSubject, activeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Toggle coordinator
  const toggleCoordinator = async (prof: ProfessorRow) => {
    try {
      await apiFetch<ProfessorRow>(`/professors/${prof.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isCoordinator: !prof.isCoordinator }),
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث صفة منسق المادة.',
      });
    }
  };

  // Toggle active status
  const toggleActive = async (prof: ProfessorRow) => {
    try {
      await apiFetch<ProfessorRow>(`/professors/${prof.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !prof.isActive }),
      });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل تحديث الحالة النشطة للأستاذ.',
      });
    }
  };

  // Free slots handlers
  const openSlotModal = (prof: ProfessorRow) => {
    setSlotModalProf(prof);
    setCurrentSlots(prof.freeSlots ?? []);
  };

  const saveFreeSlots = async () => {
    if (!slotModalProf) return;
    setSavingSlots(true);
    try {
      await apiFetch<ProfessorRow>(`/professors/${slotModalProf.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ freeSlots: currentSlots }),
      });
      setSlotModalProf(null);
      setMsg({ type: 'ok', text: 'تم حفظ الساعات الشاغرة بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'فشل حفظ الساعات الشاغرة.',
      });
    } finally {
      setSavingSlots(false);
    }
  };

  // Assignment handlers
  const openAssignModal = (prof: ProfessorRow) => {
    setAssignModalProf(prof);
    setAssignError(null);
    const assignedIds = classesList
      .filter((c) => prof.classCodes.includes(c.code))
      .map((c) => c.id);
    setSelectedClassIds(assignedIds);
  };

  const saveAssignments = async () => {
    if (!assignModalProf) return;
    setSavingAssignments(true);
    setAssignError(null);
    try {
      await apiFetch<ProfessorRow>(`/professors/${assignModalProf.id}/assignments`, {
        method: 'PUT',
        body: JSON.stringify({ classIds: selectedClassIds }),
      });
      setAssignModalProf(null);
      setMsg({ type: 'ok', text: 'تم تحديث الإسناد التربوي بنجاح.' });
      loadData();
    } catch (err: unknown) {
      const errorObj = err as { code?: string; details?: { classId?: number } };
      if (errorObj?.code === 'CONFLICT') {
        const conflictClassId = errorObj?.details?.classId;
        const cls = classesList.find((c) => c.id === conflictClassId);
        setAssignError(
          `القسم ${cls ? cls.code : conflictClassId} مسند بالفعل لأستاذ آخر في نفس المادة لهذا الموسم.`,
        );
      } else {
        setAssignError(err instanceof Error ? err.message : 'فشل حفظ الإسناد التربوي.');
      }
    } finally {
      setSavingAssignments(false);
    }
  };

  // Import handlers
  const handleCheckFile = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setImportError(null);
    setCheckReport(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const uploadRes = await apiFetch<{ id: string }>('/files?kind=SPREADSHEET', {
        method: 'POST',
        body: formData,
      });

      const report = await apiFetch<ImportReport>('/imports/PROFESSORS/check', {
        method: 'POST',
        body: JSON.stringify({ fileId: uploadRes.id }),
      });

      setCheckReport(report);
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل فحص ملف الأساتذة.');
    } finally {
      setUploading(false);
    }
  };

  const handleCommit = async () => {
    if (!checkReport) return;
    setCommitting(true);
    setImportError(null);

    try {
      await apiFetch('/imports/PROFESSORS/commit', {
        method: 'POST',
        body: JSON.stringify({ fileId: checkReport.fileId }),
      });

      setImportModalOpen(false);
      setSelectedFile(null);
      setCheckReport(null);
      setMsg({ type: 'ok', text: 'تم استيراد قائمة الأساتذة والإسناد بنجاح.' });
      loadData();
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'فشل تأكيد الاستيراد.');
    } finally {
      setCommitting(false);
    }
  };

  // Group by subject
  const subjectsMap = new Map<string, ProfessorRow[]>();
  for (const prof of professors) {
    const list = subjectsMap.get(prof.subjectCode) ?? [];
    list.push(prof);
    subjectsMap.set(prof.subjectCode, list);
  }

  const uniqueSubjects = Array.from(subjectsMap.keys()).sort();

  return (
    <div className="space-y-6">
      <PageHeader
        title="الأساتذة والمواد"
        description="إدارة الطاقم التربوي، منسقي المواد، الساعات الشاغرة والإسناد التربوي للموسم الحالي."
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline">
              <Link href="/classes">الأقسام التربوية</Link>
            </Button>
            <Button
              type="button"
              onClick={() => {
                setImportModalOpen(true);
                setSelectedFile(null);
                setCheckReport(null);
                setImportError(null);
              }}
              className="gap-2"
            >
              <Upload className="size-4" aria-hidden="true" />
              استيراد قائمة الأساتذة
            </Button>
          </div>
        }
      />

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
          <button type="button" onClick={() => setMsg(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      <FilterBar
        actions={
          <span className="text-sm text-muted-foreground">
            إجمالي الأساتذة:{' '}
            <strong className="tabular-nums text-foreground">{professors.length}</strong>
          </span>
        }
      >
        <div className="w-56 space-y-1">
          <Label htmlFor="subject-filter" className="text-xs font-medium">
            المادة
          </Label>
          <select
            id="subject-filter"
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">جميع المواد</option>
            {uniqueSubjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="w-48 space-y-1">
          <Label htmlFor="active-filter" className="text-xs font-medium">
            الحالة
          </Label>
          <select
            id="active-filter"
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="ALL">الكل</option>
            <option value="ACTIVE">النشطون فقط</option>
            <option value="INACTIVE">غير النشطين</option>
          </select>
        </div>
      </FilterBar>

      <div aria-live="polite" aria-busy={loading ? 'true' : 'false'}>
        {loading ? (
          <div className="space-y-4 rounded-xl border border-border bg-card p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : uniqueSubjects.length === 0 ? (
          <EmptyState
            title="لا يوجد أساتذة مسجلين في هذا الموسم."
            description="يمكنك استيراد الأساتذة عبر ملف إكسل من منصة الرقمنة."
            action={{ label: 'استيراد الأساتذة', href: '/professors' }}
          />
        ) : (
          <div className="space-y-6">
            {uniqueSubjects.map((subCode) => {
              const profs = subjectsMap.get(subCode) ?? [];
              return (
                <div
                  key={subCode}
                  className="rounded-xl border border-border bg-card overflow-hidden"
                >
                  <div className="bg-muted/60 px-5 py-3 border-b border-border flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="font-display font-bold text-foreground text-base">
                        {subCode}
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-secondary text-secondary-foreground font-semibold tabular-nums">
                        {profs.length} أستاذ
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-border text-sm">
                      <thead className="bg-muted/30 text-muted-foreground text-xs font-medium">
                        <tr>
                          <th className="px-5 py-3 text-start">المنسق</th>
                          <th className="px-5 py-3 text-start">الاسم واللقب</th>
                          <th className="px-5 py-3 text-start">الأقسام المسندة</th>
                          <th className="px-5 py-3 text-start">الساعات الشاغرة</th>
                          <th className="px-5 py-3 text-start">الاتصال</th>
                          <th className="px-5 py-3 text-start">الحالة</th>
                          <th className="px-5 py-3 text-center">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {profs.map((prof) => (
                          <tr key={prof.id} className="hover:bg-muted/40 transition-colors">
                            <td className="px-5 py-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => toggleCoordinator(prof)}
                                className={`text-xs px-2 py-0.5 rounded font-medium transition ${
                                  prof.isCoordinator
                                    ? 'bg-amber-500/10 text-amber-800 border border-amber-500/20'
                                    : 'text-muted-foreground hover:bg-muted'
                                }`}
                              >
                                {prof.isCoordinator ? 'منسق المادة ★' : 'تعيين كمنسق'}
                              </button>
                            </td>
                            <td className="px-5 py-3 font-medium text-foreground whitespace-nowrap">
                              {prof.fullName}
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {prof.classCodes.length === 0 ? (
                                  <span className="text-xs text-muted-foreground">غير مسند</span>
                                ) : (
                                  prof.classCodes.map((code) => (
                                    <span
                                      key={code}
                                      className="text-xs px-2 py-0.5 bg-secondary text-secondary-foreground rounded font-medium"
                                    >
                                      {code}
                                    </span>
                                  ))
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openSlotModal(prof)}
                                className="text-xs text-primary hover:underline font-medium"
                              >
                                {prof.freeSlots && prof.freeSlots.length > 0 ? (
                                  <span className="tabular-nums">
                                    {prof.freeSlots.length} فترات شاغرة
                                  </span>
                                ) : (
                                  'تحديد الساعات الشاغرة'
                                )}
                              </button>
                            </td>
                            <td className="px-5 py-3 whitespace-nowrap text-xs text-muted-foreground">
                              {prof.phone || prof.email ? (
                                <div>
                                  {prof.phone && <div>{prof.phone}</div>}
                                  {prof.email && <div>{prof.email}</div>}
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-5 py-3 whitespace-nowrap">
                              <StatusBadge status={prof.isActive ? 'success' : 'muted'}>
                                {prof.isActive ? 'نشط' : 'غير نشط'}
                              </StatusBadge>
                            </td>
                            <td className="px-5 py-3 whitespace-nowrap text-center">
                              <div className="flex items-center justify-center gap-2">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openAssignModal(prof)}
                                  className="text-xs text-primary hover:text-primary"
                                >
                                  تعديل الإسناد
                                </Button>
                                <span className="text-border">|</span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => toggleActive(prof)}
                                  className={`text-xs ${
                                    prof.isActive
                                      ? 'text-destructive hover:text-destructive'
                                      : 'text-emerald-700 hover:text-emerald-800'
                                  }`}
                                >
                                  {prof.isActive ? 'تعطيل' : 'تفعيل'}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Free Slots Modal */}
      {slotModalProf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-background rounded-2xl max-w-lg w-full p-6 shadow-xl border border-border space-y-4 text-start">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-display text-base font-bold text-foreground">
                الساعات الشاغرة للأستاذ: {slotModalProf.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setSlotModalProf(null)}
                className="text-muted-foreground hover:text-foreground text-xl font-bold"
              >
                ×
              </button>
            </div>

            <p className="text-xs text-muted-foreground">
              حدد الفترات الزمنية الأسبوعية التي يكون فيها الأستاذ متاحاً لمقابلات التوجيه أو
              التنسيق.
            </p>

            <div className="pt-2">
              <SlotGrid value={currentSlots} onChange={setCurrentSlots} />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSlotModalProf(null)}
              >
                إلغاء
              </Button>
              <Button type="button" size="sm" disabled={savingSlots} onClick={saveFreeSlots}>
                {savingSlots ? 'جاري الحفظ…' : 'حفظ التغييرات'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Assignment Modal */}
      {assignModalProf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-background rounded-2xl max-w-md w-full p-6 shadow-xl border border-border space-y-4 text-start">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-display text-base font-bold text-foreground">
                إسناد الأقسام للأستاذ: {assignModalProf.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setAssignModalProf(null)}
                className="text-muted-foreground hover:text-foreground text-xl font-bold"
              >
                ×
              </button>
            </div>

            <p className="text-xs text-muted-foreground">
              المادة: <strong>{assignModalProf.subjectCode}</strong>. اختر الأقسام التي يدرّسها هذا
              الأستاذ.
            </p>

            {assignError && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-xs">
                {assignError}
              </div>
            )}

            <div className="max-h-60 overflow-y-auto space-y-2 border border-border rounded-lg p-3">
              {classesList.map((cls) => {
                const checked = selectedClassIds.includes(cls.id);
                return (
                  <label
                    key={cls.id}
                    className="flex items-center gap-2 p-1.5 hover:bg-muted/50 rounded cursor-pointer text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedClassIds([...selectedClassIds, cls.id]);
                        } else {
                          setSelectedClassIds(selectedClassIds.filter((id) => id !== cls.id));
                        }
                      }}
                      className="rounded border-input text-primary focus:ring-primary size-4"
                    />
                    <span className="font-medium text-foreground">{cls.code}</span>
                    <span className="text-xs text-muted-foreground">({cls.headcount} تلميذ)</span>
                  </label>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAssignModalProf(null)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingAssignments}
                onClick={saveAssignments}
              >
                {savingAssignments ? 'جاري الحفظ…' : 'حفظ الإسناد'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-background rounded-2xl max-w-xl w-full p-6 shadow-xl border border-border space-y-4 text-start">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-display text-base font-bold text-foreground">
                استيراد قائمة الأساتذة والإسناد
              </h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-xl font-bold"
              >
                ×
              </button>
            </div>

            <p className="text-xs text-muted-foreground">
              قم برفع ملف Excel (.xlsx) الخاص بقائمة الأساتذة والإسناد التربوي المستخرج من الرقمنة.
            </p>

            {importError && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-xs">
                {importError}
              </div>
            )}

            {!checkReport ? (
              <div className="space-y-4">
                <div className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-primary transition">
                  <input
                    type="file"
                    accept=".xlsx"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-secondary file:text-secondary-foreground hover:file:bg-secondary/80 cursor-pointer"
                  />
                  {selectedFile && (
                    <p className="text-xs text-muted-foreground mt-2">
                      الملف المختار: {selectedFile.name}
                    </p>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setImportModalOpen(false)}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!selectedFile || uploading}
                    onClick={handleCheckFile}
                  >
                    {uploading ? 'جاري الفحص…' : 'فحص الملف'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-muted/50 p-2.5 rounded-lg border border-border">
                    <div className="text-xs text-muted-foreground">إجمالي الصفوف</div>
                    <div className="text-base font-bold tabular-nums text-foreground">
                      {checkReport.totalRows}
                    </div>
                  </div>
                  <div className="bg-emerald-500/10 p-2.5 rounded-lg border border-emerald-500/20">
                    <div className="text-xs text-emerald-700">صالحة</div>
                    <div className="text-base font-bold tabular-nums text-emerald-800">
                      {checkReport.validRows}
                    </div>
                  </div>
                  <div className="bg-amber-500/10 p-2.5 rounded-lg border border-amber-500/20">
                    <div className="text-xs text-amber-700">ملاحظات</div>
                    <div className="text-base font-bold tabular-nums text-amber-800">
                      {checkReport.issues.length}
                    </div>
                  </div>
                </div>

                {checkReport.issues.length > 0 && (
                  <div className="p-3 bg-muted/60 border border-border rounded-lg text-xs max-h-32 overflow-y-auto space-y-1">
                    <div className="font-semibold text-foreground">ملاحظات الفحص:</div>
                    <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
                      {checkReport.issues.map((i, idx) => (
                        <li key={idx}>
                          صف {i.row}: {i.code} {i.value ? `(${i.value})` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex justify-between items-center pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckReport(null);
                      setSelectedFile(null);
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    ← ملف آخر
                  </button>

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setImportModalOpen(false)}
                    >
                      إلغاء
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!checkReport.canCommit || committing}
                      onClick={handleCommit}
                    >
                      {committing ? 'جاري الحفظ…' : 'تأكيد واستيراد'}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProfessorsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <ProfessorsContent />
    </Suspense>
  );
}
