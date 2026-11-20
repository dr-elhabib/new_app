'use client';

import { useEffect, useRef, useState } from 'react';
import {
  type ClassRow,
  type SchoolingSystem,
  type StudentDetail,
  type StudentSex,
  formatClassCodeAr,
} from '@oriachad/shared';
import { Badge } from '@/components/ui/badge';
import {
  FormField,
  FormIdentityStrip,
  FormModal,
  FormSection,
  SegmentedControl,
  ToggleCard,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';
import { apiFetch } from '@/lib/api';
import { computeAgeYears } from '@/lib/age';

export interface StudentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialData?: StudentDetail | null;
  classes: ClassRow[];
  onSuccess: () => void;
  /** Academic-year label shown as a badge in the modal header. */
  yearLabel?: string;
}

const SEX_OPTIONS: { value: StudentSex; label: string }[] = [
  { value: 'M', label: 'ذكر' },
  { value: 'F', label: 'أنثى' },
];

const SYSTEM_OPTIONS: { value: SchoolingSystem; label: string }[] = [
  { value: 'EXTERNAL', label: 'خارجي' },
  { value: 'HALF_BOARD', label: 'نصف داخلي' },
  { value: 'BOARDING', label: 'داخلي' },
];

const selectClass =
  'h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function StudentFormDialog({
  open,
  onOpenChange,
  mode,
  initialData,
  classes,
  onSuccess,
  yearLabel,
}: StudentFormDialogProps) {
  // Core fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [sex, setSex] = useState<StudentSex>('M');
  const [placeOfBirth, setPlaceOfBirth] = useState('');
  const [classId, setClassId] = useState<number | ''>('');
  const [schoolingSystem, setSchoolingSystem] = useState<SchoolingSystem>('EXTERNAL');
  const [repeating, setRepeating] = useState(false);
  const [repeatCount, setRepeatCount] = useState(0);
  const [isClassLeader, setIsClassLeader] = useState(false);

  // Family & Guardian fields
  const [tutorName, setTutorName] = useState('');
  const [tutorPhone, setTutorPhone] = useState('');
  const [tutorEmail, setTutorEmail] = useState('');
  const [fatherProfession, setFatherProfession] = useState('');
  const [motherProfession, setMotherProfession] = useState('');
  const [isFatherOrphan, setIsFatherOrphan] = useState(false);
  const [isMotherOrphan, setIsMotherOrphan] = useState(false);
  const [isNeedy, setIsNeedy] = useState(false);

  // Health & Special needs fields
  const [hasChronicDisease, setHasChronicDisease] = useState(false);
  const [healthNotes, setHealthNotes] = useState('');
  const [specialNeeds, setSpecialNeeds] = useState('');

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);

  const resetFields = () => {
    setFirstName('');
    setLastName('');
    setBirthDate('');
    setSex('M');
    setPlaceOfBirth('');
    setClassId(classes[0]?.id || '');
    setSchoolingSystem('EXTERNAL');
    setRepeating(false);
    setRepeatCount(0);
    setIsClassLeader(false);
    setTutorName('');
    setTutorPhone('');
    setTutorEmail('');
    setFatherProfession('');
    setMotherProfession('');
    setIsFatherOrphan(false);
    setIsMotherOrphan(false);
    setIsNeedy(false);
    setHasChronicDisease(false);
    setHealthNotes('');
    setSpecialNeeds('');
  };

  // Populate or reset form when dialog opens
  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);

    if (mode === 'edit' && initialData) {
      let fn = initialData.firstName || '';
      let ln = initialData.lastName || '';
      if (!fn && !ln && initialData.fullName) {
        const parts = initialData.fullName.trim().split(/\s+/);
        if (parts.length > 1) {
          ln = parts[0] || '';
          fn = parts.slice(1).join(' ') || '';
        } else {
          ln = parts[0] || '';
        }
      }
      setFirstName(fn);
      setLastName(ln);
      setBirthDate(initialData.birthDate || '');
      setSex(initialData.sex || 'M');
      setPlaceOfBirth(initialData.placeOfBirth || '');
      setClassId(initialData.classId || '');
      setSchoolingSystem(initialData.schoolingSystem || 'EXTERNAL');
      setRepeating(Boolean(initialData.repeating));
      setRepeatCount(initialData.repeatCount || 0);
      setIsClassLeader(Boolean(initialData.isClassLeader));

      setTutorName(initialData.tutorName || '');
      setTutorPhone(initialData.tutorPhone || '');
      setTutorEmail(initialData.tutorEmail || '');
      setFatherProfession(initialData.fatherProfession || '');
      setMotherProfession(initialData.motherProfession || '');
      setIsFatherOrphan(Boolean(initialData.isFatherOrphan));
      setIsMotherOrphan(Boolean(initialData.isMotherOrphan));
      setIsNeedy(Boolean(initialData.isNeedy));

      setHasChronicDisease(Boolean(initialData.hasChronicDisease));
      setHealthNotes(initialData.healthNotes || '');
      setSpecialNeeds(initialData.specialNeeds || '');
    } else {
      resetFields();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, initialData, classes]);

  /** Validate fields; returns the payload or null (and sets errorMsg) when invalid. */
  const buildPayload = () => {
    setErrorMsg(null);
    if (!lastName.trim()) {
      setErrorMsg('اللقب مطلوب');
      return null;
    }
    if (!firstName.trim()) {
      setErrorMsg('الاسم مطلوب');
      return null;
    }
    const computedFullName = `${lastName.trim()} ${firstName.trim()}`.trim();
    if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      setErrorMsg('تاريخ الميلاد بصيغة YYYY-MM-DD مطلوب');
      return null;
    }
    if (!classId) {
      setErrorMsg('يرجى اختيار القسم');
      return null;
    }
    return {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      fullName: computedFullName,
      birthDate,
      sex,
      placeOfBirth: placeOfBirth.trim() || undefined,
      classId: Number(classId),
      schoolingSystem,
      repeating,
      repeatCount: Number(repeatCount) || 0,
      isClassLeader,
      tutorName: tutorName.trim() || undefined,
      tutorPhone: tutorPhone.trim() || undefined,
      tutorEmail: tutorEmail.trim() || undefined,
      fatherProfession: fatherProfession.trim() || undefined,
      motherProfession: motherProfession.trim() || undefined,
      isFatherOrphan,
      isMotherOrphan,
      isNeedy,
      hasChronicDisease,
      healthNotes: healthNotes.trim() || undefined,
      specialNeeds: specialNeeds.trim() || undefined,
    };
  };

  const persist = async (payload: NonNullable<ReturnType<typeof buildPayload>>) => {
    if (mode === 'create') {
      await apiFetch('/students', { method: 'POST', body: JSON.stringify(payload) });
    } else if (initialData?.id) {
      await apiFetch(`/students/${initialData.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildPayload();
    if (!payload) return;
    setSubmitting(true);
    try {
      await persist(payload);
      onSuccess();
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ التلميذ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAndNew = async () => {
    const payload = buildPayload();
    if (!payload) return;
    setSubmitting(true);
    try {
      await persist(payload);
      onSuccess();
      toast({ title: 'تم حفظ التلميذ', variant: 'success' });
      resetFields();
      setErrorMsg(null);
      setTimeout(() => lastNameRef.current?.focus(), 0);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ التلميذ');
    } finally {
      setSubmitting(false);
    }
  };

  const age = computeAgeYears(birthDate);

  const civilSection = (
    <FormSection title="المعلومات المدنية">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField label="اللقب" htmlFor="student-lastName" required>
          <Input
            id="student-lastName"
            ref={lastNameRef}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="اللقب"
          />
        </FormField>
        <FormField label="الاسم" htmlFor="student-firstName" required>
          <Input
            id="student-firstName"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="الاسم"
          />
        </FormField>

        <FormField label="الجنس" required>
          <SegmentedControl
            value={sex}
            onChange={setSex}
            options={SEX_OPTIONS}
            aria-label="الجنس"
          />
        </FormField>
        <FormField
          label="تاريخ الميلاد"
          htmlFor="student-birthDate"
          required
          trailing={
            age !== null ? (
              <Badge variant="secondary" className="tabular-nums">
                {age} سنة
              </Badge>
            ) : undefined
          }
        >
          <Input
            id="student-birthDate"
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
          />
        </FormField>

        <FormField label="مكان الازدياد" htmlFor="student-placeOfBirth" className="sm:col-span-2 lg:col-span-1">
          <Input
            id="student-placeOfBirth"
            value={placeOfBirth}
            onChange={(e) => setPlaceOfBirth(e.target.value)}
            placeholder="مكان الميلاد / البلدية"
          />
        </FormField>
      </div>
    </FormSection>
  );

  const schoolingSection = (
    <FormSection title="بيانات التمدرس">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="القسم" htmlFor="student-classId" required>
          <select
            id="student-classId"
            value={classId}
            onChange={(e) => setClassId(Number(e.target.value) || '')}
            className={selectClass}
          >
            <option value="">-- اختر القسم --</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {formatClassCodeAr(cls.code)} ({cls.code})
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="نظام التمدرس" className="sm:col-span-2">
          <SegmentedControl
            value={schoolingSystem}
            onChange={setSchoolingSystem}
            options={SYSTEM_OPTIONS}
            aria-label="نظام التمدرس"
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ToggleCard
          label="تلميذ معيد"
          tone="amber"
          checked={repeating}
          onCheckedChange={setRepeating}
        />
        <ToggleCard
          label="مسؤول القسم (دال)"
          tone="brand"
          checked={isClassLeader}
          onCheckedChange={setIsClassLeader}
        />
      </div>
      {repeating && (
        <FormField label="عدد مرات الإعادة" htmlFor="student-repeatCount">
          <Input
            id="student-repeatCount"
            type="number"
            min="0"
            className="w-28 tabular-nums"
            value={repeatCount}
            onChange={(e) => setRepeatCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
          />
        </FormField>
      )}
    </FormSection>
  );

  const familySection = (
    <FormSection title="معلومات الولي والأسرة">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <FormField label="اسم الولي الكامل" htmlFor="student-tutorName">
          <Input
            id="student-tutorName"
            value={tutorName}
            onChange={(e) => setTutorName(e.target.value)}
            placeholder="اسم ولقب الولي"
          />
        </FormField>
        <FormField label="هاتف الولي" htmlFor="student-tutorPhone">
          <Input
            id="student-tutorPhone"
            type="tel"
            value={tutorPhone}
            onChange={(e) => setTutorPhone(e.target.value)}
            placeholder="06XXXXXXXX"
          />
        </FormField>
        <FormField label="مهنة الأب" htmlFor="student-fatherProfession">
          <Input
            id="student-fatherProfession"
            value={fatherProfession}
            onChange={(e) => setFatherProfession(e.target.value)}
            placeholder="مهنة الأب"
          />
        </FormField>
        <FormField label="مهنة الأم" htmlFor="student-motherProfession">
          <Input
            id="student-motherProfession"
            value={motherProfession}
            onChange={(e) => setMotherProfession(e.target.value)}
            placeholder="مهنة الأم"
          />
        </FormField>
        <FormField label="البريد الإلكتروني للولي" htmlFor="student-tutorEmail" className="sm:col-span-2 lg:col-span-3">
          <Input
            id="student-tutorEmail"
            type="email"
            value={tutorEmail}
            onChange={(e) => setTutorEmail(e.target.value)}
            placeholder="example@domain.dz"
          />
        </FormField>
      </div>
      <div className="flex flex-wrap items-center gap-6 border-t border-border/50 pt-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isFatherOrphan}
            onChange={(e) => setIsFatherOrphan(e.target.checked)}
            className="h-4 w-4 rounded border-input"
          />
          يتيم الأب
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isMotherOrphan}
            onChange={(e) => setIsMotherOrphan(e.target.checked)}
            className="h-4 w-4 rounded border-input"
          />
          يتيم الأم
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isNeedy}
            onChange={(e) => setIsNeedy(e.target.checked)}
            className="h-4 w-4 rounded border-input"
          />
          فئة معوزة
        </label>
      </div>
    </FormSection>
  );

  const healthSection = (
    <FormSection title="الحالة الصحية والخاصة">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={hasChronicDisease}
          onChange={(e) => setHasChronicDisease(e.target.checked)}
          className="h-4 w-4 rounded border-input"
        />
        يعاني من مرض مزمن
      </label>
      <FormField label="ملاحظات صحية" htmlFor="student-healthNotes">
        <Input
          id="student-healthNotes"
          value={healthNotes}
          onChange={(e) => setHealthNotes(e.target.value)}
          placeholder="تفاصيل الحالة الصحية أو الأمراض"
        />
      </FormField>
      <FormField label="احتياجات خاصة / إعاقة" htmlFor="student-specialNeeds">
        <Input
          id="student-specialNeeds"
          value={specialNeeds}
          onChange={(e) => setSpecialNeeds(e.target.value)}
          placeholder="تفاصيل الاحتياجات الخاصة"
        />
      </FormField>
    </FormSection>
  );

  const displayName = `${lastName} ${firstName}`.trim();

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={mode === 'create' ? 'إضافة تلميذ جديد' : 'تعديل بيانات التلميذ'}
      yearLabel={yearLabel}
      error={errorMsg}
      submitting={submitting}
      onSubmit={handleSubmit}
      showSaveAndNew={mode === 'create'}
      onSaveAndNew={handleSaveAndNew}
      size="xl"
      identity={
        <FormIdentityStrip
          name={displayName}
          placeholder="اسم التلميذ الجديد…"
          badges={
            mode === 'create' ? <Badge variant="secondary">جديد</Badge> : null
          }
        />
      }
    >
      <div className="space-y-6">
        {civilSection}
        {schoolingSection}
        {familySection}
        {healthSection}
      </div>
    </FormModal>
  );
}
