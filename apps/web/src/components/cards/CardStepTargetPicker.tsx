'use client';

import { useId } from 'react';
import {
  AnalysisCode,
  type CardStepKind,
  formatStepTarget,
  parseStepTarget,
  SCREEN_LINK_OPTIONS,
  STEP_CHECK_OPTIONS,
  type StepCheck,
  Term,
} from '@oriachad/shared';

const ANALYSIS_LABELS: Record<AnalysisCode, string> = {
  [AnalysisCode.PAST_SCHOOLING]: 'تحليل الماضي الدراسي',
  [AnalysisCode.TERM_ANALYSIS]: 'التحليل الفصلي للنتائج',
  [AnalysisCode.GUIDANCE_PATHWAY]: 'تحليل مسار التوجيه',
  [AnalysisCode.STREAM_FIT]: 'ملاءمة الشعب والمسارات',
  [AnalysisCode.STREAM_DISTRIBUTION]: 'توزيع التلاميذ على الشعب',
  [AnalysisCode.EDUCATIONAL_ORGANIZATION]: 'التنظيم التربوي',
  [AnalysisCode.CLASS_COUNCIL]: 'مجالس الأقسام',
};

const ANALYSIS_OPTIONS: readonly { value: AnalysisCode; labelAr: string }[] = Object.values(
  AnalysisCode,
).map((code) => ({
  value: code,
  labelAr: ANALYSIS_LABELS[code],
}));

const TERM_OPTIONS: readonly { value: Term; labelAr: string }[] = [
  { value: Term.T1, labelAr: 'الفصل الأول (T1)' },
  { value: Term.T2, labelAr: 'الفصل الثاني (T2)' },
  { value: Term.T3, labelAr: 'الفصل الثالث (T3)' },
];

const SELECT_CLS =
  'w-full border border-input rounded-lg p-2 text-xs bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring';

const INPUT_CLS =
  'w-full border border-input rounded-lg p-2 text-xs bg-background shadow-xs focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring';

export interface CardStepTargetPickerProps {
  kind: CardStepKind;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
}

/**
 * Structured target picker for card steps; renders the appropriate selector(s) or text input
 * for the step's `kind` and emits canonical target strings via `formatStepTarget`.
 */
