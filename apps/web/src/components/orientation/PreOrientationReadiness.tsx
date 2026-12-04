import {
  PRE_ORIENTATION_READINESS_AR,
  type PreOrientationReadinessCode,
  type PreOrientationReadinessItem,
} from '@oriachad/shared';
import { ReadinessList } from '@/components/analyses/ReadinessList';

/** Wording when a readiness check passes. */
const READY_AR: Record<PreOrientationReadinessCode, string> = {
  NO_ENROLLMENTS: 'تلاميذ مستويات التوجيه مسجلون',
  MISSING_PROFILES: 'لكل شعبة ملمح مضبوط',
  MISSING_SETTINGS: 'إعدادات القبول والمقاعد مكتملة',
  NO_STATION_GRADES: 'علامات المحطة مستوردة',
  INCOMPLETE_CLASSES: 'علامات كل الأقسام مكتملة',
  MISSING_WISHES: 'رغبات كل التلاميذ مسجلة',
  INCOMPLETE_STUDENTS: 'بيانات كل التلاميذ مكتملة',
  ZERO_SEAT_STREAMS: 'لكل شعبة مقاعد متاحة',
  UNOFFERED_WISHES: 'كل الرغبات نحو شعب بمقاعد',
  NO_RULES: 'شروط التشخيص محددة',
};

/** What generating a station needs; a BLOCKING item disables «توليد». */
export function PreOrientationReadiness({ items }: { items: PreOrientationReadinessItem[] }) {
  if (items.length === 0) return null;
  // MISSING_WISHES carries its own count wording (e.g. «الرغبات المسجلة: 38/40»).
  const problemAr = { ...PRE_ORIENTATION_READINESS_AR };
  const wishes = items.find((i) => i.code === 'MISSING_WISHES' && i.level !== 'OK');
  if (wishes) problemAr.MISSING_WISHES = wishes.messageAr;
  return <ReadinessList items={items} problemAr={problemAr} okAr={READY_AR} />;
}
