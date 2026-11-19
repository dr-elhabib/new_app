'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import {
  type ClassRow,
  type SchoolingSystem,
  type StudentDetail,
  type StudentSex,
  formatClassCodeAr,
} from '@oriachad/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch } from '@/lib/api';

export interface StudentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  initialData?: StudentDetail | null;
  classes: ClassRow[];
  onSuccess: () => void;
}

export function StudentFormDialog({
  open,
  onOpenChange,
  mode,
  initialData,
  classes,
  onSuccess,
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
  const [familyOpen, setFamilyOpen] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

      if (
        initialData.tutorName ||
        initialData.tutorPhone ||
        initialData.fatherProfession ||
        initialData.isFatherOrphan ||
        initialData.isMotherOrphan ||
        initialData.isNeedy
      ) {
        setFamilyOpen(true);
      }
      if (initialData.hasChronicDisease || initialData.healthNotes || initialData.specialNeeds) {
        setHealthOpen(true);
      }
    } else {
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
      setFamilyOpen(false);
      setHealthOpen(false);
    }
  }, [open, mode, initialData, classes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!lastName.trim()) {
      setErrorMsg('اللقب مطلوب');
      return;
    }
    if (!firstName.trim()) {
      setErrorMsg('الاسم مطلوب');
      return;
    }
    const computedFullName = `${lastName.trim()} ${firstName.trim()}`.trim();
    if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      setErrorMsg('تاريخ الميلاد بصيغة YYYY-MM-DD مطلوب');
      return;
    }
    if (!classId) {
      setErrorMsg('يرجى اختيار القسم');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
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

      if (mode === 'create') {
        await apiFetch('/students', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else if (initialData?.id) {
        await apiFetch(`/students/${initialData.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }

      onSuccess();
      onOpenChange(false);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('حدث خطأ أثناء حفظ التلميذ');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {mode === 'create' ? 'إضافة تلميذ جديد' : 'تعديل بيانات التلميذ'}
          </DialogTitle>
          <DialogDescription>
            {mode === 'create'
              ? 'أدخل بيانات التلميذ للتسجيل اليدوي في السنة الحالية.'
              : 'تعديل بيانات التلميذ والبيانات العائلية والصحية.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
          {errorMsg && (
            <div className="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium">
              {errorMsg}
            </div>
          )}

          {/* Core Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="student-lastName">
                اللقب <span className="text-destructive">*</span>
              </Label>
              <Input
                id="student-lastName"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="اللقب"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="student-firstName">
                الاسم <span className="text-destructive">*</span>
              </Label>
              <Input
                id="student-firstName"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="الاسم"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="student-sex">
                الجنس <span className="text-destructive">*</span>
              </Label>
              <select
                id="student-sex"
                value={sex}
                onChange={(e) => setSex(e.target.value as StudentSex)}
                className="h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="M">ذكر</option>
                <option value="F">أنثى</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="student-birthDate">
                تاريخ الميلاد <span className="text-destructive">*</span>
              </Label>
              <Input
                id="student-birthDate"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="student-placeOfBirth">مكان الازدياد</Label>
              <Input
                id="student-placeOfBirth"
                value={placeOfBirth}
                onChange={(e) => setPlaceOfBirth(e.target.value)}
                placeholder="مكان الميلاد / البلدية"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="student-classId">
                القسم <span className="text-destructive">*</span>
              </Label>
              <select
                id="student-classId"
                value={classId}
                onChange={(e) => setClassId(Number(e.target.value) || '')}
                className="h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                required
              >
                <option value="">-- اختر القسم --</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {formatClassCodeAr(cls.code)} ({cls.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="student-schoolingSystem">نظام التمدرس</Label>
              <select
                id="student-schoolingSystem"
                value={schoolingSystem}
                onChange={(e) => setSchoolingSystem(e.target.value as SchoolingSystem)}
                className="h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="EXTERNAL">خارجي (Externe)</option>
                <option value="HALF_BOARD">نصف داخلي (Demi-pensionnaire)</option>
                <option value="BOARDING">داخلي (Interne)</option>
              </select>
            </div>
          </div>

          {/* Enrollment Flags */}
          <div className="flex flex-wrap items-center gap-6 py-2 border-y border-border/50">
            <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
              <input
                type="checkbox"
                checked={repeating}
                onChange={(e) => setRepeating(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              تلميذ معيد
            </label>

            {repeating && (
              <div className="flex items-center gap-2">
                <Label htmlFor="student-repeatCount" className="text-xs">
                  عدد مرات الإعادة:
                </Label>
                <Input
                  id="student-repeatCount"
                  type="number"
                  min="0"
                  value={repeatCount}
                  onChange={(e) => setRepeatCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-20 h-8 text-center"
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                id="student-isClassLeader"
                type="checkbox"
                checked={isClassLeader}
                onChange={(e) => setIsClassLeader(e.target.checked)}
                className="h-4 w-4 rounded border-input cursor-pointer"
              />
              <Label htmlFor="student-isClassLeader" className="cursor-pointer">
                مسؤول القسم (دال)
              </Label>
            </div>
          </div>

          {/* Collapsible: Family & Guardian */}
          <div className="border rounded-md border-border">
            <button
              type="button"
              onClick={() => setFamilyOpen((prev) => !prev)}
              className="w-full flex items-center justify-between p-3 text-start font-medium text-sm bg-muted/30 hover:bg-muted/50 transition-colors"
            >
              <span>معلومات الولي والأسرة</span>
              {familyOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {familyOpen && (
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="student-tutorName">اسم الولي الكامل</Label>
                    <Input
                      id="student-tutorName"
                      value={tutorName}
                      onChange={(e) => setTutorName(e.target.value)}
                      placeholder="اسم ولقب الولي"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="student-tutorPhone">هاتف الولي</Label>
                    <Input
                      id="student-tutorPhone"
                      type="tel"
                      value={tutorPhone}
                      onChange={(e) => setTutorPhone(e.target.value)}
                      placeholder="06XXXXXXXX"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="student-fatherProfession">مهنة الأب</Label>
                    <Input
                      id="student-fatherProfession"
                      value={fatherProfession}
                      onChange={(e) => setFatherProfession(e.target.value)}
                      placeholder="مهنة الأب"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="student-motherProfession">مهنة الأم</Label>
                    <Input
                      id="student-motherProfession"
                      value={motherProfession}
                      onChange={(e) => setMotherProfession(e.target.value)}
                      placeholder="مهنة الأم"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="student-tutorEmail">البريد الإلكتروني للولي</Label>
                    <Input
                      id="student-tutorEmail"
                      type="email"
                      value={tutorEmail}
                      onChange={(e) => setTutorEmail(e.target.value)}
                      placeholder="example@domain.dz"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-border/50">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={isFatherOrphan}
                      onChange={(e) => setIsFatherOrphan(e.target.checked)}
                      className="h-4 w-4 rounded border-input"
                    />
                    يتيم الأب
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={isMotherOrphan}
                      onChange={(e) => setIsMotherOrphan(e.target.checked)}
                      className="h-4 w-4 rounded border-input"
                    />
                    يتيم الأم
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={isNeedy}
                      onChange={(e) => setIsNeedy(e.target.checked)}
                      className="h-4 w-4 rounded border-input"
                    />
                    فئة معوزة
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Collapsible: Health & Special Needs */}
          <div className="border rounded-md border-border">
            <button
              type="button"
              onClick={() => setHealthOpen((prev) => !prev)}
              className="w-full flex items-center justify-between p-3 text-start font-medium text-sm bg-muted/30 hover:bg-muted/50 transition-colors"
            >
              <span>الحالة الصحية والخاصة</span>
              {healthOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {healthOpen && (
              <div className="p-4 space-y-4">
                <label className="flex items-center gap-2 cursor-pointer text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={hasChronicDisease}
                    onChange={(e) => setHasChronicDisease(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  يعاني من مرض مزمن
                </label>

                <div className="space-y-1.5">
                  <Label htmlFor="student-healthNotes">ملاحظات صحية</Label>
                  <Input
                    id="student-healthNotes"
                    value={healthNotes}
                    onChange={(e) => setHealthNotes(e.target.value)}
                    placeholder="تفاصيل الحالة الصحية أو الأمراض"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="student-specialNeeds">احتياجات خاصة / إعاقة</Label>
                  <Input
                    id="student-specialNeeds"
                    value={specialNeeds}
                    onChange={(e) => setSpecialNeeds(e.target.value)}
                    placeholder="تفاصيل الاحتياجات الخاصة"
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="me-2 h-4 w-4 animate-spin" />
                  جاري الحفظ...
                </>
              ) : (
                'حفظ'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
