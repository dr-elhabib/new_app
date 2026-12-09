import type {
  HandledState,
  ProgressivePlacementOutcome,
  ProgressiveStation,
  ProgressiveStudentStatus,
  ProgressiveWishCompatibility,
} from './types';

export const HANDLED_STATE_LABELS: Record<HandledState, string> = {
  NOT_HANDLED: 'لم تعالج',
  SCHEDULED: 'مبرمجة',
  HANDLED: 'عولجت',
};

export const PROGRESSIVE_STATION_AR: Record<ProgressiveStation, string> = {
  T1: 'الفصل الأول',
  T1T2: 'الفصل الثاني',
};

export const PROGRESSIVE_STATUS_AR: Record<ProgressiveStudentStatus, string> = {
  CANDIDATE: 'مترشح للتوجيه',
  EXPECTED_REPEAT: 'مرشح للإعادة',
  EXPECTED_LEAVE: 'مرشح للمغادرة',
  INCOMPLETE: 'ملف ناقص',
  NO_WISHES: 'بدون رغبات',
};

export const PROGRESSIVE_PLACEMENT_OUTCOME_AR: Record<ProgressivePlacementOutcome, string> = {
  PLACED: 'موجَّه',
  WAITING: 'قائمة الانتظار',
  NOT_CANDIDATE: 'غير معني بالتوجيه',
  UNCONFIGURED: 'غير مضبوط',
};

export const PROGRESSIVE_COMPATIBILITY_AR: Record<ProgressiveWishCompatibility, string> = {
  FULL: 'توافق كلي',
  PARTIAL: 'توافق جزئي',
  NONE: 'لا يوجد توافق',
};