export function CardStepTargetPicker({ kind, value, onChange }: CardStepTargetPickerProps) {
  const baseId = useId();
  const primaryId = `${baseId}-primary`;
  const termId = `${baseId}-term`;

  if (kind === 'MANUAL') {
    return null;
  }

  if (kind === 'CHECK') {
    const parsed = parseStepTarget('CHECK', value);
    const checkValue = parsed?.kind === 'CHECK' ? parsed.check : '';
    const termValue = parsed?.kind === 'CHECK' ? (parsed.term ?? '') : '';
    const selectedOption = STEP_CHECK_OPTIONS.find((opt) => opt.value === checkValue);
    const showTerm = Boolean(selectedOption?.supportsTerm);

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label htmlFor={primaryId} className="text-[11px] font-bold block mb-1">
            التحقق التلقائي
          </label>
          <select
            id={primaryId}
            value={checkValue}
            onChange={(e) => {
              const nextCheck = e.target.value as StepCheck | '';
              if (!nextCheck) {
                onChange(null);
                return;
              }
              const opt = STEP_CHECK_OPTIONS.find((o) => o.value === nextCheck);
              const nextTerm = opt?.supportsTerm && termValue ? (termValue as Term) : undefined;
              onChange(
                formatStepTarget({
                  kind: 'CHECK',
                  check: nextCheck,
                  ...(nextTerm ? { term: nextTerm } : {}),
                }),
              );
            }}
            className={SELECT_CLS}
          >
            <option value="">-- اختر التحقق التلقائي --</option>
            {STEP_CHECK_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.labelAr}
              </option>
            ))}
          </select>
        </div>

        {showTerm && checkValue && (
          <div>
            <label htmlFor={termId} className="text-[11px] font-bold block mb-1">
              الفصل الدراسي
            </label>
            <select
              id={termId}
              value={termValue}
              onChange={(e) => {
                const nextTerm = e.target.value as Term | '';
                onChange(
                  formatStepTarget({
                    kind: 'CHECK',
                    check: checkValue,
                    ...(nextTerm ? { term: nextTerm } : {}),
                  }),
                );
              }}
              className={SELECT_CLS}
            >
              <option value="">كل الفصول (اختياري)</option>
              {TERM_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.labelAr}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    );
  }

  if (kind === 'OPEN_ANALYSIS') {
    const parsed = parseStepTarget('OPEN_ANALYSIS', value);
    const analysisValue = parsed?.kind === 'OPEN_ANALYSIS' ? parsed.analysis : '';
    const termValue = parsed?.kind === 'OPEN_ANALYSIS' ? (parsed.term ?? '') : '';

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label htmlFor={primaryId} className="text-[11px] font-bold block mb-1">
            التحليل المطلوب
          </label>
          <select
            id={primaryId}
            value={analysisValue}
            onChange={(e) => {
              const nextAnalysis = e.target.value as AnalysisCode | '';
              if (!nextAnalysis) {
                onChange(null);
                return;
              }
              onChange(
                formatStepTarget({
                  kind: 'OPEN_ANALYSIS',
                  analysis: nextAnalysis,
                  ...(termValue ? { term: termValue as Term } : {}),
                }),
              );
            }}
            className={SELECT_CLS}
          >
            <option value="">-- اختر التحليل --</option>
            {ANALYSIS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.labelAr}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={termId} className="text-[11px] font-bold block mb-1">
            الفصل الدراسي
          </label>
          <select
            id={termId}
            value={termValue}
            disabled={!analysisValue}
            onChange={(e) => {
              if (!analysisValue) return;
              const nextTerm = e.target.value as Term | '';
              onChange(
                formatStepTarget({
                  kind: 'OPEN_ANALYSIS',
                  analysis: analysisValue,
                  ...(nextTerm ? { term: nextTerm } : {}),
                }),
              );
            }}
            className={`${SELECT_CLS} disabled:opacity-50`}
          >
            <option value="">غير محدد (اختياري)</option>
            {TERM_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.labelAr}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  }

  if (kind === 'SCREEN_LINK') {
    const parsed = parseStepTarget('SCREEN_LINK', value);
    const routeValue = parsed?.kind === 'SCREEN_LINK' ? parsed.route : '';
    const isKnownRoute = SCREEN_LINK_OPTIONS.some((opt) => opt.value === routeValue);

    return (
      <div>
        <label htmlFor={primaryId} className="text-[11px] font-bold block mb-1">
          الشاشة المستهدفة
        </label>
        <select
          id={primaryId}
          value={routeValue}
          onChange={(e) => {
            const nextRoute = e.target.value;
            onChange(
              nextRoute ? formatStepTarget({ kind: 'SCREEN_LINK', route: nextRoute }) : null,
            );
          }}
          className={SELECT_CLS}
        >
          <option value="">-- اختر الشاشة --</option>
          {SCREEN_LINK_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.labelAr}
            </option>
          ))}
          {routeValue && !isKnownRoute && <option value={routeValue}>{routeValue}</option>}
        </select>
      </div>
    );
  }

  const isDownload = kind === 'DOWNLOAD';
  return (
    <div>
      <label htmlFor={primaryId} className="text-[11px] font-bold block mb-1">
        {isDownload ? 'ملف التحميل أو الاستمارة' : 'موضوع الحصة الإعلامية'}
      </label>
      <input
        id={primaryId}
        type="text"
        dir={isDownload ? 'ltr' : undefined}
        placeholder={
          isDownload ? 'مثال: template-card-form.pdf' : 'مثال: الإعلام حول الشعب والمسارات الدراسية'
        }
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
        className={`${INPUT_CLS} ${isDownload ? 'font-mono text-start' : ''}`}
      />
    </div>
  );
}
