'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, GraduationCap, Loader2, Mail, Phone, Plus, User, X } from 'lucide-react';
import { type ClassRow, type ProfessorRow, type SchoolType, formatClassCodeAr } from '@oriachad/shared';
import { Badge } from '@/components/ui/badge';
import {
  FormField,
  FormModal,
  ToggleCard,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import { apiFetch } from '@/lib/api';
import { useSubjects } from '@/lib/curriculum-data';

export interface ProfessorFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: 'create' | 'edit';
  initialData?: ProfessorRow | null;
  classesList?: ClassRow[];
  onSuccess: () => void;
  yearLabel?: string;
  establishmentType?: SchoolType | null;
}

const selectClass =
  'h-10 w-full rounded-xl border border-input bg-card px-3 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function ProfessorFormDialog({
  open,
  onOpenChange,
  mode: initialMode,
  initialData,
  classesList = [],
  onSuccess,
  yearLabel,
  establishmentType,
}: ProfessorFormDialogProps) {
  const activeYearName = yearLabel || '2026/2027';
  const mode = initialMode ?? (initialData ? 'edit' : 'create');

  // Load subjects from database filtered by establishment schoolType
  const { subjects: dbSubjects, loading: subjectsLoading } = useSubjects({
    schoolType: establishmentType,
  });

  const safeSubjects = useMemo(() => {
    return Array.isArray(dbSubjects) ? dbSubjects : [];
  }, [dbSubjects]);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isCoordinator, setIsCoordinator] = useState(false);
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fullNameRef = useRef<HTMLInputElement>(null);

  // Sync state on open or initialData change
  useEffect(() => {
    if (!open) return;
    if (initialData && mode === 'edit') {
      setFullName(initialData.fullName || '');
      setSubjectCode(initialData.subjectCode || (safeSubjects[0]?.code ?? 'MATH'));
      setPhone(initialData.phone || '');
      setEmail(initialData.email || '');
      setIsActive(initialData.isActive ?? true);
      setIsCoordinator(initialData.isCoordinator ?? false);

      // Find matching class IDs from classCodes
      const matched = classesList
        .filter((c) => initialData.classCodes?.includes(c.code))
        .map((c) => c.id);
      setSelectedClassIds(matched);
    } else {
      setFullName('');
      if (safeSubjects.length > 0 && !subjectCode) {
        setSubjectCode(safeSubjects[0]?.code || '');
      }
      setPhone('');
      setEmail('');
      setIsActive(true);
      setIsCoordinator(false);
      setSelectedClassIds([]);
    }
    setErrorMsg(null);
  }, [open, initialData, mode, classesList, safeSubjects]);

  // Set default subjectCode when subjects load if empty
  useEffect(() => {
    if (safeSubjects.length > 0 && !subjectCode) {
      setSubjectCode(safeSubjects[0]?.code || '');
    }
  }, [safeSubjects, subjectCode]);

  // Dynamic preview name & initials
  const previewName = fullName.trim() || (mode === 'create' ? 'أستاذ جديد' : 'بيانات الأستاذ');
  const previewInitials = useMemo(() => {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return `${parts[0][0]}.${parts[1][0]}`;
    }
    if (parts.length === 1 && parts[0]) {
      return parts[0].slice(0, 2);
    }
    return 'أ.ج';
  }, [fullName]);

  // Selected subject name from DB
  const subjectName = useMemo(() => {
    return safeSubjects.find((s) => s.code === subjectCode)?.nameAr || subjectCode;
  }, [safeSubjects, subjectCode]);

  const toggleClassAssignment = (classId: number) => {
    setSelectedClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId],
    );
  };

  const persist = async () => {
    const trimmedName = fullName.trim();
    if (!trimmedName) {
      throw new Error('يرجى إدخال اسم ولقب الأستاذ');
    }

    if (mode === 'create') {
      await apiFetch('/professors', {
        method: 'POST',
        body: JSON.stringify({
          fullName: trimmedName,
          subjectCode,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          isActive,
          isCoordinator,
          classIds: selectedClassIds,
        }),
      });
    } else if (initialData?.id) {
      // 1. Update professor base & year details
      await apiFetch(`/professors/${initialData.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: trimmedName,
          phone: phone.trim() || null,
          email: email.trim() || null,
          isActive,
          isCoordinator,
        }),
      });

      // 2. Update assignments
      await apiFetch(`/professors/${initialData.id}/assignments`, {
        method: 'PUT',
        body: JSON.stringify({
          classIds: selectedClassIds,
        }),
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await persist();
      toast({
        title: mode === 'create' ? 'تمت إضافة الأستاذ بنجاح' : 'تم تحديث بيانات الأستاذ',
        description: `${fullName.trim()} (${subjectName})`,
        variant: 'success',
      });
      onSuccess();
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل حفظ بيانات الأستاذ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAndNew = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await persist();
      toast({
        title: 'تمت إضافة الأستاذ',
        description: `${fullName.trim()} (${subjectName})`,
        variant: 'success',
      });
      onSuccess();

      // Reset fields while preserving subject and general settings for fast entry
      setFullName('');
      setPhone('');
      setEmail('');
      setSelectedClassIds([]);
      setTimeout(() => fullNameRef.current?.focus(), 0);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل إضافة الأستاذ');
    } finally {
      setSubmitting(false);
    }
  };

  // Live identity banner matching StudentFormDialog
  const identityHeader = (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-linear-to-b from-slate-50/80 to-white p-4 shadow-xs dark:border-slate-800 dark:from-slate-900/60 dark:to-card">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white shadow-xs ring-2 ring-white dark:bg-primary dark:text-primary-foreground dark:ring-slate-800">
        {previewInitials}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
            {previewName}
          </h3>
          <Badge variant="outline" className="text-[10px] font-semibold text-slate-500">
            {mode === 'create' ? 'جديد' : 'تعديل'}
          </Badge>
          {isCoordinator && (
            <Badge variant="secondary" className="text-[10px] font-semibold bg-amber-50 text-amber-800 border-amber-200">
              منسق المادة
            </Badge>
          )}
        </div>
        <p className="truncate text-xs text-muted-foreground mt-0.5">
          {subjectName} ({subjectCode})
        </p>
      </div>
      <div className="hidden sm:flex items-center gap-1.5 flex-wrap justify-end">
        <Badge
          variant="outline"
          className={
            isActive
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold'
              : 'border-slate-300 bg-slate-100 text-slate-600 text-xs'
          }
        >
          {isActive ? 'أستاذ نشط' : 'غير نشط'}
        </Badge>
        <Badge variant="secondary" className="text-xs tabular-nums">
          {selectedClassIds.length} أقسام مسندة
        </Badge>
      </div>
    </div>
  );

  // Notebook Tab 1: Core info & Teaching
  const teachingTab = (
    <div className="space-y-4 pt-1 pb-2">
      {/* Row 1: Full Name & Subject */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="الاسم واللقب" htmlFor="prof-fullName" required>
          <Input
            id="prof-fullName"
            ref={fullNameRef}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="مثال: أحمد مراد"
            className="rounded-xl h-10 font-medium"
            autoFocus
          />
        </FormField>

        <FormField label="المادة المدرسة" htmlFor="prof-subject" required>
          {subjectsLoading && dbSubjects.length === 0 ? (
            <div className="flex h-10 items-center gap-2 px-3 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>جاري تحميل المواد…</span>
            </div>
          ) : (
            <select
              id="prof-subject"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              className={selectClass}
              disabled={mode === 'edit'}
            >
              {safeSubjects.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.nameAr} ({s.code})
                </option>
              ))}
            </select>
          )}
        </FormField>
      </div>

      {/* Row 2: Assigned Classes Pills Selector */}
      <FormField
        label="إسناد الأقسام التربوية"
        helper="انقر على أي قسم لإسناده أو إلغاء إسناده لهذا الأستاذ"
      >
        {classesList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground text-center">
            لا توجد أقسام مسجلة لهذا الموسم حتى الآن.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/40">
            {classesList.map((cls) => {
              const selected = selectedClassIds.includes(cls.id);
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => toggleClassAssignment(cls.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs dark:bg-primary dark:text-primary-foreground dark:border-primary'
                      : 'bg-white text-slate-700 border-slate-300/80 hover:bg-slate-100 dark:bg-card dark:text-slate-300 dark:border-slate-700'
                  }`}
                  aria-pressed={selected}
                >
                  {selected ? (
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  ) : (
                    <Plus className="h-3 w-3 text-muted-foreground" />
                  )}
                  <span>{formatClassCodeAr(cls.code)}</span>
                  <span className="opacity-70 font-mono text-[10px]">({cls.code})</span>
                </button>
              );
            })}
          </div>
        )}
      </FormField>

      {/* Row 3: Toggles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
        <ToggleCard
          label="منسق المادة"
          subtext="تعيين الأستاذ كمنسق رئيسي للمادة في المؤسسة"
          tone="amber"
          checked={isCoordinator}
          onCheckedChange={setIsCoordinator}
          className="rounded-xl p-3.5"
        />
        <ToggleCard
          label="أستاذ نشط"
          subtext="يمارس التدريس ومتاح للإسناد والأنشطة خلال هذا الموسم"
          tone="brand"
          checked={isActive}
          onCheckedChange={setIsActive}
          className="rounded-xl p-3.5"
        />
      </div>
    </div>
  );

  // Notebook Tab 2: Contact Info
  const contactTab = (
    <div className="space-y-4 pt-1 pb-2">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="رقم الهاتف" htmlFor="prof-phone">
          <Input
            id="prof-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="06XXXXXXXX"
            className="rounded-xl h-10 font-mono text-sm"
          />
        </FormField>

        <FormField label="البريد الإلكتروني" htmlFor="prof-email">
          <Input
            id="prof-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="prof@domain.dz"
            className="rounded-xl h-10 text-sm"
          />
        </FormField>
      </div>

      <div className="rounded-xl border border-slate-200/70 bg-slate-50/50 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
        تُستخدم معلومات الاتصال للتواصل الإداري وتنظيم المقابلات واستدعاءات فترات الراحة وجلسات التوجيه المدرسي.
      </div>
    </div>
  );

  const notebookTabs = [
    {
      id: 'teaching',
      label: 'المعلومات الأساسية والتدريس',
      icon: <GraduationCap className="h-4 w-4" />,
      content: teachingTab,
    },
    {
      id: 'contact',
      label: 'معلومات الاتصال',
      icon: <Phone className="h-4 w-4" />,
      content: contactTab,
    },
  ];

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={mode === 'create' ? 'إضافة أستاذ جديد' : 'تعديل بيانات الأستاذ'}
      description={`إدارة بطاقة الأستاذ وتدريس المواد للموسم ${activeYearName}`}
      identity={identityHeader}
      tabs={notebookTabs}
      tabsVariant="underline"
      onSubmit={handleSubmit}
      onSaveAndNew={mode === 'create' ? handleSaveAndNew : undefined}
      showSaveAndNew={mode === 'create'}
      submitLabel={mode === 'create' ? 'حفظ الأستاذ' : 'حفظ التعديلات'}
      submitting={submitting}
      error={errorMsg}
      size="lg"
      yearLabel={activeYearName}
    />
  );
}
