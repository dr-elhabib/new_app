'use client';

import React, { useEffect, useState } from 'react';
import { formatClassCodeAr } from '@oriachad/shared';
import {
  type Many2OneOption,
  OdooInput,
  OdooMany2One,
  OdooTextarea,
} from '@/components/odoo/inputs';
import { OdooGroup } from '@/components/odoo/layout';
import { diagnosesService } from '@/services/diagnoses.service';
import { followUpsService } from '@/services/follow-ups.service';
import { groupsService } from '@/services/groups.service';
import { studentsService } from '@/services/students.service';

const searchStudents = async (q: string): Promise<Many2OneOption[]> =>
  (await studentsService.list({ q, limit: 20 })).items.map((s) => ({
    id: String(s.id),
    label: s.classCode ? `${s.fullName} · ${formatClassCodeAr(s.classCode)}` : s.fullName,
  }));

const searchGroups = async (q: string): Promise<Many2OneOption[]> =>
  (await groupsService.list({ q, limit: 20 })).items.map((g) => ({
    id: String(g.id),
    label: `${g.nameAr} (${g.membersCount} عضو)`,
  }));

const searchDiagnoses = async (q: string): Promise<Many2OneOption[]> =>
  (await diagnosesService.list({ q })).map((d) => ({
    id: String(d.id),
    label: `${d.categoryAr} — ${d.titleAr}`,
  }));

export interface FollowUpCreateModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (createdId: number) => void;
  onError?: (msg: string) => void;
}

export function FollowUpCreateModal({
  open,
  onClose,
  onSuccess,
  onError,
}: FollowUpCreateModalProps) {
  const [creating, setCreating] = useState(false);
  const [newKind, setNewKind] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');
  const [newDescription, setNewDescription] = useState('');
  const [newResourceUrl, setNewResourceUrl] = useState('');
  const [newStudentId, setNewStudentId] = useState<string | null>(null);
  const [newStudentLabel, setNewStudentLabel] = useState('');
  const [newGroupId, setNewGroupId] = useState<string | null>(null);
  const [newGroupLabel, setNewGroupLabel] = useState('');
  const [newDiagnosisId, setNewDiagnosisId] = useState<string | null>(null);
  const [newDiagnosisLabel, setNewDiagnosisLabel] = useState('');

  useEffect(() => {
    if (!open) return;
    setNewKind('INDIVIDUAL');
    setNewStudentId(null);
    setNewStudentLabel('');
    setNewGroupId(null);
    setNewGroupLabel('');
    setNewDiagnosisId(null);
    setNewDiagnosisLabel('');
    setNewDescription('');
    setNewResourceUrl('');
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newKind === 'INDIVIDUAL' && !newStudentId) {
      onError?.('اختر التلميذ أولاً.');
      return;
    }
    if (newKind === 'GROUP' && !newGroupId) {
      onError?.('اختر المجموعة أولاً.');
      return;
    }

    setCreating(true);
    try {
      const created = await followUpsService.create({
        kind: newKind,
        studentId: newKind === 'INDIVIDUAL' ? Number(newStudentId) : undefined,
        groupId: newKind === 'GROUP' ? Number(newGroupId) : undefined,
        diagnosisId: newDiagnosisId ? Number(newDiagnosisId) : undefined,
        description: newDescription.trim() || undefined,
        resourceUrl: newResourceUrl.trim() || undefined,
      });
      onSuccess(created.id);
      onClose();
    } catch (err: unknown) {
      onError?.(err instanceof Error ? err.message : 'فشل إنشاء المتابعة.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden text-start">
        <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg font-bold text-foreground">فتح متابعة جديدة</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              أنشئ حالة متابعة لتلميذ أو مجموعة وسجّل المقابلات المرتبطة بها.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-lg px-2 py-1 rounded-md hover:bg-muted transition-colors cursor-pointer"
            title="إغلاق"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
            {/* Kind toggle */}
            <OdooGroup title="نوع المتابعة" colSpan={1}>
              <div className="flex gap-2">
                {(['INDIVIDUAL', 'GROUP'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setNewKind(k);
                      setNewStudentId(null);
                      setNewStudentLabel('');
                      setNewGroupId(null);
                      setNewGroupLabel('');
                    }}
                    className={`flex-1 rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      newKind === k
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-input bg-card text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {k === 'INDIVIDUAL' ? 'فردية (تلميذ)' : 'جماعية (مجموعة)'}
                  </button>
                ))}
              </div>
            </OdooGroup>

            {/* Student or Group picker */}
            {newKind === 'INDIVIDUAL' ? (
              <OdooGroup title="التلميذ المعني" colSpan={1}>
                <OdooMany2One
                  value={newStudentId}
                  onChange={(id) => {
                    setNewStudentId(id);
                    if (!id) setNewStudentLabel('');
                  }}
                  search={searchStudents}
                  placeholder="ابحث بالاسم..."
                  initialLabel={newStudentLabel}
                />
              </OdooGroup>
            ) : (
              <OdooGroup title="المجموعة المعنية" colSpan={1}>
                <OdooMany2One
                  value={newGroupId}
                  onChange={(id) => {
                    setNewGroupId(id);
                    if (!id) setNewGroupLabel('');
                  }}
                  search={searchGroups}
                  placeholder="ابحث عن مجموعة..."
                  initialLabel={newGroupLabel}
                />
              </OdooGroup>
            )}

            {/* Diagnosis selector */}
            <OdooGroup title="التشخيص (اختياري)" colSpan={1}>
              <OdooMany2One
                value={newDiagnosisId}
                onChange={(id) => {
                  setNewDiagnosisId(id);
                  if (!id) setNewDiagnosisLabel('');
                }}
                search={searchDiagnoses}
                placeholder="ابحث عن تشخيص..."
                initialLabel={newDiagnosisLabel}
              />
            </OdooGroup>

            {/* Details */}
            <OdooGroup title="تفاصيل المتابعة" colSpan={1}>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">الوصف (اختياري)</label>
                  <OdooTextarea
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="وصف تفصيلي للحالة..."
                    rows={3}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">رابط مرجعي (اختياري)</label>
                  <OdooInput
                    type="url"
                    value={newResourceUrl}
                    onChange={(e) => setNewResourceUrl(e.target.value)}
                    onClear={() => setNewResourceUrl('')}
                    placeholder="https://..."
                  />
                </div>
              </div>
            </OdooGroup>
          </div>

          <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-card px-4 text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {creating ? 'جاري الحفظ…' : 'فتح المتابعة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
