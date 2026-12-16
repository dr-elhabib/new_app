import type { ProgressiveStudentRow } from '@oriachad/shared';

export interface CounselorHint {
  tone: 'rose' | 'amber' | 'sky';
  labelAr: string;
}

/** Builds structured counselor guidance hints from a student's progressive evaluation metrics. */
export function buildCounselorHints(student: ProgressiveStudentRow): CounselorHint[] {
  const hints: CounselorHint[] = [];

  if (student.metrics.statusDowngrade === 1) {
    hints.push({
      tone: 'rose',
      labelAr: 'تراجع من مترشح إلى إعادة أو مغادرة — أولوية للمتابعة والمقابلة الفردية',
    });
  }

  if (student.current.status === 'NO_WISHES') {
    hints.push({
      tone: 'amber',
      labelAr: 'لم يسجل رغباته بعد — يُنصح باستدعائه لإدخال الرغبات',
    });
  } else if (student.current.status === 'INCOMPLETE') {
    hints.push({
      tone: 'amber',
      labelAr: 'ملف النقاط ناقص — التحقق من المواد غير المرصودة قبل الحسم',
    });
  }

  if (student.metrics.proposalChanged === 1) {
    hints.push({
      tone: 'sky',
      labelAr: `تغيّر المقترح إلى «${student.current.proposedOptionNameAr ?? 'بلا اقتراح'}» — توضيح الأسباب للتلميذ والولي`,
    });
  }

  if (student.metrics.untappedProfileGap !== null && student.metrics.untappedProfileGap >= 0.5) {
    hints.push({
      tone: 'sky',
      labelAr: `يوجد ملمح غير مختار أعلى بفارق +${student.metrics.untappedProfileGap.toFixed(2)} — مناقشة توسيع خيارات الرغبات`,
    });
  }

  const firstWish = student.current.wishes[0];
  if (firstWish && firstWish.compatibility === 'PARTIAL' && (firstWish.belowThresholdSubjects?.length ?? 0) > 0) {
    const subs = firstWish.belowThresholdSubjects
      .map((s) => `${s.subjectNameAr} (${s.mark ?? '—'}/${s.threshold})`)
      .join('، ');
    hints.push({
      tone: 'amber',
      labelAr: `الرغبة 1 (${firstWish.optionNameAr}) بتوافق جزئي — مواد دون العتبة: ${subs}`,
    });
  } else if (firstWish && firstWish.compatibility === 'NONE' && firstWish.profileAverage !== null && firstWish.threshold !== null) {
    const gap = (firstWish.threshold - firstWish.profileAverage).toFixed(2);
    hints.push({
      tone: 'amber',
      labelAr: `الرغبة 1 (${firstWish.optionNameAr}) دون العتبة بـ ${gap} نقطة — التركيز على مواد الملمح`,
    });
  }

  return hints;
}

export function generalAverageDelta(student: ProgressiveStudentRow): number | null {
  if (!student.previous) return null;
  const cur = student.current.generalAverage;
  const prev = student.previous.generalAverage;
  if (cur === null || prev === null) return null;
  return Math.round((cur - prev) * 100) / 100;
}

/** Short Arabic reason why a student currently has no proposed option. */
export function noProposalReasonAr(student: ProgressiveStudentRow): string | null {
  if (student.current.proposedOptionId !== null) return null;
  switch (student.current.status) {
    case 'EXPECTED_REPEAT':
      return 'المعدل العام دون عتبة الانتقال';
    case 'EXPECTED_LEAVE':
      return 'تجاوز السن أو عدد الإعادات';
    case 'NO_WISHES':
      return 'بدون رغبات مسجلة';
    case 'INCOMPLETE':
      return 'المعدل العام غير محسوب';
    case 'CANDIDATE': {
      const wishes = student.current.wishes;
      if (wishes.some((w) => w.compatibility === 'PARTIAL')) {
        return 'توافق جزئي فقط (مواد دون العتبة)';
      }
      if (wishes.some((w) => (w.missingSubjects?.length ?? 0) > 0)) {
        return 'نقاط ناقصة في مواد الملمح';
      }
      if (wishes.some((w) => w.optionType === 'STREAM' && w.profileAverage === null)) {
        return 'ملمح الشعبة غير مضبوط';
      }
      return 'لا يوجد توافق كلي في الرغبات';
    }
    default:
      return null;
  }
}
