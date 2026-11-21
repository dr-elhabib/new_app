'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { parseClassCode, type SchoolType } from '@oriachad/shared';
import { Badge } from '@/components/ui/badge';
import {
  FormField,
  FormModal,
  SegmentedControl,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import { apiFetch } from '@/lib/api';
import { useCurriculumData } from '@/lib/curriculum-data';

export interface ClassFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  yearLabel?: string;
  establishmentType?: SchoolType | null;
}

const PHASE_LABELS: Record<string, string> = {
  SECONDARY: 'التعليم الثانوي',
  MIDDLE: 'التعليم المتوسط',
  PRIMARY: 'التعليم الابتدائي',
};

const selectClass =
  'h-10 w-full rounded-xl border border-input bg-card px-3 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function ClassFormDialog({
  open,
  onOpenChange,
  onSuccess,
  yearLabel,
  establishmentType,
}: ClassFormDialogProps) {
  const activeYearName = yearLabel || '2026/2027';

  // Load levels and streams from database (filtered by establishment schoolType on backend)
  const { levels: dbLevels, streams: dbStreams, loading: curriculumLoading } = useCurriculumData({
    schoolType: establishmentType,
  });

  const safeLevels = useMemo(() => {
    return Array.isArray(dbLevels) ? dbLevels : [];
  }, [dbLevels]);

  const safeStreams = useMemo(() => {
    return Array.isArray(dbStreams) ? dbStreams : [];
  }, [dbStreams]);

  // Phases available in this establishment's DB levels
  const distinctPhases = useMemo(() => {
    return Array.from(new Set(safeLevels.map((l) => l.schoolType)));
  }, [safeLevels]);

  const [phase, setPhase] = useState<string>('SECONDARY');
  const [level, setLevel] = useState<string>('');
  const [stream, setStream] = useState<string>('');
  const [division, setDivision] = useState(1);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync phase with establishment levels once loaded
  useEffect(() => {
    if (distinctPhases.length > 0 && !distinctPhases.includes(phase as any)) {
      setPhase(distinctPhases[0]!);
    }
  }, [distinctPhases, phase]);

  // Available levels for current phase from DB
  const availableLevels = useMemo(() => {
    return safeLevels.filter((l) => l.schoolType === phase);
  }, [safeLevels, phase]);

  // Sync initial level when availableLevels change
  useEffect(() => {
    if (availableLevels.length > 0) {
      const match = availableLevels.find((l) => l.code === level);
      if (!match && availableLevels[0]) {
        setLevel(availableLevels[0].code);
      }
    }
  }, [availableLevels, level]);

  // Available streams for current level from DB
  const availableStreams = useMemo(() => {
    if (phase !== 'SECONDARY') return [];
    return safeStreams.filter((s) => {
      if (s.levels && s.levels.length > 0) {
        return s.levels.includes(level);
      }
      return true;
    });
  }, [safeStreams, level, phase]);

  // Sync stream when level or availableStreams change
  useEffect(() => {
    if (phase === 'SECONDARY' && availableStreams.length > 0) {
      const match = availableStreams.find((s) => s.code === stream);
      if (!match && availableStreams[0]) {
        setStream(availableStreams[0].code);
      }
    } else {
      setStream('');
    }
  }, [phase, availableStreams, stream]);

  // Computed internal database class code (e.g. 2AS-SE1)
  const computedCode = useMemo(() => {
    const streamPart = stream ? `-${stream}` : '';
    return level ? `${level}${streamPart}${division}` : '';
  }, [level, stream, division]);

  // Selected level & stream records
  const currentLevelRow = useMemo(() => {
    return safeLevels.find((l) => l.code === level);
  }, [safeLevels, level]);

  const currentStreamRow = useMemo(() => {
    return safeStreams.find((s) => s.code === stream);
  }, [safeStreams, stream]);

  // Clean formatted Arabic title (e.g. "ثانية ثانوي علوم تجريبية 1")
  const formattedArabicTitle = useMemo(() => {
    if (!level) return 'قسم جديد';
    const lvlName = currentLevelRow?.nameAr || level;
    const strmName = currentStreamRow ? ` ${currentStreamRow.nameAr}` : '';
    return `${lvlName}${strmName} ${division}`;
  }, [currentLevelRow, currentStreamRow, level, division]);

  // Dynamic preview initials for avatar badge
  const previewInitials = useMemo(() => {
    if (phase === 'SECONDARY' && currentStreamRow?.nameAr) {
      const firstWord = currentStreamRow.nameAr.split(' ')[0] || '';
      const lvlShort = currentLevelRow?.nameAr?.slice(0, 1) || 'ث';
      return `${lvlShort}.${firstWord.slice(0, 2)}.${division}`;
    }
    const lvlShort = currentLevelRow?.nameAr?.slice(0, 1) || 'ق';
    return `${lvlShort}.${division}`;
  }, [phase, currentStreamRow, currentLevelRow, division]);

  const persist = async (codeToSave: string) => {
    const parsed = parseClassCode(codeToSave);
    if (!parsed) {
      throw new Error('بيانات القسم غير صالحة، يرجى التحقق من المدخلات');
    }
    await apiFetch('/classes', {
      method: 'POST',
      body: JSON.stringify({ code: parsed.code }),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!computedCode) {
      setErrorMsg('يرجى تحديد المستوى والفوج');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await persist(computedCode);
      toast({
        title: 'تم إنشاء القسم بنجاح',
        description: formattedArabicTitle,
        variant: 'success',
      });
      onSuccess();
      onOpenChange(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل إنشاء القسم');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAndNew = async () => {
    if (!computedCode) {
      setErrorMsg('يرجى تحديد المستوى والفوج');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await persist(computedCode);
      toast({
        title: 'تم إنشاء القسم',
        description: formattedArabicTitle,
        variant: 'success',
      });
      onSuccess();

      // Automatically increment division number for next class
      setDivision((prev) => prev + 1);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل إنشاء القسم');
    } finally {
      setSubmitting(false);
    }
  };

  // Live identity banner matching StudentFormDialog
  const identityHeader = (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-linear-to-b from-slate-50/80 to-white p-4 shadow-xs dark:border-slate-800 dark:from-slate-900/60 dark:to-card">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-900 text-xs font-bold text-white shadow-xs ring-2 ring-white dark:bg-primary dark:text-primary-foreground dark:ring-slate-800">
        {previewInitials}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
            {formattedArabicTitle}
          </h3>
          <Badge variant="outline" className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border-indigo-200">
            جديد
          </Badge>
        </div>
        <p className="truncate text-xs text-muted-foreground mt-0.5">
          {PHASE_LABELS[phase] || phase}
          {currentStreamRow?.nameAr ? ` • ${currentStreamRow.nameAr}` : ''}
          {` • فوج ${division}`}
        </p>
      </div>
      <div className="hidden sm:flex items-center gap-1.5 flex-wrap justify-end">
        <Badge variant="secondary" className="text-xs font-semibold">
          {PHASE_LABELS[phase] || phase}
        </Badge>
        {currentStreamRow?.nameAr && (
          <Badge variant="secondary" className="text-xs">
            {currentStreamRow.nameAr.split(' ')[0]}
          </Badge>
        )}
        <Badge variant="secondary" className="text-xs tabular-nums">
          فوج {division}
        </Badge>
      </div>
    </div>
  );

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="إضافة قسم تربوي جديد"
      description={`تسجيل قسم جديد وتهيئته للموسم الدراسي ${activeYearName}`}
      identity={identityHeader}
      onSubmit={handleSubmit}
      onSaveAndNew={handleSaveAndNew}
      showSaveAndNew
      submitLabel="حفظ القسم"
      submitting={submitting}
      error={errorMsg}
      size="lg"
      yearLabel={activeYearName}
    >
      <div className="space-y-5 pt-1 pb-2">
        {curriculumLoading && dbLevels.length === 0 ? (
          <div className="flex items-center justify-center p-8 gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>جاري تحميل المستويات والشعب من قاعدة البيانات…</span>
          </div>
        ) : (
          <>
            {/* Phase Selector only if user establishment has multiple phases */}
            {distinctPhases.length > 1 && (
              <FormField label="الطور التعليمي" required>
                <SegmentedControl
                  value={phase}
                  onChange={(val) => setPhase(val)}
                  options={distinctPhases.map((p) => ({
                    value: p,
                    label: PHASE_LABELS[p] || p,
                  }))}
                  aria-label="الطور التعليمي"
                  className="h-10 rounded-xl"
                />
              </FormField>
            )}

            {/* Level & Stream (if secondary) from DB */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="المستوى الدراسي" htmlFor="class-level" required>
                <select
                  id="class-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className={selectClass}
                >
                  {availableLevels.map((lvl) => (
                    <option key={lvl.code} value={lvl.code}>
                      {lvl.nameAr}
                    </option>
                  ))}
                </select>
              </FormField>

              {phase === 'SECONDARY' && availableStreams.length > 0 ? (
                <FormField label="الشعبة / التخصص" htmlFor="class-stream" required>
                  <select
                    id="class-stream"
                    value={stream}
                    onChange={(e) => setStream(e.target.value)}
                    className={selectClass}
                  >
                    {availableStreams.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.nameAr}
                      </option>
                    ))}
                  </select>
                </FormField>
              ) : (
                <div className="flex flex-col justify-end">
                  <div className="rounded-xl border border-dashed border-border p-2.5 text-xs text-muted-foreground flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>
                      {phase === 'MIDDLE'
                        ? 'التعليم المتوسط (بدون تخصصات أو شعب)'
                        : 'مرحلة تعليمية بدون شعب تخصصية'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Division Number & Preview of Class Name */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
              <FormField label="رقم الفوج / القسم" htmlFor="class-division" required>
                <div className="flex items-center gap-2">
                  <Input
                    id="class-division"
                    type="number"
                    min="1"
                    max="30"
                    value={division}
                    onChange={(e) => setDivision(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="rounded-xl h-10 tabular-nums font-semibold"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setDivision((prev) => Math.max(1, prev - 1))}
                      className="h-10 w-10 rounded-xl border border-input bg-card text-sm font-bold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                      aria-label="إنقاص الفوج"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() => setDivision((prev) => prev + 1)}
                      className="h-10 w-10 rounded-xl border border-input bg-card text-sm font-bold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
                      aria-label="زيادة الفوج"
                    >
                      +
                    </button>
                  </div>
                </div>
              </FormField>

              <FormField label="تسمية القسم">
                <div className="flex h-10 items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
                  <span className="truncate">{formattedArabicTitle}</span>
                  <Badge variant="outline" className="text-[10px] font-sans font-medium text-emerald-700 bg-emerald-50 shrink-0">
                    جاهز للحفظ
                  </Badge>
                </div>
              </FormField>
            </div>
          </>
        )}

        {/* Tip banner */}
        <div className="rounded-xl border border-slate-200/70 bg-slate-50/50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400 flex items-start gap-2.5">
          <Sparkles className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
          <p className="leading-relaxed">
            يمكنك استخدام زر <strong className="text-slate-900 dark:text-slate-200 font-semibold">«حفظ وإضافة آخر»</strong> لإنشاء عدة أفواج متتابعة لنفس المستوى (مثل الفوج 1 ثم الفوج 2) بضغطة زر واحدة مع زيادة رقم الفوج آلياً.
          </p>
        </div>
      </div>
    </FormModal>
  );
}
