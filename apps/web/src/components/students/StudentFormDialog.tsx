'use client';

import { useEffect, useRef, useState } from 'react';
import { HeartHandshake, User, Users } from 'lucide-react';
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
  FormModal,
  SegmentedControl,
  ToggleCard,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import { computeAgeYears } from '@/lib/age';
import { apiFetch } from '@/lib/api';
import { getSelectedYearId } from '@/lib/session';

export interface StudentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialData?: StudentDetail | null;
  classes: ClassRow[];
  onSuccess: () => void;
  /** Academic-year label shown in modal subtitle. */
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
  'h-10 w-full rounded-xl border border-input bg-card px-3 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function StudentFormDialog({
  open,
  onOpenChange,
  mode,
  initialData,
  classes,
  onSuccess,
  yearLabel,
}: StudentFormDialogProps) {
  const activeYearName = yearLabel || '2026/2027';

  // Core fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [sex, setSex] = useState<StudentSex>('M');
  const [placeOfBirth, setPlaceOfBirth] = useState('');
  const [classId, setClassId] = useState<number | ''>('');
  const [schoolingSystem, setSchoolingSystem] = useState<SchoolingSystem>('HALF_BOARD');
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
    setSchoolingSystem('HALF_BOARD');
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
  const displayName = `${lastName} ${firstName}`.trim();
  const selectedClass = classes.find((c) => c.id === Number(classId));

  const initials =
    lastName.trim() && firstName.trim()
      ? `${lastName.trim()[0]}.${firstName.trim()[0]}`
      : lastName.trim()
        ? lastName.trim()[0]
        : firstName.trim()
          ? firstName.trim()[0]
          : 'ت.ج';

  const basicTab = (
    <div className="space-y-4 pt-1 pb-2">
      {/* Row 1: Last Name & First Name */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="اللقب" htmlFor="student-lastName" required>
          <Input
            id="student-lastName"
            ref={lastNameRef}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="اللقب"
            className="rounded-xl h-10"
          />
        </FormField>
        <FormField label="الاسم" htmlFor="student-firstName" required>
          <Input
            id="student-firstName"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="الاسم"
            className="rounded-xl h-10"
          />
        </FormField>
      </div>

      {/* Row 2: Birth Date & Place of Birth */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="تاريخ الميلاد"
          htmlFor="student-birthDate"
          required
          trailing={
            age !== null ? (
              <Badge variant="secondary" className="tabular-nums text-[10px]">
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
            className="rounded-xl h-10"
          />
        </FormField>
        <FormField label="مكان الازدياد" htmlFor="student-placeOfBirth">
          <Input
            id="student-placeOfBirth"
            value={placeOfBirth}
            onChange={(e) => setPlaceOfBirth(e.target.value)}
            placeholder="مكان الميلاد / البلدية"
            className="rounded-xl h-10"
          />
        </FormField>
      </div>

      {/* Row 3: Sex & Class */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
        <FormField label="الجنس" required>
          <SegmentedControl
            value={sex}
            onChange={setSex}
            options={SEX_OPTIONS}
            aria-label="الجنس"
            className="h-10 rounded-xl"
          />
        </FormField>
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
      </div>

      {/* Row 4: Schooling System */}
      <FormField label="نظام التمدرس">
        <SegmentedControl
          value={schoolingSystem}
          onChange={setSchoolingSystem}
          options={SYSTEM_OPTIONS}
          aria-label="نظام التمدرس"
          className="h-10 rounded-xl"
        />
      </FormField>

      {/* Row 5: Repeating & Class Leader */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ToggleCard
          label="تلميذ معيد"
          subtext="هل يعيد التلميذ السنة الدراسية؟"
          tone="amber"
          checked={repeating}
          onCheckedChange={setRepeating}
          className="rounded-xl p-3.5"
        />
        <ToggleCard
          label="مسؤول القسم (دال)"
          subtext="تعيين التلميذ كممثل للقسم"
          tone="brand"
          checked={isClassLeader}
          onCheckedChange={setIsClassLeader}
          className="rounded-xl p-3.5"
        />
      </div>

      {repeating && (
        <FormField label="عدد مرات الإعادة" htmlFor="student-repeatCount">
          <Input
            id="student-repeatCount"
            type="number"
            min="0"
            className="w-32 tabular-nums rounded-xl h-10"
            value={repeatCount}
            onChange={(e) => setRepeatCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
          />
        </FormField>
      )}
    </div>
  );

  const familyTab = (
    <div className="space-y-4 pt-1 pb-2">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="اسم الولي الكامل" htmlFor="student-tutorName">
          <Input
            id="student-tutorName"
            value={tutorName}
            onChange={(e) => setTutorName(e.target.value)}
            placeholder="اسم ولقب الولي"
            className="rounded-xl h-10"
          />
        </FormField>
        <FormField label="هاتف الولي" htmlFor="student-tutorPhone">
          <Input
            id="student-tutorPhone"
            type="tel"
            value={tutorPhone}
            onChange={(e) => setTutorPhone(e.target.value)}
            placeholder="06XXXXXXXX"
            className="rounded-xl h-10"
          />
        </FormField>
        <FormField label="مهنة الأب" htmlFor="student-fatherProfession">
          <Input
            id="student-fatherProfession"
            value={fatherProfession}
            onChange={(e) => setFatherProfession(e.target.value)}
            placeholder="مهنة الأب"
            className="rounded-xl h-10"
          />
        </FormField>
        <FormField label="مهنة الأم" htmlFor="student-motherProfession">
          <Input
            id="student-motherProfession"
            value={motherProfession}
            onChange={(e) => setMotherProfession(e.target.value)}
            placeholder="مهنة الأم"
            className="rounded-xl h-10"
          />
        </FormField>
      </div>

      <FormField label="البريد الإلكتروني للولي" htmlFor="student-tutorEmail">
        <Input
          id="student-tutorEmail"
          type="email"
          value={tutorEmail}
          onChange={(e) => setTutorEmail(e.target.value)}
          placeholder="example@domain.dz"
          className="rounded-xl h-10"
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-border/70 pt-4">
        <ToggleCard
          label="يتيم الأب"
          checked={isFatherOrphan}
          onCheckedChange={setIsFatherOrphan}
          className="rounded-xl p-3"
        />
        <ToggleCard
          label="يتيم الأم"
          checked={isMotherOrphan}
          onCheckedChange={setIsMotherOrphan}
          className="rounded-xl p-3"
        />
        <ToggleCard
          label="فئة معوزة"
          checked={isNeedy}
          onCheckedChange={setIsNeedy}
          className="rounded-xl p-3"
        />
      </div>
    </div>
  );

  const healthTab = (
    <div className="space-y-4 pt-1 pb-2">
      <ToggleCard
        label="يعاني من مرض مزمن"
        subtext="هل يعاني التلميذ من أي أمراض مزمنة أو متابعة طبية مستمرة؟"
        tone="amber"
        checked={hasChronicDisease}
        onCheckedChange={setHasChronicDisease}
        className="rounded-xl p-3.5"
      />

      <FormField label="ملاحظات صحية" htmlFor="student-healthNotes">
        <Input
          id="student-healthNotes"
          value={healthNotes}
          onChange={(e) => setHealthNotes(e.target.value)}
          placeholder="تفاصيل الحالة الصحية أو الأمراض"
          className="rounded-xl h-10"
        />
      </FormField>

      <FormField label="احتياجات خاصة / إعاقة" htmlFor="student-specialNeeds">
        <Input
          id="student-specialNeeds"
          value={specialNeeds}
          onChange={(e) => setSpecialNeeds(e.target.value)}
          placeholder="تفاصيل الاحتياجات الخاصة أو التسهيلات المطلوبة"
          className="rounded-xl h-10"
        />
      </FormField>
    </div>
  );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title={mode === 'create' ? 'إضافة تلميذ جديد' : 'تعديل بيانات التلميذ'}
      description={`أدخل بيانات التلميذ لتسجيله في الموسم الدراسي ${activeYearName}`}
      error={errorMsg}
      submitting={submitting}
      onSubmit={handleSubmit}
      showSaveAndNew={mode === 'create'}
      onSaveAndNew={handleSaveAndNew}
      size="lg"
      tabsVariant="underline"
      identity={
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-sky-100 bg-sky-50/40 p-3.5 px-4 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center text-sm border border-blue-200/80 shrink-0 select-none">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-foreground">
                  {displayName || 'اسم التلميذ الجديد…'}
                </span>
                {mode === 'create' ? (
                  <span className="px-2 py-0.5 rounded-full bg-sky-100/90 text-sky-700 text-[10px] font-semibold">
                    جديد
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                    مسجل
                  </span>
                )}
              </div>
              <span className="text-xs text-muted-foreground mt-0.5 block">
                {selectedClass
                  ? `${selectedClass.levelNameAr || ''} ${selectedClass.specialtyNameAr || ''} ${formatClassCodeAr(selectedClass.code)}`
                  : 'لم يتم تحديد القسم بعد'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedClass && (
              <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200/80 text-slate-700 font-mono text-xs font-semibold shadow-2xs">
                {selectedClass.code}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200/80 text-slate-700 text-xs font-medium shadow-2xs">
              {schoolingSystem === 'HALF_BOARD'
                ? 'نصف داخلي'
                : schoolingSystem === 'BOARDING'
                  ? 'داخلي'
                  : 'خارجي'}
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-sky-100/70 border border-sky-200/60 text-sky-800 text-xs font-semibold shadow-2xs">
              {sex === 'M' ? 'ذكر' : 'أنثى'}
            </span>
          </div>
        </div>
      }
      tabs={[
        {
          id: 'basic',
          label: 'المعلومات الأساسية والتدريس',
          icon: <User className="w-4 h-4 text-slate-500" aria-hidden="true" />,
          content: basicTab,
        },
        {
          id: 'family',
          label: 'معلومات الولي والأسرة',
          icon: <Users className="w-4 h-4 text-slate-500" aria-hidden="true" />,
          content: familyTab,
        },
        {
          id: 'health',
          label: 'الحالة الصحية والخاصة',
          icon: <HeartHandshake className="w-4 h-4 text-slate-500" aria-hidden="true" />,
          content: healthTab,
        },
      ]}
    />
  );
}
